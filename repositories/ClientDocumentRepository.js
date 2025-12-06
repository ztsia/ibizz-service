const BaseRepository = require('./BaseRepository');
const ClientDocument = require('../models/ClientDocument');

/**
 * Client Document Repository
 * Handles all database operations for ClientDocument model
 */
class ClientDocumentRepository extends BaseRepository {
  constructor() {
    super(ClientDocument);
  }

  /**
   * Find documents by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of client documents
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ client: clientId }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by client ID: ${error.message}`);
    }
  }

  /**
   * Find documents by user ID (uploader)
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ user: userId }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by user ID: ${error.message}`);
    }
  }

  /**
   * Find documents by category
   * @param {string} category - Document category
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByCategory(category, options = {}) {
    try {
      return await this.find({ category }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by category: ${error.message}`);
    }
  }

  /**
   * Find documents by status
   * @param {string} status - Document status (Pending, Available, Completed, In Progress)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by status: ${error.message}`);
    }
  }

  /**
   * Find documents by tax year
   * @param {string} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByTaxYear(taxYear, options = {}) {
    try {
      return await this.find({ taxYear }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by tax year: ${error.message}`);
    }
  }

  /**
   * Find required documents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of required documents
   */
  async findRequiredDocuments(options = {}) {
    try {
      return await this.find({ isRequired: true }, options);
    } catch (error) {
      throw new Error(`Failed to find required documents: ${error.message}`);
    }
  }

  /**
   * Find confidential documents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of confidential documents
   */
  async findConfidentialDocuments(options = {}) {
    try {
      return await this.find({ isConfidential: true }, options);
    } catch (error) {
      throw new Error(`Failed to find confidential documents: ${error.message}`);
    }
  }

  /**
   * Find documents by access level
   * @param {string} accessLevel - Access level (public, internal, confidential, restricted)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByAccessLevel(accessLevel, options = {}) {
    try {
      return await this.find({ accessLevel }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by access level: ${error.message}`);
    }
  }

  /**
   * Find processed documents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of processed documents
   */
  async findProcessedDocuments(options = {}) {
    try {
      return await this.find({ isProcessed: true }, options);
    } catch (error) {
      throw new Error(`Failed to find processed documents: ${error.message}`);
    }
  }

  /**
   * Find unprocessed documents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of unprocessed documents
   */
  async findUnprocessedDocuments(options = {}) {
    try {
      return await this.find({ isProcessed: false }, options);
    } catch (error) {
      throw new Error(`Failed to find unprocessed documents: ${error.message}`);
    }
  }

