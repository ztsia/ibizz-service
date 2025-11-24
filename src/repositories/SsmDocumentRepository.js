const BaseRepository = require('./BaseRepository');
const SsmDocument = require('../models/SsmDocument');

/**
 * Repository for SsmDocument model
 * Handles CRUD operations and business logic for SSM documents
 */
class SsmDocumentRepository extends BaseRepository {
  constructor() {
    super(SsmDocument);
  }

  /**
   * Find SSM documents by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of SSM documents
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding SSM documents by client: ${error.message}`);
    }
  }

  /**
   * Find SSM documents by document ID
   * @param {string} documentId - Document ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of SSM documents
   */
  async findByDocument(documentId, options = {}) {
    try {
      return await this.find({ documentId }, options);
    } catch (error) {
      throw new Error(`Error finding SSM documents by document: ${error.message}`);
    }
  }

  /**
   * Find SSM document by SSM number
   * @param {string} ssmNumber - SSM number
   * @returns {Promise<Object|null>} SSM document or null
   */
  async findBySsmNumber(ssmNumber) {
    try {
      return await this.findOne({ ssmNumber });
    } catch (error) {
      throw new Error(`Error finding SSM document by SSM number: ${error.message}`);
    }
  }

  /**
   * Find SSM documents by company name
   * @param {string} companyName - Company name
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of SSM documents
   */
  async findByCompanyName(companyName, options = {}) {
    try {
      return await this.find({
        companyName: {
          $regex: companyName,
          $options: 'i'
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding SSM documents by company name: ${error.message}`);
    }
  }

  /**
   * Find imported SSM documents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of imported SSM documents
   */
  async findImported(options = {}) {
    try {
      return await this.find({ isImported: true }, options);
    } catch (error) {
      throw new Error(`Error finding imported SSM documents: ${error.message}`);
    }
  }

  /**
   * Find SSM documents by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of SSM documents
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        ssmDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding SSM documents by date range: ${error.message}`);
    }
  }

  /**
   * Get latest SSM document for a client
   * @param {string} clientId - Client ID
   * @returns {Promise<Object|null>} Latest SSM document
   */
  async findLatestByClient(clientId) {
    try {
      return await this.model.findOne({ clientId: this.toObjectId(clientId) })
        .sort({ ssmDate: -1, importedDate: -1 })
        .populate('clientId', 'name contactEmail')
        .populate('documentId', 'documentName fileName');
    } catch (error) {
      throw new Error(`Error finding latest SSM document: ${error.message}`);
    }
  }

  /**
   * Validate SSM number uniqueness
   * @param {string} ssmNumber - SSM number
   * @param {string} excludeId - ID to exclude from check (for updates)
   * @returns {Promise<boolean>} True if unique, false otherwise
   */
  async isSsmNumberUnique(ssmNumber, excludeId = null) {
    try {
      const query = { ssmNumber };
      if (excludeId) {
        query._id = { $ne: this.toObjectId(excludeId) };
      }
      
      const existingDocument = await this.findOne(query);
      return !existingDocument;
    } catch (error) {
      throw new Error(`Error validating SSM number uniqueness: ${error.message}`);
    }
  }

  /**
   * Mark SSM document as imported
   * @param {string} id - SSM document ID
   * @param {Date} importedDate - Import date
   * @returns {Promise<Object>} Updated SSM document
   */
  async markAsImported(id, importedDate = new Date()) {
    try {
      return await this.update(id, {
        isImported: true,
        importedDate
      });
    } catch (error) {
      throw new Error(`Error marking SSM document as imported: ${error.message}`);
    }
  }

  /**
   * Update SSM data
   * @param {string} id - SSM document ID
   * @param {Object} ssmData - SSM data
   * @returns {Promise<Object>} Updated SSM document
   */
  async updateSsmData(id, ssmData) {
    try {
      return await this.update(id, { ssmData });
    } catch (error) {
      throw new Error(`Error updating SSM data: ${error.message}`);
    }
  }

  /**
   * Get SSM document statistics
   * @returns {Promise<Object>} SSM document statistics
   */
  async getSsmStatistics() {
    try {
      const result = await this.model.aggregate([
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
            uniqueCompanies: { $addToSet: '$companyName' },
            avgProcessingTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$importedDate', null] }, { $ne: ['$createdAt', null] }] },
                  { $subtract: ['$importedDate', '$createdAt'] },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            uniqueCompanyCount: { $size: '$uniqueCompanies' }
          }
        }
      ]);
      
      return result.length > 0 ? {
        ...result[0],
        uniqueCompanies: undefined // Remove the array, keep only the count
      } : {
        totalDocuments: 0,
        importedDocuments: 0,
        pendingDocuments: 0,
        uniqueCompanyCount: 0,
        avgProcessingTime: null
      };
    } catch (error) {
      throw new Error(`Error getting SSM statistics: ${error.message}`);
    }
  }

