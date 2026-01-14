const OtherIncomeRepository = require('../repositories/OtherIncomeRepository');
const TaxFiling = require('../models/TaxFiling');
const mongoose = require('mongoose');

/**
 * Other Income Service
 * Handles business logic for other income operations
 */
class OtherIncomeService {
  /**
   * Get other income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Other income data or null if not found
   */
  static async getOtherIncomeByTaxFilingId(taxFilingId) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Verify tax filing exists
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      const repository = new OtherIncomeRepository();
      const otherIncome = await repository.getOtherIncomeByTaxFilingId(taxFilingId);

      return otherIncome;
    } catch (error) {
      console.error('Error in OtherIncomeService.getOtherIncomeByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Create or update other income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Other income data
   * @param {Array} data.items - Array of other income items
   * @param {Object} data.totals - Totals object
   * @returns {Promise<Object>} Created or updated other income
   */
  static async upsertOtherIncomeByTaxFilingId(taxFilingId, data) {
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
        throw new Error('Other income data is required');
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

      const repository = new OtherIncomeRepository();
      const result = await repository.upsertOtherIncomeByTaxFilingId(taxFilingId, {
        items: data.items || [],
        totals: data.totals || {
          total_gross_other_income_received: 0,
          total_adjusted_income: 0,
        },
      });

      return result;
    } catch (error) {
      console.error('Error in OtherIncomeService.upsertOtherIncomeByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Delete other income for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteOtherIncomeByTaxFilingId(taxFilingId) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      const repository = new OtherIncomeRepository();
      const result = await repository.deleteOtherIncomeByTaxFilingId(taxFilingId);
      return result;
    } catch (error) {
      console.error('Error in OtherIncomeService.deleteOtherIncomeByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Calculate totals for other income items
   * @param {Array} items - Array of other income items
   * @returns {Object} Calculated totals
   */
  static calculateTotals(items) {
    if (!Array.isArray(items)) {
      return {
        total_gross_other_income_received: 0,
        total_adjusted_income: 0,
      };
    }

    const total_gross_other_income_received = items.reduce((sum, item) => {
      return sum + (item.gross_other_income_received || 0);
    }, 0);

    const total_adjusted_income = items.reduce((sum, item) => {
      return sum + (item.amount || 0);
    }, 0);

    return {
      total_gross_other_income_received,
      total_adjusted_income,
    };
  }
}

module.exports = OtherIncomeService;

