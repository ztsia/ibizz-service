const BaseRepository = require('./BaseRepository');
const OtherIncome = require('../models/OtherIncome');
const mongoose = require('mongoose');

/**
 * Other Income Repository
 * Handles all database operations for OtherIncome model
 */
class OtherIncomeRepository extends BaseRepository {
  constructor() {
    super(OtherIncome);
  }

  /**
   * Get other income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Other income document or null
   */
  async getOtherIncomeByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get other income by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update other income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Other income data
   * @returns {Promise<Object>} Created or updated other income
   */
  async upsertOtherIncomeByTaxFilingId(taxFilingId, data) {
    try {
      const { items, totals } = data;

      // Ensure all items have unique IDs using MongoDB ObjectId
      const processedItems = (items || []).map((item) => {
        let processedItem = { ...item };

        if (!item.id || item.id.trim() === '') {
          processedItem.id = new mongoose.Types.ObjectId().toString();
        }

        // Ensure direct_expenses_table items also have IDs
        if (item.direct_expenses_table && Array.isArray(item.direct_expenses_table)) {
          processedItem.direct_expenses_table = item.direct_expenses_table.map((expense) => {
            if (!expense.id || expense.id.trim() === '') {
              return {
                ...expense,
                id: new mongoose.Types.ObjectId().toString(),
              };
            }
            return expense;
          });
        }

        return processedItem;
      });

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          items: processedItems,
          totals: totals || {
            total_gross_other_income_received: 0,
            total_adjusted_income: 0,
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
      throw new Error(`Failed to upsert other income: ${error.message}`);
    }
  }

  /**
   * Delete other income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteOtherIncomeByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete other income: ${error.message}`);
    }
  }
}

module.exports = OtherIncomeRepository;

