const BaseRepository = require('./BaseRepository');
const TaxFilingDividends = require('../models/TaxFilingDividends');
const mongoose = require('mongoose');

/**
 * Tax Filing Dividends Repository
 * Handles all database operations for TaxFilingDividends model
 */
class TaxFilingDividendsRepository extends BaseRepository {
  constructor() {
    super(TaxFilingDividends);
  }

  /**
   * Get dividends for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Dividends document or null
   */
  async getDividendsByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get dividends by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update dividends for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Array} items - Dividend items array
   * @returns {Promise<Object>} Created or updated dividends
   */
  async upsertDividendsByTaxFilingId(taxFilingId, items, totalInterestIncurred = 0) {
    try {
      // Ensure all items have unique IDs using MongoDB ObjectId
      const processedItems = (items || []).map((item) => {
        if (!item.id || item.id.trim() === '') {
          return {
            ...item,
            id: new mongoose.Types.ObjectId().toString(),
          };
        }
        return item;
      });

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          items: processedItems,
          totalInterestIncurred: Number(totalInterestIncurred) || 0,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert dividends: ${error.message}`);
    }
  }

  /**
   * Delete dividends for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteDividendsByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete dividends: ${error.message}`);
    }
  }
}

module.exports = TaxFilingDividendsRepository;

