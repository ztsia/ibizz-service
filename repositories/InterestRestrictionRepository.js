const BaseRepository = require('./BaseRepository');
const InterestRestriction = require('../models/InterestRestriction');
const mongoose = require('mongoose');

/**
 * Interest Restriction Repository
 * Handles all database operations for InterestRestriction model
 */
class InterestRestrictionRepository extends BaseRepository {
  constructor() {
    super(InterestRestriction);
  }

  /**
   * Get interest restriction for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Interest restriction document or null
   */
  async getInterestRestrictionByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get interest restriction by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update interest restriction for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Interest restriction data
   * @returns {Promise<Object>} Created or updated interest restriction
   */
  async upsertInterestRestrictionByTaxFilingId(taxFilingId, data) {
    try {
      const {
        entries,
        computeMonthlyInterestRestriction,
        interestLossSetOff,
        selectedActivityType,
        totals,
      } = data;

      // Ensure all entries have unique IDs using MongoDB ObjectId
      const processedEntries = (entries || []).map((entry) => {
        if (!entry.id || entry.id.trim() === '') {
          return {
            ...entry,
            id: new mongoose.Types.ObjectId().toString(),
            createdAt: entry.createdAt ? new Date(entry.createdAt) : new Date(),
            updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(),
            dateAdded: entry.dateAdded ? new Date(entry.dateAdded) : new Date(),
          };
        }
        return {
          ...entry,
          createdAt: entry.createdAt ? new Date(entry.createdAt) : new Date(),
          updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(),
          dateAdded: entry.dateAdded ? new Date(entry.dateAdded) : new Date(),
        };
      });

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          entries: processedEntries,
          computeMonthlyInterestRestriction: computeMonthlyInterestRestriction || false,
          interestLossSetOff: interestLossSetOff || false,
          selectedActivityType: selectedActivityType || '',
          totals: totals || {
            totalGrossExpenses: 0,
            totalInvestments: 0,
            interestDisallowed: 0,
            totalInterestAllowable: 0,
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
      throw new Error(`Failed to upsert interest restriction: ${error.message}`);
    }
  }

  /**
   * Delete interest restriction for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteInterestRestrictionByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete interest restriction: ${error.message}`);
    }
  }
}

module.exports = InterestRestrictionRepository;

