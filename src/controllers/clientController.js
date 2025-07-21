const Client = require('../models/Client');
const User = require('../models/User');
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

  // Check if user already has a client profile
  const existingClient = await Client.findOne({ user: req.body.user });
  if (existingClient) {
    return ApiResponse.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, 'Client profile already exists for this user');
  }

  // Verify user exists
  const user = await User.findById(req.body.user);
  if (!user) {
    return ApiResponse.error(res, ERROR_CODES.USER_NOT_FOUND);
  }

  const clientData = {
    ...req.body,
    assignedPreparer: req.user.role === 'admin' ? req.body.assignedPreparer : req.user.id
  };
  
  const client = new Client(clientData);
  client.setUpdatedBy(req.user.id);
  await client.save();

  return ApiResponse.created(res, client, 'Client created successfully');
});

// @desc    Get all clients
// @route   GET /api/clients
// @access  Private
const getClients = ApiResponse.asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const startIndex = (page - 1) * limit;

  // Build query based on user role
  let query = {};
  
  // If user is not admin, only show their assigned clients
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  // Apply filters
  if (req.query.clientType) {
    query.clientType = req.query.clientType;
  }
  if (req.query.isActive !== undefined) {
    query.isActive = req.query.isActive === 'true';
  }
  if (req.query.assignedPreparer) {
    query.assignedPreparer = req.query.assignedPreparer;
  }
  if (req.query.search) {
    query.$or = [
      { businessName: { $regex: req.query.search, $options: 'i' } },
      { taxId: { $regex: req.query.search, $options: 'i' } },
      { 'user.firstName': { $regex: req.query.search, $options: 'i' } },
      { 'user.lastName': { $regex: req.query.search, $options: 'i' } },
      { 'user.email': { $regex: req.query.search, $options: 'i' } }
    ];
  }

  const total = await Client.countDocuments(query);
  const clients = await Client.find(query)
    .sort({ createdAt: -1 })
    .skip(startIndex)
    .limit(limit);

  const pagination = {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit)
  };

  return ApiResponse.paginated(res, clients, pagination, 'Clients retrieved successfully');
});

// @desc    Get single client
// @route   GET /api/clients/:id
// @access  Private
const getClient = ApiResponse.asyncHandler(async (req, res, next) => {
  let query = { _id: req.params.id };
  
  // If user is not admin, only allow access to their assigned clients
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  const client = await Client.findOne(query);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  return ApiResponse.success(res, client, 'Client retrieved successfully');
});

// @desc    Update client
// @route   PUT /api/clients/:id
// @access  Private
const updateClient = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  let query = { _id: req.params.id };
  
  // If user is not admin, only allow updates to their assigned clients
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  const client = await Client.findOne(query);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  // Set the user who is making the update for history tracking
  Object.assign(client, req.body);
  client.setUpdatedBy(req.user.id);
  await client.save();

  return ApiResponse.success(res, client, 'Client updated successfully');
});

// @desc    Delete client
// @route   DELETE /api/clients/:id
// @access  Private/Admin
const deleteClient = ApiResponse.asyncHandler(async (req, res, next) => {
  const client = await Client.findById(req.params.id);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  // Soft delete by setting isActive to false
  client.isActive = false;
  client.setUpdatedBy(req.user.id);
  await client.save();

  return ApiResponse.success(res, null, 'Client deactivated successfully');
});

// @desc    Get client by user ID
// @route   GET /api/clients/user/:userId
// @access  Private
const getClientByUser = ApiResponse.asyncHandler(async (req, res, next) => {
  const client = await Client.findOne({ user: req.params.userId });

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND, 'Client profile not found for this user');
  }

  // Check access permissions
  if (req.user.role !== 'admin' && 
      client.assignedPreparer.toString() !== req.user.id && 
      client.user.toString() !== req.user.id) {
    return ApiResponse.error(res, ERROR_CODES.FORBIDDEN);
  }

  return ApiResponse.success(res, client, 'Client retrieved successfully');
});

// @desc    Add dependent to client
// @route   POST /api/clients/:id/dependents
// @access  Private
const addDependent = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  let query = { _id: req.params.id };
  
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  const client = await Client.findOne(query);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  client.dependents.push(req.body);
  client.setUpdatedBy(req.user.id);
  await client.save();

  return ApiResponse.success(res, client, 'Dependent added successfully');
});

// @desc    Update dependent
// @route   PUT /api/clients/:id/dependents/:dependentId
// @access  Private
const updateDependent = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  let query = { _id: req.params.id };
  
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  const client = await Client.findOne(query);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  const dependent = client.dependents.id(req.params.dependentId);
  if (!dependent) {
    return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Dependent not found');
  }

  Object.assign(dependent, req.body);
  client.setUpdatedBy(req.user.id);
  await client.save();

  return ApiResponse.success(res, client, 'Dependent updated successfully');
});

// @desc    Remove dependent
// @route   DELETE /api/clients/:id/dependents/:dependentId
// @access  Private
const removeDependent = ApiResponse.asyncHandler(async (req, res, next) => {
  let query = { _id: req.params.id };
  
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  const client = await Client.findOne(query);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  client.dependents.pull(req.params.dependentId);
  await client.save();

  return ApiResponse.success(res, client, 'Dependent removed successfully');
});

// @desc    Add bank account to client
// @route   POST /api/clients/:id/bank-accounts
// @access  Private
const addBankAccount = ApiResponse.asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  let query = { _id: req.params.id };
  
  if (req.user.role !== 'admin') {
    query.assignedPreparer = req.user.id;
  }

  const client = await Client.findOne(query);

  if (!client) {
    return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
  }

  // If this is set as primary, unset other primary accounts
  if (req.body.isPrimary) {
    client.bankAccounts.forEach(account => {
      account.isPrimary = false;
    });
  }

  client.bankAccounts.push(req.body);
  await client.save();

  return ApiResponse.success(res, client, 'Bank account added successfully');
});

module.exports = {
  createClient,
  getClients,
  getClient,
  updateClient,
  deleteClient,
  getClientByUser,
  addDependent,
  updateDependent,
  removeDependent,
  addBankAccount
};