  /**
   * Find documents uploaded by specific user
   * @param {string} uploadedBy - User ID who uploaded
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByUploadedBy(uploadedBy, options = {}) {
    try {
      return await this.find({ uploadedBy }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by uploader: ${error.message}`);
    }
  }

  /**
   * Find documents reviewed by specific user
   * @param {string} reviewedBy - User ID who reviewed
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByReviewedBy(reviewedBy, options = {}) {
    try {
      return await this.find({ reviewedBy }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by reviewer: ${error.message}`);
    }
  }

  /**
   * Find documents pending review
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents pending review
   */
  async findPendingReview(options = {}) {
    try {
      return await this.find({
        status: { $in: ['Pending', 'In Progress'] },
        reviewedBy: { $exists: false }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find documents pending review: ${error.message}`);
    }
  }

  /**
   * Find overdue documents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of overdue documents
   */
  async findOverdueDocuments(options = {}) {
    try {
      const currentDate = new Date();
      return await this.find({
        dueDate: { $lt: currentDate },
        status: { $ne: 'Completed' },
        isRequired: true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find overdue documents: ${error.message}`);
    }
  }

  /**
   * Find documents by file type
   * @param {string} mimeType - MIME type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByFileType(mimeType, options = {}) {
    try {
      return await this.find({ mimeType }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by file type: ${error.message}`);
    }
  }

  /**
   * Find documents by tags
   * @param {Array<string>} tags - Array of tags
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async findByTags(tags, options = {}) {
    try {
      return await this.find({ tags: { $in: tags } }, options);
    } catch (error) {
      throw new Error(`Failed to find documents by tags: ${error.message}`);
    }
  }

  /**
   * Search documents by name or description
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching documents
   */
  async searchDocuments(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { documentName: regex },
          { fileName: regex },
          { description: regex },
          { notes: regex }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to search documents: ${error.message}`);
    }
  }

  /**
   * Update document status
   * @param {string} documentId - Document ID
   * @param {string} status - New status
   * @param {string} reviewedBy - User ID who reviewed (optional)
   * @returns {Promise<Object>} Updated document
   */
  async updateStatus(documentId, status, reviewedBy = null) {
    try {
      const updateData = { status };
      
      if (reviewedBy) {
        updateData.reviewedBy = reviewedBy;
        updateData.reviewedAt = new Date();
      }
      
      if (status === 'Completed') {
        updateData.completedDate = new Date();
      }
      
      return await this.update(documentId, updateData);
    } catch (error) {
      throw new Error(`Failed to update document status: ${error.message}`);
    }
  }

  /**
   * Mark document as processed
   * @param {string} documentId - Document ID
   * @param {Object} extractedData - Extracted data from processing
   * @returns {Promise<Object>} Updated document
   */
  async markAsProcessed(documentId, extractedData = {}) {
    try {
      return await this.update(documentId, {
        isProcessed: true,
        processedAt: new Date(),
        extractedData
      });
    } catch (error) {
      throw new Error(`Failed to mark document as processed: ${error.message}`);
    }
  }

  /**
   * Add tags to document
   * @param {string} documentId - Document ID
   * @param {Array<string>} tags - Tags to add
   * @returns {Promise<Object>} Updated document
   */
  async addTags(documentId, tags) {
    try {
      return await this.update(documentId, {
        $addToSet: { tags: { $each: tags } }
      });
    } catch (error) {
      throw new Error(`Failed to add tags to document: ${error.message}`);
    }
  }

  /**
   * Remove tags from document
   * @param {string} documentId - Document ID
   * @param {Array<string>} tags - Tags to remove
   * @returns {Promise<Object>} Updated document
   */
  async removeTags(documentId, tags) {
    try {
      return await this.update(documentId, {
        $pullAll: { tags }
      });
    } catch (error) {
      throw new Error(`Failed to remove tags from document: ${error.message}`);
    }
  }

  /**
   * Get document statistics
   * @param {string} clientId - Client ID (optional)
   * @returns {Promise<Object>} Document statistics
   */
  async getDocumentStats(clientId = null) {
    try {
      const matchStage = clientId ? { client: clientId } : {};
      
      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalDocuments: { $sum: 1 },
            pendingDocuments: {
              $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] }
            },
            completedDocuments: {
              $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] }
            },
            inProgressDocuments: {
              $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] }
            },
            processedDocuments: {
              $sum: { $cond: [{ $eq: ['$isProcessed', true] }, 1, 0] }
            },
            requiredDocuments: {
              $sum: { $cond: [{ $eq: ['$isRequired', true] }, 1, 0] }
            },
            confidentialDocuments: {
              $sum: { $cond: [{ $eq: ['$isConfidential', true] }, 1, 0] }
            },
            totalFileSize: { $sum: '$fileSize' },
            avgFileSize: { $avg: '$fileSize' }
          }
        }
      ]);

      const categoryStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 }
          }
        }
      ]);

      const statusStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]);

      return {
        ...stats[0] || {
          totalDocuments: 0,
          pendingDocuments: 0,
          completedDocuments: 0,
          inProgressDocuments: 0,
          processedDocuments: 0,
          requiredDocuments: 0,
          confidentialDocuments: 0,
          totalFileSize: 0,
          avgFileSize: 0
        },
        categoryDistribution: categoryStats,
        statusDistribution: statusStats
      };
    } catch (error) {
      throw new Error(`Failed to get document statistics: ${error.message}`);
    }
  }

  /**
   * Create new version of document
   * @param {string} documentId - Original document ID
   * @param {Object} newVersionData - New version data
   * @returns {Promise<Object>} Updated document
   */
  async createNewVersion(documentId, newVersionData) {
    try {
      const document = await this.findById(documentId);
      if (!document) {
        throw new Error('Document not found');
      }

      // Store previous version
      const previousVersion = {
        version: document.version,
        filePath: document.filePath,
        uploadedAt: document.updatedAt,
        uploadedBy: document.uploadedBy
      };

      // Update document with new version
      return await this.update(documentId, {
        ...newVersionData,
        version: document.version + 1,
        $push: { previousVersions: previousVersion }
      });
    } catch (error) {
      throw new Error(`Failed to create new document version: ${error.message}`);
    }
  }
}

module.exports = ClientDocumentRepository;