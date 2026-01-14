const InterestIncomeRepository = require('../repositories/InterestIncomeRepository');
const TaxFiling = require('../models/TaxFiling');
const mongoose = require('mongoose');

/**
 * Interest Income Service
 * Handles business logic for interest income operations
 */
class InterestIncomeService {
  /**
   * Get interest income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Interest income data or null if not found
   */
  static async getInterestIncomeByTaxFilingId(taxFilingId) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Verify tax filing exists
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      const repository = new InterestIncomeRepository();
      const interestIncome = await repository.getInterestIncomeByTaxFilingId(taxFilingId);

      return interestIncome;
    } catch (error) {
      console.error('Error in InterestIncomeService.getInterestIncomeByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Create or update interest income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Interest income data
   * @param {Array} data.items - Array of interest income items
   * @param {number} data.interestIncurredNotRelated - Interest incurred not related
   * @param {number} data.totalGrossInterest - Total gross interest
   * @param {Object} data.totals - Totals object
   * @returns {Promise<Object>} Created or updated interest income
   */
  static async upsertInterestIncomeByTaxFilingId(taxFilingId, data) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Verify tax filing exists
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      // Validate data structure
      if (!data || typeof data !== 'object') {
        throw new Error('Interest income data is required');
      }

      if (!Array.isArray(data.items)) {
        throw new Error('Items must be an array');
      }

      // Validate items
      for (const item of data.items) {
        if (item.amount === undefined || item.amount === null) {
          throw new Error('Each item must have an amount');
        }
        if (typeof item.amount !== 'number' || item.amount < 0) {
          throw new Error('Item amount must be a non-negative number');
        }
      }

      const repository = new InterestIncomeRepository();
      const result = await repository.upsertInterestIncomeByTaxFilingId(taxFilingId, {
        items: data.items || [],
        interestIncurredNotRelated: data.interestIncurredNotRelated || 0,
        totalGrossInterest: data.totalGrossInterest || 0,
        totals: data.totals || {
          totalAmount: 0,
        },
      });

      return result;
    } catch (error) {
      console.error('Error in InterestIncomeService.upsertInterestIncomeByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Delete interest income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteInterestIncomeByTaxFilingId(taxFilingId) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      const repository = new InterestIncomeRepository();
      const result = await repository.deleteInterestIncomeByTaxFilingId(taxFilingId);
      return result;
    } catch (error) {
      console.error('Error in InterestIncomeService.deleteInterestIncomeByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Calculate totals for interest income items
   * @param {Array} items - Array of interest income items
   * @returns {Object} Calculated totals
   */
  static calculateTotals(items) {
    if (!Array.isArray(items)) {
      return { totalAmount: 0 };
    }

    const totalAmount = items.reduce((sum, item) => {
      return sum + (item.amount || 0);
    }, 0);

    return {
      totalAmount,
    };
  }
}

module.exports = InterestIncomeService;




