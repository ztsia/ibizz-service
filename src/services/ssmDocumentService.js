const SsmDocumentRepository = require('../repositories/SsmDocumentRepository');
const ClientRepository = require('../repositories/ClientRepository');
const ClientDocumentRepository = require('../repositories/ClientDocumentRepository');

/**
 * SSM Document Service
 * Business logic for SSM document operations
 */
class SsmDocumentService {
  constructor() {
    this.ssmDocumentRepository = new SsmDocumentRepository();
    this.clientRepository = new ClientRepository();
    this.clientDocumentRepository = new ClientDocumentRepository();
  }

  /**
   * Get all SSM documents with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated SSM documents
   */
  async getAllSsmDocuments(filters = {}, options = {}) {
    try {
      return await this.ssmDocumentRepository.paginate(filters, options);
    } catch (error) {
      throw new Error(`Failed to get SSM documents: ${error.message}`);
    }
  }

  /**
   * Get SSM document by ID
   * @param {string} id - SSM document ID
   * @returns {Promise<Object|null>} SSM document or null
   */
  async getSsmDocumentById(id) {
    try {
      return await this.ssmDocumentRepository.findById(id, {
        populate: [
          { path: 'clientId', select: 'name contactEmail companyRegistrationNumber' },
          { path: 'documentId', select: 'documentName fileName filePath' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get SSM document: ${error.message}`);
    }
  }

  /**
   * Create new SSM document
   * @param {Object} ssmDocumentData - SSM document data
   * @returns {Promise<Object>} Created SSM document
   */
  async createSsmDocument(ssmDocumentData) {
    try {
      // Validate client exists
      const client = await this.clientRepository.findById(ssmDocumentData.clientId);
      if (!client) {
        throw new Error('Client not found');
      }

      // Validate document exists if provided
      if (ssmDocumentData.documentId) {
        const document = await this.clientDocumentRepository.findById(ssmDocumentData.documentId);
        if (!document) {
          throw new Error('Document not found');
        }
      }

      // Check for duplicate SSM number
      const existingSsm = await this.ssmDocumentRepository.findOne({
        ssmNumber: ssmDocumentData.ssmNumber,
        clientId: ssmDocumentData.clientId
      });
      
      if (existingSsm) {
        throw new Error('SSM document with this number already exists for this client');
      }

      // Set default values
      const ssmData = {
        ...ssmDocumentData,
        isImported: false,
        importedDate: null
      };

      return await this.ssmDocumentRepository.create(ssmData);
    } catch (error) {
      throw new Error(`Failed to create SSM document: ${error.message}`);
    }
  }

  /**
   * Update SSM document
   * @param {string} id - SSM document ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated SSM document
   */
  async updateSsmDocument(id, updateData) {
    try {
      // Validate client exists if being updated
      if (updateData.clientId) {
        const client = await this.clientRepository.findById(updateData.clientId);
        if (!client) {
          throw new Error('Client not found');
        }
      }

      // Validate document exists if being updated
      if (updateData.documentId) {
        const document = await this.clientDocumentRepository.findById(updateData.documentId);
        if (!document) {
          throw new Error('Document not found');
        }
      }

      // Check for duplicate SSM number if being updated
      if (updateData.ssmNumber) {
        const existingSsm = await this.ssmDocumentRepository.findOne({
          ssmNumber: updateData.ssmNumber,
          clientId: updateData.clientId,
          _id: { $ne: id }
        });
        
        if (existingSsm) {
          throw new Error('SSM document with this number already exists for this client');
        }
      }

      return await this.ssmDocumentRepository.update(id, updateData);
    } catch (error) {
      throw new Error(`Failed to update SSM document: ${error.message}`);
    }
  }

  /**
   * Delete SSM document
   * @param {string} id - SSM document ID
   * @returns {Promise<Object|null>} Deleted SSM document
   */
  async deleteSsmDocument(id) {
    try {
      return await this.ssmDocumentRepository.delete(id);
    } catch (error) {
      throw new Error(`Failed to delete SSM document: ${error.message}`);
    }
  }

  /**
   * Get SSM documents by client
   * @param {string} clientId - Client ID
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated SSM documents
   */
  async getSsmDocumentsByClient(clientId, options = {}) {
    try {
      // Validate client exists
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new Error('Client not found');
      }

      return await this.ssmDocumentRepository.paginate(
        { clientId },
        {
          ...options,
          populate: [{ path: 'documentId', select: 'documentName fileName filePath' }]
        }
      );
    } catch (error) {
      throw new Error(`Failed to get client SSM documents: ${error.message}`);
    }
  }

  /**
   * Import SSM document data
   * @param {string} id - SSM document ID
   * @param {Object} ssmData - SSM data to import
   * @returns {Promise<Object|null>} Updated SSM document
   */
  async importSsmDocument(id, ssmData) {
    try {
      const updateData = {
        ssmData,
        isImported: true,
        importedDate: new Date()
      };

      return await this.ssmDocumentRepository.update(id, updateData);
    } catch (error) {
      throw new Error(`Failed to import SSM document: ${error.message}`);
    }
  }

  /**
   * Validate SSM document
   * @param {string} id - SSM document ID
   * @returns {Promise<Object>} Validation result
   */
  async validateSsmDocument(id) {
    try {
      const ssmDocument = await this.ssmDocumentRepository.findById(id);
      if (!ssmDocument) {
        throw new Error('SSM document not found');
      }

      const validationResult = {
        isValid: true,
        errors: [],
        warnings: []
      };

      // Validate required fields
      if (!ssmDocument.ssmNumber) {
        validationResult.isValid = false;
        validationResult.errors.push('SSM number is required');
      }

      if (!ssmDocument.companyName) {
        validationResult.isValid = false;
        validationResult.errors.push('Company name is required');
      }

      if (!ssmDocument.ssmDate) {
        validationResult.isValid = false;
        validationResult.errors.push('SSM date is required');
      }

      // Validate SSM number format (Malaysian format)
      if (ssmDocument.ssmNumber && !/^\d{12}$/.test(ssmDocument.ssmNumber)) {
        validationResult.isValid = false;
        validationResult.errors.push('SSM number must be 12 digits');
      }

      // Check if SSM date is not in the future
      if (ssmDocument.ssmDate && new Date(ssmDocument.ssmDate) > new Date()) {
        validationResult.warnings.push('SSM date is in the future');
      }

      // Check if document is imported
      if (!ssmDocument.isImported) {
        validationResult.warnings.push('SSM document data has not been imported');
      }

      return validationResult;
    } catch (error) {
      throw new Error(`Failed to validate SSM document: ${error.message}`);
    }
  }

  /**
   * Get SSM document statistics
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Statistics
   */
  async getSsmDocumentStats(filters = {}) {
    try {
      const pipeline = [
        { $match: filters },
        {
          $group: {
            _id: null,
            totalDocuments: { $sum: 1 },
            importedDocuments: {
              $sum: { $cond: [{ $eq: ['$isImported', true] }, 1, 0] }
            },
            pendingDocuments: {
              $sum: { $cond: [{ $eq: ['$isImported', false] }, 1, 0] }
            },
            uniqueClients: { $addToSet: '$clientId' }
          }
        },
        {
          $project: {
            _id: 0,
            totalDocuments: 1,
            importedDocuments: 1,
            pendingDocuments: 1,
            uniqueClients: { $size: '$uniqueClients' },
            importRate: {
              $cond: [
                { $eq: ['$totalDocuments', 0] },
                0,
                { $multiply: [{ $divide: ['$importedDocuments', '$totalDocuments'] }, 100] }
              ]
            }
          }
        }
      ];

      const result = await this.ssmDocumentRepository.aggregate(pipeline);
      
      return result[0] || {
        totalDocuments: 0,
        importedDocuments: 0,
        pendingDocuments: 0,
        uniqueClients: 0,
        importRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get SSM document statistics: ${error.message}`);
    }
  }

  /**
   * Search SSM documents
   * @param {string} searchTerm - Search term
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results
   */
  async searchSsmDocuments(searchTerm, options = {}) {
    try {
      const searchFilters = {
        $or: [
          { ssmNumber: { $regex: searchTerm, $options: 'i' } },
          { companyName: { $regex: searchTerm, $options: 'i' } }
        ]
      };

      return await this.ssmDocumentRepository.paginate(searchFilters, {
        ...options,
        populate: [
          { path: 'clientId', select: 'name contactEmail' },
          { path: 'documentId', select: 'documentName fileName' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to search SSM documents: ${error.message}`);
    }
  }
}

module.exports = SsmDocumentService;