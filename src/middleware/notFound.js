const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

const notFound = (req, res, next) => {
  return ApiResponse.error(res, ERROR_CODES.ROUTE_NOT_FOUND, `Route not found: ${req.originalUrl}`);
};

module.exports = notFound;