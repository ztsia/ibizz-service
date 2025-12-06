const ClientHistoryService = require('../services/clientHistoryService');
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

  const options = {
    page,
    limit,
    fieldName,
    changeType,
    startDate,
    endDate,
    updatedBy
  };

  try {
    const result = await ClientHistoryService.getClientHistory(clientId, options, req.user.role, req.user.id);
    return ApiResponse.paginated(res, result, 'Client history retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get specific field history
 * @route GET /api/clients/:clientId/history/field/:fieldName
 * @access Private
 */
const getFieldHistory = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId, fieldName } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const options = { page, limit };

  try {
    const result = await ClientHistoryService.getFieldHistory(clientId, fieldName, options, req.user.role, req.user.id);
    return ApiResponse.paginated(res, result, 'Field history retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get user's change history across all clients
 * @route GET /api/users/:userId/client-changes
 * @access Private
 */
const getUserChangeHistory = ApiResponse.asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { page = 1, limit = 20, startDate, endDate } = req.query;

  const options = { page, limit, startDate, endDate };

  try {
    const result = await ClientHistoryService.getUserChangeHistory(userId, options, req.user.role, req.user.id);
    return ApiResponse.paginated(res, result, 'User change history retrieved successfully');
  } catch (error) {
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get change statistics
 * @route GET /api/clients/:clientId/history/stats
 * @access Private
 */
const getChangeStats = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId } = req.params;
  const { startDate, endDate } = req.query;

  const options = { startDate, endDate };

  try {
    const stats = await ClientHistoryService.getChangeStats(clientId, options, req.user.role, req.user.id);
    return ApiResponse.success(res, stats, 'Change statistics retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

module.exports = {
  getClientHistory,
  getFieldHistory,
  getUserChangeHistory,
  getChangeStats
};