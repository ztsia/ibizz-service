const BaseRepository = require('./BaseRepository');
const TaxFilingDocument = require('../models/TaxFilingDocument');

/**
 * Tax Filing Document Repository
 * Handles all database operations for TaxFilingDocument model
 */
class TaxFilingDocumentRepository extends BaseRepository {
  constructor() {
    super(TaxFilingDocument);
  }

  /**
   * Get all documents for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of documents
   */
  async getDocumentsByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.find(
        { taxFilingId },
        {
          sort: { uploadedAt: -1 },
          lean: true,
          ...options,
        }
      );
    } catch (error) {
      throw new Error(`Failed to get documents by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Get or create document collection for a tax filing (returns single document with uploadedFiles array)
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Document collection or null
   */
  async getDocumentCollectionByTaxFilingId(taxFilingId) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true });
    } catch (error) {
      throw new Error(`Failed to get document collection by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Upsert document collection for a tax filing (stores uploadedFiles array)
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} documentData - Document data with uploadedFiles array
   * @returns {Promise<Object>} Saved document collection
   */
  async upsertDocumentCollection(taxFilingId, documentData) {
    try {
      return await this.updateOne(
        { taxFilingId },
        {
          ...documentData,
          taxFilingId,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert document collection: ${error.message}`);
    }
  }

  /**
   * Create a document for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} documentData - Document data
   * @returns {Promise<Object>} Created document
   */
  async createTaxFilingDocument(taxFilingId, documentData) {
    try {
      return await this.create({
        taxFilingId,
        ...documentData,
      });
    } catch (error) {
      throw new Error(`Failed to create tax filing document: ${error.message}`);
    }
  }

  /**
   * Update a document
   * @param {string} documentId - Document ID
   * @param {Object} updates - Update data
   * @returns {Promise<Object>} Updated document
   */
  async updateTaxFilingDocument(documentId, updates) {
    try {
      return await this.update(documentId, updates);
    } catch (error) {
      throw new Error(`Failed to update tax filing document: ${error.message}`);
    }
  }

  /**
   * Delete a document
   * @param {string} documentId - Document ID
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteTaxFilingDocument(documentId) {
    try {
      const result = await this.delete(documentId);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete tax filing document: ${error.message}`);
    }
  }

  /**
   * Delete all documents for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object>} Delete result
   */
  async deleteDocumentsByTaxFilingId(taxFilingId) {
    try {
      return await this.deleteMany({ taxFilingId });
    } catch (error) {
      throw new Error(`Failed to delete documents by tax filing ID: ${error.message}`);
    }
  }
}

module.exports = TaxFilingDocumentRepository;

