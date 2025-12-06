const BaseRepository = require('./BaseRepository');
const RentalIncome = require('../models/RentalIncome');
const mongoose = require('mongoose');

/**
 * Rental Income Repository
 * Handles all database operations for RentalIncome model
 */
class RentalIncomeRepository extends BaseRepository {
  constructor() {
    super(RentalIncome);
  }

  /**
   * Get rental income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Rental income document or null
   */
  async getRentalIncomeByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get rental income by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update rental income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Rental income data
   * @returns {Promise<Object>} Created or updated rental income
   */
  async upsertRentalIncomeByTaxFilingId(taxFilingId, data) {
    try {
      const { items, summaryData, totals } = data;

      // Ensure all items have unique IDs using MongoDB ObjectId
      const processedItems = (items || []).map((item) => {
        let processedItem = { ...item };

        if (!item.id || item.id.trim() === '') {
          processedItem.id = new mongoose.Types.ObjectId().toString();
        }

        // Ensure otherFields also have IDs
        if (item.otherFields && Array.isArray(item.otherFields)) {
          processedItem.otherFields = item.otherFields.map((field) => {
            if (!field.id || field.id.trim() === '') {
              return {
                ...field,
                id: new mongoose.Types.ObjectId().toString(),
              };
            }
            return field;
          });
        }

        return processedItem;
      });

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          items: processedItems,
          summaryData: summaryData || {
            partnershipRental: 0,
            interestIncurred: 0,
            claimCABF: 0,
            setOffRentalLoss: false,
            setOffCategory: false,
          },
          totals: totals || {
            totalGrossRent: 0,
            totalNetRent: 0,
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
      throw new Error(`Failed to upsert rental income: ${error.message}`);
    }
  }

  /**
   * Delete rental income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteRentalIncomeByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete rental income: ${error.message}`);
    }
  }
}

module.exports = RentalIncomeRepository;