  /**
   * Get SSM documents by import status
   * @param {boolean} isImported - Import status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of SSM documents
   */
  async findByImportStatus(isImported, options = {}) {
    try {
      return await this.find({ isImported }, options);
    } catch (error) {
      throw new Error(`Error finding SSM documents by import status: ${error.message}`);
    }
  }

  /**
   * Get recently imported SSM documents
   * @param {number} days - Number of days to look back
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recently imported SSM documents
   */
  async findRecentlyImported(days = 30, options = {}) {
    try {
      const cutoffDate = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
      
      return await this.find({
        isImported: true,
        importedDate: { $gte: cutoffDate }
      }, {
        ...options,
        sort: { importedDate: -1 }
      });
    } catch (error) {
      throw new Error(`Error finding recently imported SSM documents: ${error.message}`);
    }
  }

  /**
   * Find SSM documents pending import
   * @param {number} daysOld - Number of days old (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending SSM documents
   */
  async findPendingImport(daysOld = null, options = {}) {
    try {
      const query = { isImported: false };
      
      if (daysOld) {
        const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000));
        query.createdAt = { $lte: cutoffDate };
      }
      
      return await this.find(query, {
        ...options,
        sort: { createdAt: 1 }
      });
    } catch (error) {
      throw new Error(`Error finding pending SSM documents: ${error.message}`);
    }
  }

  /**
   * Search SSM documents by multiple criteria
   * @param {Object} searchCriteria - Search criteria
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of SSM documents
   */
  async searchDocuments(searchCriteria, options = {}) {
    try {
      const query = {};
      
      if (searchCriteria.ssmNumber) {
        query.ssmNumber = {
          $regex: searchCriteria.ssmNumber,
          $options: 'i'
        };
      }
      
      if (searchCriteria.companyName) {
        query.companyName = {
          $regex: searchCriteria.companyName,
          $options: 'i'
        };
      }
      
      if (searchCriteria.isImported !== undefined) {
        query.isImported = searchCriteria.isImported;
      }
      
      if (searchCriteria.dateFrom || searchCriteria.dateTo) {
        query.ssmDate = {};
        if (searchCriteria.dateFrom) {
          query.ssmDate.$gte = new Date(searchCriteria.dateFrom);
        }
        if (searchCriteria.dateTo) {
          query.ssmDate.$lte = new Date(searchCriteria.dateTo);
        }
      }
      
      return await this.find(query, options);
    } catch (error) {
      throw new Error(`Error searching SSM documents: ${error.message}`);
    }
  }

  /**
   * Get SSM document processing metrics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Processing metrics
   */
  async getProcessingMetrics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalCreated: { $sum: 1 },
            totalImported: {
              $sum: { $cond: [{ $eq: ['$isImported', true] }, 1, 0] }
            },
            avgProcessingTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$importedDate', null] }, { $ne: ['$createdAt', null] }] },
                  { $subtract: ['$importedDate', '$createdAt'] },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            importRate: {
              $cond: [
                { $gt: ['$totalCreated', 0] },
                { $multiply: [{ $divide: ['$totalImported', '$totalCreated'] }, 100] },
                0
              ]
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalCreated: 0,
        totalImported: 0,
        avgProcessingTime: null,
        importRate: 0
      };
    } catch (error) {
      throw new Error(`Error getting processing metrics: ${error.message}`);
    }
  }
}

module.exports = SsmDocumentRepository;