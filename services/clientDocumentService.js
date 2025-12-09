const ClientDocument = require('../models/ClientDocument');
const Client = require('../models/Client');
const { ERROR_CODES } = require('../utils/errorCodes');

class ClientDocumentService {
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
   * Create a new document
   */
  static async createDocument(documentData, userId, userRole) {
    const { client: clientId } = documentData;
    
    // Verify client exists and user has access
    await this.checkClientAccess(clientId, userRole, userId);

    const finalDocumentData = {
      ...documentData,
      user: userId,
      uploadedBy: userId
    };

    const document = new ClientDocument(finalDocumentData);
    await document.save();
    
    return document;
  }

  /**
   * Get documents with filtering and pagination
   */
  static async getDocuments(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    const startIndex = (page - 1) * limit;

    // Build query based on user role
    let query = {};
    
    // If user is not admin, only show documents from their assigned clients
    if (userRole !== 'admin') {
      const userClients = await Client.find({ 
        $or: [
          { assignedPreparer: userId },
          { user: userId }
        ]
      }).select('_id');
      
      const clientIds = userClients.map(client => client._id);
      query.client = { $in: clientIds };
    }

    // Apply filters
    if (filters.clientId) {
      // Verify access to specific client
      await this.checkClientAccess(filters.clientId, userRole, userId);
      query.client = filters.clientId;
    }
    if (filters.category) {
      query.category = filters.category;
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.taxYear) {
      query.taxYear = filters.taxYear;
    }
    if (filters.isRequired !== undefined) {
      query.isRequired = filters.isRequired;
    }
    if (filters.uploadedBy) {
      query.uploadedBy = filters.uploadedBy;
    }

    const documents = await ClientDocument.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(startIndex);

    const total = await ClientDocument.countDocuments(query);

    return {
      documents,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalDocuments: total,
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1
      }
    };
  }

  /**
   * Get document by ID
   */
  static async getDocumentById(documentId, userRole, userId) {
    const document = await ClientDocument.findById(documentId);

    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    // Verify user has access to the client this document belongs to
    await this.checkClientAccess(document.client, userRole, userId);

    return document;
  }

  /**
   * Update document
   */
  static async updateDocument(documentId, updateData, userRole, userId) {
    const document = await ClientDocument.findById(documentId);

    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    // Verify user has access to the client this document belongs to
    await this.checkClientAccess(document.client, userRole, userId);

    // Update the document
    Object.assign(document, updateData);
    
    // If status is being updated to completed, set completion date
    if (updateData.status === 'Completed' && document.status !== 'Completed') {
      document.completedDate = new Date();
    }
    
    // If document is being reviewed, set review info
    if (updateData.status && updateData.status !== document.status) {
      document.reviewedBy = userId;
      document.reviewedAt = new Date();
    }

    await document.save();
    return document;
  }

  /**
   * Delete document (soft delete)
   */
  static async deleteDocument(documentId, userRole, userId) {
    const document = await ClientDocument.findById(documentId);

    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    // Verify user has access to the client this document belongs to
    await this.checkClientAccess(document.client, userRole, userId);

    // Perform soft delete
    await document.softDelete(userId);
    
    return { message: 'Document deleted successfully' };
  }

  /**
   * Get documents by category for a client
   */
  static async getDocumentsByCategory(clientId, category, userRole, userId) {
    // Verify client exists and user has access
    await this.checkClientAccess(clientId, userRole, userId);

    const documents = await ClientDocument.getByCategory(clientId, category);
    return documents;
  }

  /**
   * Get pending documents for a client
   */
  static async getPendingDocuments(clientId, userRole, userId) {
    // Verify client exists and user has access
    await this.checkClientAccess(clientId, userRole, userId);

    const documents = await ClientDocument.getPendingDocuments(clientId);
    return documents;
  }

  /**
   * Update document status
   */
  static async updateDocumentStatus(documentId, status, userRole, userId) {
    const document = await ClientDocument.findById(documentId);

    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    // Verify user has access to the client this document belongs to
    await this.checkClientAccess(document.client, userRole, userId);

    await document.updateStatus(status, userId);
    return document;
  }

  /**
   * Restore deleted document
   */
  static async restoreDocument(documentId, userRole, userId) {
    // Find document including deleted ones
    const document = await ClientDocument.findOne({ _id: documentId }).setOptions({ skipFilter: true });

    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    if (!document.isDeleted) {
      throw new Error('DOCUMENT_NOT_DELETED');
    }

    // Verify user has access to the client this document belongs to
    await this.checkClientAccess(document.client, userRole, userId);

    await document.restore();
    return document;
  }
}

module.exports = ClientDocumentService;