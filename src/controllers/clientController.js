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

  // Check if client with same name and contact email already exists
  const existingClient = await Client.findOne({ 
    name: req.body.name,
    contactEmail: req.body.contactEmail 
  });
  if (existingClient) {
    return ApiResponse.error(res, ERROR_CODES.RESOURCE_ALREADY_EXISTS, 'Client with this name and email already exists');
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
      { contactEmail: { $regex: req.query.search, $options: 'i' } },
      { contactPerson: { $regex: req.query.search, $options: 'i' } }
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

  // Get all documents for this client
  const ClientDocument = require('../models/ClientDocument');
  const documents = await ClientDocument.find({ client: client._id });
  
  // Add documents to client response
  const clientWithDocuments = {
    ...client.toObject(),
    documents: documents
  };

  return ApiResponse.success(res, clientWithDocuments, 'Client retrieved successfully');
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




module.exports = {
  createClient,
  getClients,
  getClient,
  updateClient,
  deleteClient,
};