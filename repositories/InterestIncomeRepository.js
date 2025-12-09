const BaseRepository = require('./BaseRepository');
const InterestIncome = require('../models/InterestIncome');
const mongoose = require('mongoose');

/**
 * Interest Income Repository
 * Handles all database operations for InterestIncome model
 */
class InterestIncomeRepository extends BaseRepository {
  constructor() {
    super(InterestIncome);
  }

  /**
   * Get interest income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Interest income document or null
   */
  async getInterestIncomeByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get interest income by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update interest income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Interest income data
   * @returns {Promise<Object>} Created or updated interest income
   */
  async upsertInterestIncomeByTaxFilingId(taxFilingId, data) {
    try {
      const { items, interestIncurredNotRelated, totalGrossInterest, totals } = data;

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
          interestIncurredNotRelated: interestIncurredNotRelated || 0,
          totalGrossInterest: totalGrossInterest || 0,
          totals: totals || {
            totalAmount: 0,
          },
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert interest income: ${error.message}`);
    }
  }

  /**
   * Delete interest income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteInterestIncomeByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete interest income: ${error.message}`);
    }
  }
}

module.exports = InterestIncomeRepository;

