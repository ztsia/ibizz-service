const Client = require('../models/Client');
const ClientDocument = require('../models/ClientDocument');
const { ERROR_CODES } = require('../utils/errorCodes');

class ClientService {
  /**
   * Create a new client
   */
  static async createClient(clientData, userId, userRole) {
    // Check if client with same name and email already exists
    const existingClient = await Client.findOne({ 
      $or: [
        { name: clientData.name, email: clientData.email },
        { email: clientData.email }
      ]
    });
    
    if (existingClient) {
      throw new Error('CLIENT_ALREADY_EXISTS');
    }

    // Ensure status is set (default to ACTIVE if not provided)
    if (!clientData.status) {
      clientData.status = 'ACTIVE';
    }
    // Sync isActive with status for backward compatibility
    if (clientData.status === 'ACTIVE') {
      clientData.isActive = true;
    } else if (clientData.status === 'INACTIVE') {
      clientData.isActive = false;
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
    if (userRole.toLowerCase() !== 'admin') {
      query.assignedPreparer = userId;
    }

    // Apply filters
    // Status filter takes precedence over isActive
    if (filters.status) {
      query.status = filters.status;
      // Sync isActive for backward compatibility
      query.isActive = filters.status === 'ACTIVE';
    } else if (filters.isActive !== undefined) {
      // Legacy support: if isActive is provided, sync with status
      const isActiveValue = filters.isActive === 'true' || filters.isActive === true;
      query.isActive = isActiveValue;
      query.status = isActiveValue ? 'ACTIVE' : 'INACTIVE';
    }
    if (filters.industry) {
      query.industry = filters.industry;
    }
    if (filters.company) {
      query.company = { $regex: filters.company, $options: 'i' };
    }
    if (filters.city) {
      query.city = { $regex: filters.city, $options: 'i' };
    }
    if (filters.country) {
      query.country = { $regex: filters.country, $options: 'i' };
    }
    if (filters.assignedPreparer) {
      query.assignedPreparer = filters.assignedPreparer;
    }
    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } },
        { company: { $regex: filters.search, $options: 'i' } },
        { industry: { $regex: filters.search, $options: 'i' } },
        { contactNumber: { $regex: filters.search, $options: 'i' } },
        { contactEmail: { $regex: filters.search, $options: 'i' } },
        { contactPerson: { $regex: filters.search, $options: 'i' } },
        { companyRegistrationNumber: { $regex: filters.search, $options: 'i' } }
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

    // Sync status and isActive for backward compatibility
    if (updateData.status) {
      if (updateData.status === 'ACTIVE') {
        updateData.isActive = true;
      } else if (updateData.status === 'INACTIVE') {
        updateData.isActive = false;
      }
    } else if (updateData.isActive !== undefined) {
      // Legacy support: if isActive is provided, sync with status
      updateData.status = updateData.isActive ? 'ACTIVE' : 'INACTIVE';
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

    // Soft delete by setting status to INACTIVE and isActive to false
    client.status = 'INACTIVE';
    client.isActive = false;
    client.setUpdatedBy(userId);
    await client.save();

    return client;
  }
}

module.exports = ClientService;