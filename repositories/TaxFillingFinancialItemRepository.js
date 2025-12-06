const BaseRepository = require('./BaseRepository');
const TaxFillingFinancialItem = require('../models/TaxFillingFinancialItem');

/**
 * Tax Filing Financial Item Repository
 * Handles all database operations for TaxFillingFinancialItem model
 */
class TaxFillingFinancialItemRepository extends BaseRepository {
  constructor() {
    super(TaxFillingFinancialItem);
  }

  /**
   * Get financial items for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Financial items document or null
   */
  async getFinancialItemsByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get financial items by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update financial items for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} financialData - Financial items data (pLItems, bSItems, etc.)
   * @returns {Promise<Object>} Created or updated financial items
   */
  async upsertFinancialItemsByTaxFilingId(taxFilingId, financialData) {
    try {
      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          ...financialData,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert financial items: ${error.message}`);
    }
  }

  /**
   * Delete financial items for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteFinancialItemsByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete financial items: ${error.message}`);
    }
  }
}

module.exports = TaxFillingFinancialItemRepository;

