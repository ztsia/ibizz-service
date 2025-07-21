const ClientHistory = require('../models/ClientHistory');
const Client = require('../models/Client');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Get client history
 * @route GET /api/clients/:clientId/history
 * @access Private
 */
const getClientHistory = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId } = req.params;
  const {
    page = 1,
    limit = 20,
    fieldName,
    changeType,
    startDate,
    endDate,
    updatedBy
  } = req.query;

  // Verify client exists and user has access
  const client = await Client.findById(clientId);
  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  // Check if user has access to this client
  if (req.user.role !== 'admin' && 
      client.user.toString() !== req.user.id && 
      client.assignedPreparer?.toString() !== req.user.id) {
    return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
  }

  const skip = (page - 1) * limit;
  const options = {
    limit: parseInt(limit),
    skip,
    fieldName,
    changeType,
    startDate,
    endDate,
    updatedBy
  };

  const history = await ClientHistory.getClientHistory(clientId, options);
  const totalCount = await ClientHistory.countDocuments({ client: clientId });

  return ApiResponse.paginated(res, {
    data: history,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
      hasNext: skip + history.length < totalCount,
      hasPrev: page > 1
    }
  }, 'Client history retrieved successfully');
});

/**
 * Get specific field history
 * @route GET /api/clients/:clientId/history/field/:fieldName
 * @access Private
 */
const getFieldHistory = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId, fieldName } = req.params;
  const { page = 1, limit = 10 } = req.query;

  // Verify client exists and user has access
  const client = await Client.findById(clientId);
  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  // Check if user has access to this client
  if (req.user.role !== 'admin' && 
      client.user.toString() !== req.user.id && 
      client.assignedPreparer?.toString() !== req.user.id) {
    return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
  }

  const skip = (page - 1) * limit;
  const options = {
    limit: parseInt(limit),
    skip,
    fieldName
  };

  const history = await ClientHistory.getClientHistory(clientId, options);
  const totalCount = await ClientHistory.countDocuments({ 
    client: clientId, 
    fieldName 
  });

  return ApiResponse.paginated(res, {
    data: {
      fieldName,
      history
    },
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
      hasNext: skip + history.length < totalCount,
      hasPrev: page > 1
    }
  }, 'Field history retrieved successfully');
});

/**
 * Get user's change history across all clients
 * @route GET /api/users/:userId/client-changes
 * @access Private
 */
const getUserChangeHistory = ApiResponse.asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { page = 1, limit = 20, startDate, endDate } = req.query;

  // Check if user has access (admin or own history)
  if (req.user.role !== 'admin' && req.user.id !== userId) {
    return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
  }

  const skip = (page - 1) * limit;
  const query = { updatedBy: userId };

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const history = await ClientHistory.find(query)
    .sort({ createdAt: -1 })
    .limit(parseInt(limit))
    .skip(skip);

  const totalCount = await ClientHistory.countDocuments(query);

  return ApiResponse.paginated(res, {
    data: history,
    pagination: {
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
      hasNext: skip + history.length < totalCount,
      hasPrev: page > 1
    }
  }, 'User change history retrieved successfully');
});

/**
 * Get change statistics
 * @route GET /api/clients/:clientId/history/stats
 * @access Private
 */
const getChangeStats = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId } = req.params;
  const { startDate, endDate } = req.query;

  // Verify client exists and user has access
  const client = await Client.findById(clientId);
  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  // Check if user has access to this client
  if (req.user.role !== 'admin' && 
      client.user.toString() !== req.user.id && 
      client.assignedPreparer?.toString() !== req.user.id) {
    return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
  }

  const matchQuery = { client: clientId };
  if (startDate || endDate) {
    matchQuery.createdAt = {};
    if (startDate) matchQuery.createdAt.$gte = new Date(startDate);
    if (endDate) matchQuery.createdAt.$lte = new Date(endDate);
  }

  const stats = await ClientHistory.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: null,
        totalChanges: { $sum: 1 },
        changesByType: {
          $push: '$changeType'
        },
        changesByField: {
          $push: '$fieldName'
        },
        changesByUser: {
          $push: '$updatedBy'
        },
        firstChange: { $min: '$createdAt' },
        lastChange: { $max: '$createdAt' }
      }
    },
    {
      $project: {
        _id: 0,
        totalChanges: 1,
        firstChange: 1,
        lastChange: 1,
        changesByType: {
          $reduce: {
            input: '$changesByType',
            initialValue: {},
            in: {
              $mergeObjects: [
                '$$value',
                {
                  $arrayToObject: [[
                    {
                      k: '$$this',
                      v: {
                        $add: [
                          { $ifNull: [{ $getField: { field: '$$this', input: '$$value' } }, 0] },
                          1
                        ]
                      }
                    }
                  ]]
                }
              ]
            }
          }
        }
      }
    }
  ]);

  return ApiResponse.success(res, stats[0] || {
    totalChanges: 0,
    changesByType: {},
    firstChange: null,
    lastChange: null
  }, 'Change statistics retrieved successfully');
});

module.exports = {
  getClientHistory,
  getFieldHistory,
  getUserChangeHistory,
  getChangeStats
};