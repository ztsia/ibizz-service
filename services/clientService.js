const Client = require('../models/Client');
const ClientDocument = require('../models/ClientDocument');
const { ERROR_CODES } = require('../utils/errorCodes');

// Initialize logger
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

class ClientService {
  /**
   * Create a new client
   */
  static async createClient(clientData, userId, userRole) {
    // Check if client with same company name already exists
    if (clientData.companyName) {
      const existingClient = await Client.findOne({
        $or: [
          { 'step1.companyName': clientData.companyName },
          { name: clientData.companyName }
        ]
      });

      if (existingClient) {
        throw new Error('CLIENT_ALREADY_EXISTS');
      }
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

    // Populate backward-compatible list view fields from form data
    const finalClientData = {
      ...clientData,
      // Map form fields to list view fields for backward compatibility
      name: clientData.companyName || clientData.name,
      company: clientData.companyName || clientData.company,
      email: clientData.contactEmail || clientData.email,
      contactNumber: clientData.contactPhone || clientData.contactNumber,
      industry: clientData.businessCode || clientData.industry,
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

    // Use lean() for better performance on read operations
    const [total, rawClients] = await Promise.all([
      Client.countDocuments(query),
      Client.find(query)
        .sort({ createdAt: -1 })
        .skip(startIndex)
        .limit(limit)
        .lean()
    ]);

    // Flatten step1 data for backward compatibility with old records
    const clients = rawClients.map(client => ({
      ...client,
      ...(client.step1 || {}),  // Spread step1 fields to root level
    }));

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

    // Use aggregation to get client with documents in a single query (fixes N+1 problem)
    const ClientRepository = require('../repositories/ClientRepository');
    const ClientDocumentRepository = require('../repositories/ClientDocumentRepository');
    const clientRepo = new ClientRepository();
    const docRepo = new ClientDocumentRepository();

    // Try to find client first
    const client = await clientRepo.findOne(query, { lean: false }); // Need full document for toObject()

    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Get documents in parallel (better than sequential) - fixes N+1 query problem
    const documents = await docRepo.find(
      { client: client._id },
      { lean: true, sort: { createdAt: -1 } }
    );

    // Add documents to client response and flatten step1 for backward compatibility
    const clientObj = client.toObject();
    const clientWithDocuments = {
      ...clientObj,
      ...(clientObj.step1 || {}),  // Spread step1 fields to root level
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