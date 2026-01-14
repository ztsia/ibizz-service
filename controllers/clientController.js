const ClientService = require('../services/clientService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// @desc    Create new client
// @route   POST /api/clients
// @access  Private
const createClient = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const client = await ClientService.createClient(req.body, req.user.id, req.user.role);
    return ApiResponse.created(res, client, 'Client created successfully');
  } catch (error) {
    if (error.message === 'CLIENT_ALREADY_EXISTS') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, 'Client with this name and email already exists');
    }
    throw error;
  }
});

// @desc    Get all clients
// @route   GET /api/clients
// @access  Private
const getClients = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;

  const filters = {
    clientType: req.query.clientType,
    isActive: req.query.isActive,
    status: req.query.status,
    assignedPreparer: req.query.assignedPreparer,
    search: req.query.search,
    companyName: req.query.companyName,
    contactEmail: req.query.contactEmail,
    businessCode: req.query.businessCode,
    city: req.query.city,
  };

  const pagination = { page, limit, sortField: req.query.sortField, sortOrder: req.query.sortOrder };

  const result = await ClientService.getClients(filters, pagination, req.user.role, req.user.id);

  return ApiResponse.paginated(res, result.clients, result.pagination, 'Clients retrieved successfully');
});

// @desc    Get single client
// @route   GET /api/clients/:id
// @access  Private
const getClient = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    const client = await ClientService.getClientById(req.params.id, req.user.role, req.user.id);
    return ApiResponse.success(res, client, 'Client retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Update client
// @route   PUT /api/clients/:id
// @access  Private
const updateClient = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const client = await ClientService.updateClient(req.params.id, req.body, req.user.role, req.user.id);
    return ApiResponse.success(res, client, 'Client updated successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Delete client
// @route   DELETE /api/clients/:id
// @access  Private/Admin
const deleteClient = ApiResponse.asyncHandler(async (req, res, next) => {
  try {
    await ClientService.deleteClient(req.params.id, req.user.id);
    return ApiResponse.success(res, null, 'Client deactivated successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    throw error;
  }
});

// @desc    Get client history
// @route   GET /api/clients/:id/history
// @access  Private
const getClientHistory = ApiResponse.asyncHandler(async (req, res, next) => {
  const history = await ClientService.getClientHistory(req.params.id);
  return ApiResponse.success(res, history, 'Client history retrieved successfully');
});



module.exports = {
  createClient,
  getClients,
  getClient,
  updateClient,
  deleteClient,
  getClientHistory,
};