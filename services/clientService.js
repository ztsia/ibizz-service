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
          { companyName: clientData.companyName },
          { 'step1.companyName': clientData.companyName },
          { name: clientData.companyName } // Include legacy field for completeness
        ]
      });

      if (existingClient) {
        throw new Error('CLIENT_ALREADY_EXISTS');
      }
    }

    // Convert financialPeriod array to string (RangePicker returns array)
    if (Array.isArray(clientData.financialPeriod)) {
      clientData.financialPeriod = clientData.financialPeriod.join(' - ');
    }

    // Ensure status is set (default to ACTIVE if not provided)
    if (!clientData.status) {
      clientData.status = 'ACTIVE';
    }

    // Populate client data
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
    const { page, limit, sortField, sortOrder } = pagination;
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
      if (filters.status === 'ACTIVE') {
        // Match explicitly ACTIVE or legacy clients without status field (default active)
        query.$or = [
          { status: 'ACTIVE' },
          { status: { $exists: false }, isActive: { $ne: false } }
        ];
      } else {
        // INACTIVE - must explicitly be set
        query.$or = [
          { status: 'INACTIVE' },
          { isActive: false }
        ];
      }
    } else if (filters.isActive !== undefined) {
      // Legacy support: if isActive is provided, sync with status
      const isActiveValue = filters.isActive === 'true' || filters.isActive === true;
      query.isActive = isActiveValue;
      query.status = isActiveValue ? 'ACTIVE' : 'INACTIVE';
    }
    if (filters.businessCode) {
      query.$or = [
        { businessCode: { $regex: filters.businessCode, $options: 'i' } },
        { 'step1.businessCode': { $regex: filters.businessCode, $options: 'i' } }
      ];
    }
    if (filters.companyName) {
      query.$or = [
        { companyName: { $regex: filters.companyName, $options: 'i' } },
        { 'step1.companyName': { $regex: filters.companyName, $options: 'i' } },
        { company: { $regex: filters.companyName, $options: 'i' } },
        { name: { $regex: filters.companyName, $options: 'i' } }
      ];
    }
    if (filters.contactEmail) {
      query.contactEmail = { $regex: filters.contactEmail, $options: 'i' };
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
        { companyName: { $regex: filters.search, $options: 'i' } },
        { 'step1.companyName': { $regex: filters.search, $options: 'i' } },
        { company: { $regex: filters.search, $options: 'i' } },
        { name: { $regex: filters.search, $options: 'i' } },
        { contactEmail: { $regex: filters.search, $options: 'i' } },
        { taxReferenceNo: { $regex: filters.search, $options: 'i' } },
        { businessCode: { $regex: filters.search, $options: 'i' } },
        { 'step1.businessCode': { $regex: filters.search, $options: 'i' } },
        { contactPhone: { $regex: filters.search, $options: 'i' } },
        { contactPerson: { $regex: filters.search, $options: 'i' } }
      ];
    }

    // Use lean() for better performance on read operations
    const [total, rawClients] = await Promise.all([
      Client.countDocuments(query),
      Client.find(query)
        .sort(sortField ? { [sortField]: sortOrder === 'ascend' ? 1 : -1 } : { updatedAt: -1 })
        .skip(startIndex)
        .limit(limit)
        .lean()
    ]);

    // Lazy Read: Map clients to ensure backward compatibility
    // Priority: Flat Field > Step 1 > Legacy Field
    const clients = rawClients.map(client => {
      const step1 = client.step1 || {};

      return {
        ...client,
        id: client._id.toString(),
        displayName: client.companyName || step1.companyName || client.company || client.name || 'Unnamed Client',
        companyName: client.companyName || step1.companyName || client.company || client.name,
        taxReferenceNo: client.taxReferenceNo || step1.taxReferenceNo,
        businessCode: client.businessCode || step1.businessCode,
        financialPeriod: client.financialPeriod || step1.financialPeriod,
        contactEmail: client.contactEmail || step1.contactEmail || client.email,
        contactPhone: client.contactPhone || step1.contactPhone || client.contactNumber,
      };
    });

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
      id: clientObj._id.toString(), // Map _id to id for frontend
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

    // Convert financialPeriod array to string (RangePicker returns array)
    if (Array.isArray(updateData.financialPeriod)) {
      updateData.financialPeriod = updateData.financialPeriod.join(' - ');
    }

    // Set the user who is making the update for history tracking
    Object.assign(client, updateData);
    client.setUpdatedBy(userId);
    await client.save();

    return client;
  }

  /**
   * Delete (hard delete) a client
   */
  static async deleteClient(clientId, userId) {
    const client = await Client.findByIdAndDelete(clientId);

    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    return client;
  }

  /**
   * Get client history
   */
  static async getClientHistory(clientId) {
    const ClientHistory = require('../models/ClientHistory');
    return await ClientHistory.getClientHistory(clientId);
  }
}

module.exports = ClientService;