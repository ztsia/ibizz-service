const ClientHistory = require('../models/ClientHistory');
const Client = require('../models/Client');
const { ERROR_CODES } = require('../utils/errorCodes');

class ClientHistoryService {
  /**
   * Check if user has access to client
   */
  static async checkClientAccess(clientId, userRole, userId) {
    const client = await Client.findById(clientId);
    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Check if user has access to this client
    if (userRole !== 'admin' && 
        client.user?.toString() !== userId && 
        client.assignedPreparer?.toString() !== userId) {
      throw new Error('ACCESS_DENIED');
    }

    return client;
  }

  /**
   * Get client history with filtering and pagination
   */
  static async getClientHistory(clientId, options, userRole, userId) {
    // Verify client exists and user has access
    await this.checkClientAccess(clientId, userRole, userId);

    const {
      page = 1,
      limit = 20,
      fieldName,
      changeType,
      startDate,
      endDate,
      updatedBy
    } = options;

    const skip = (page - 1) * limit;
    const historyOptions = {
      limit: parseInt(limit),
      skip,
      fieldName,
      changeType,
      startDate,
      endDate,
      updatedBy
    };

    const history = await ClientHistory.getClientHistory(clientId, historyOptions);
    const totalCount = await ClientHistory.countDocuments({ client: clientId });

    return {
      data: history,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / limit),
        totalCount,
        hasNext: skip + history.length < totalCount,
        hasPrev: page > 1
      }
    };
  }

  /**
   * Get specific field history
   */
  static async getFieldHistory(clientId, fieldName, options, userRole, userId) {
    // Verify client exists and user has access
    await this.checkClientAccess(clientId, userRole, userId);

    const { page = 1, limit = 10 } = options;
    const skip = (page - 1) * limit;
    
    const historyOptions = {
      limit: parseInt(limit),
      skip,
      fieldName
    };

    const history = await ClientHistory.getClientHistory(clientId, historyOptions);
    const totalCount = await ClientHistory.countDocuments({ 
      client: clientId, 
      fieldName 
    });

    return {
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
    };
  }

  /**
   * Get user's change history across all clients
   */
  static async getUserChangeHistory(userId, options, requestingUserRole, requestingUserId) {
    // Check if user has access (admin or own history)
    if (requestingUserRole !== 'admin' && requestingUserId !== userId) {
      throw new Error('ACCESS_DENIED');
    }

    const { page = 1, limit = 20, startDate, endDate } = options;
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

    return {
      data: history,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / limit),
        totalCount,
        hasNext: skip + history.length < totalCount,
        hasPrev: page > 1
      }
    };
  }

  /**
   * Get change statistics for a client
   */
  static async getChangeStats(clientId, options, userRole, userId) {
    // Verify client exists and user has access
    await this.checkClientAccess(clientId, userRole, userId);

    const { startDate, endDate } = options;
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

    return stats[0] || {
      totalChanges: 0,
      changesByType: {},
      firstChange: null,
      lastChange: null
    };
  }
}

module.exports = ClientHistoryService;