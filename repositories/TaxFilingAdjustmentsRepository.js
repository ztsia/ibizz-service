const BaseRepository = require('./BaseRepository');
const TaxFilingAdjustments = require('../models/TaxFilingAdjustments');

/**
 * Tax Filing Adjustments Repository
 * Handles all database operations for TaxFilingAdjustments model
 */
class TaxFilingAdjustmentsRepository extends BaseRepository {
  constructor() {
    super(TaxFilingAdjustments);
  }

  /**
   * Get adjustments for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Adjustments document or null
   */
  async getAdjustmentsByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get adjustments by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update adjustments for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Adjustments data
   * @returns {Promise<Object>} Created or updated adjustments
   */
  async upsertAdjustmentsByTaxFilingId(taxFilingId, data) {
    try {
      return await this.updateOne(
        { taxFilingId },
        {
          ...data,
          taxFilingId,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert adjustments: ${error.message}`);
    }
  }

  /**
   * Delete adjustments for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteAdjustmentsByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete adjustments: ${error.message}`);
    }
  }
}

module.exports = TaxFilingAdjustmentsRepository;

