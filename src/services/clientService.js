const Client = require('../models/Client');
const ClientDocument = require('../models/ClientDocument');
const { ERROR_CODES } = require('../utils/errorCodes');

class ClientService {
  /**
   * Create a new client
   */
  static async createClient(clientData, userId, userRole) {
    // Check if client with same name and contact email already exists
    const existingClient = await Client.findOne({ 
      name: clientData.name,
      contactEmail: clientData.contactEmail 
    });
    
    if (existingClient) {
      throw new Error('CLIENT_ALREADY_EXISTS');
    }

    const finalClientData = {
      ...clientData,
      assignedPreparer: userRole === 'admin' ? clientData.assignedPreparer : userId
    };
    
    const client = new Client(finalClientData);
    client.setUpdatedBy(userId);
    await client.save();

    return client;
  }

  /**
   * Get clients with filtering and pagination
   */
  static async getClients(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    const startIndex = (page - 1) * limit;

    // Build query based on user role
    let query = {};
    
    // If user is not admin, only show their assigned clients
    if (userRole !== 'admin') {
      query.assignedPreparer = userId;
    }

    // Apply filters
    if (filters.clientType) {
      query.clientType = filters.clientType;
    }
    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive === 'true';
    }
    if (filters.assignedPreparer) {
      query.assignedPreparer = filters.assignedPreparer;
    }
    if (filters.search) {
      query.$or = [
        { businessName: { $regex: filters.search, $options: 'i' } },
        { taxId: { $regex: filters.search, $options: 'i' } },
        { contactEmail: { $regex: filters.search, $options: 'i' } },
        { contactPerson: { $regex: filters.search, $options: 'i' } }
      ];
    }

    const total = await Client.countDocuments(query);
    const clients = await Client.find(query)
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);

    const paginationResult = {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    };

    return { clients, pagination: paginationResult };
  }

  /**
   * Get a single client by ID
   */
  static async getClientById(clientId, userRole, userId) {
    let query = { _id: clientId };
    
    // If user is not admin, only allow access to their assigned clients
    if (userRole !== 'admin') {
      query.assignedPreparer = userId;
    }

    const client = await Client.findOne(query);

    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Get all documents for this client
    const documents = await ClientDocument.find({ client: client._id });
    
    // Add documents to client response
    const clientWithDocuments = {
      ...client.toObject(),
      documents: documents
    };

    return clientWithDocuments;
  }

  /**
   * Update a client
   */
  static async updateClient(clientId, updateData, userRole, userId) {
    let query = { _id: clientId };
    
    // If user is not admin, only allow updates to their assigned clients
    if (userRole !== 'admin') {
      query.assignedPreparer = userId;
    }

    const client = await Client.findOne(query);

    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Set the user who is making the update for history tracking
    Object.assign(client, updateData);
    client.setUpdatedBy(userId);
    await client.save();

    return client;
  }

  /**
   * Delete (deactivate) a client
   */
  static async deleteClient(clientId, userId) {
    const client = await Client.findById(clientId);

    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Soft delete by setting isActive to false
    client.isActive = false;
    client.setUpdatedBy(userId);
    await client.save();

    return client;
  }
}

module.exports = ClientService;