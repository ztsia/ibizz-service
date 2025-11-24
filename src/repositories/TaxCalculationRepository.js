const BaseRepository = require('./BaseRepository');
const TaxCalculation = require('../models/TaxCalculation');

/**
 * Tax Calculation Repository
 * Handles all database operations for TaxCalculation model
 */
class TaxCalculationRepository extends BaseRepository {
  constructor() {
    super(TaxCalculation);
  }

  /**
   * Find tax calculations by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax calculations
   */
  async findByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, {
        sort: { calculationDate: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find tax calculations by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Find tax calculations by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax calculations
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ clientId }, {
        sort: { calculationDate: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find tax calculations by client ID: ${error.message}`);
    }
  }

  /**
   * Find tax calculations by calculation type
   * @param {string} calculationType - Calculation type (income, deduction, liability, refund)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax calculations
   */
  async findByCalculationType(calculationType, options = {}) {
    try {
      return await this.find({ calculationType }, options);
    } catch (error) {
      throw new Error(`Failed to find tax calculations by calculation type: ${error.message}`);
    }
  }

  /**
   * Find final tax calculations
   * @param {string} taxFilingId - Tax filing ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of final tax calculations
   */
  async findFinalCalculations(taxFilingId = null, options = {}) {
    try {
      const query = { isFinal: true };
      if (taxFilingId) {
        query.taxFilingId = taxFilingId;
      }
      
      return await this.find(query, options);
    } catch (error) {
      throw new Error(`Failed to find final tax calculations: ${error.message}`);
    }
  }

  /**
   * Find draft tax calculations
   * @param {string} taxFilingId - Tax filing ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of draft tax calculations
   */
  async findDraftCalculations(taxFilingId = null, options = {}) {
    try {
      const query = { isFinal: false };
      if (taxFilingId) {
        query.taxFilingId = taxFilingId;
      }
      
      return await this.find(query, options);
    } catch (error) {
      throw new Error(`Failed to find draft tax calculations: ${error.message}`);
    }
  }

  /**
   * Find calculations by amount range
   * @param {number} minAmount - Minimum amount
   * @param {number} maxAmount - Maximum amount
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax calculations
   */
  async findByAmountRange(minAmount, maxAmount, options = {}) {
    try {
      return await this.find({
        resultAmount: {
          $gte: minAmount,
          $lte: maxAmount
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find tax calculations by amount range: ${error.message}`);
    }
  }

  /**
   * Find calculations by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax calculations
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        calculationDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find tax calculations by date range: ${error.message}`);
    }
  }

  /**
   * Get latest calculation for a filing and type
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} calculationType - Calculation type
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Latest tax calculation or null
   */
  async getLatestCalculation(taxFilingId, calculationType, options = {}) {
    try {
      return await this.findOne(
        { taxFilingId, calculationType },
        {
          sort: { calculationDate: -1 },
          ...options
        }
      );
    } catch (error) {
      throw new Error(`Failed to get latest calculation: ${error.message}`);
    }
  }

  /**
   * Get final calculation for a filing and type
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} calculationType - Calculation type
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Final tax calculation or null
   */
  async getFinalCalculation(taxFilingId, calculationType, options = {}) {
    try {
      return await this.findOne(
        { taxFilingId, calculationType, isFinal: true },
        options
      );
    } catch (error) {
      throw new Error(`Failed to get final calculation: ${error.message}`);
    }
  }

  /**
   * Create or update calculation
   * @param {Object} calculationData - Calculation data
   * @param {boolean} markAsFinal - Whether to mark as final
   * @returns {Promise<Object>} Created or updated tax calculation
   */
  async createOrUpdateCalculation(calculationData, markAsFinal = false) {
    try {
      const { taxFilingId, calculationType } = calculationData;
      
      // If marking as final, first unmark any existing final calculations
      if (markAsFinal) {
        await this.updateMany(
          { taxFilingId, calculationType, isFinal: true },
          { isFinal: false }
        );
      }
      
      const existingCalculation = await this.findOne({
        taxFilingId,
        calculationType,
        isFinal: false
      });
      
      const dataToSave = {
        ...calculationData,
        isFinal: markAsFinal,
        calculationDate: new Date()
      };
      
      if (existingCalculation && !markAsFinal) {
        return await this.update(existingCalculation._id, dataToSave);
      } else {
        return await this.create(dataToSave);
      }
    } catch (error) {
      throw new Error(`Failed to create or update calculation: ${error.message}`);
    }
  }

  /**
   * Mark calculation as final
   * @param {string} calculationId - Calculation ID
   * @returns {Promise<Object>} Updated tax calculation
   */
  async markAsFinal(calculationId) {
    try {
      const calculation = await this.findById(calculationId);
      if (!calculation) {
        throw new Error('Calculation not found');
      }
      
      // Unmark any existing final calculations of the same type
      await this.updateMany(
        {
          taxFilingId: calculation.taxFilingId,
          calculationType: calculation.calculationType,
          isFinal: true,
          _id: { $ne: calculationId }
        },
        { isFinal: false }
      );
      
      return await this.update(calculationId, { isFinal: true });
    } catch (error) {
      throw new Error(`Failed to mark calculation as final: ${error.message}`);
    }
  }

  /**
   * Get calculation summary for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object>} Calculation summary
   */
  async getCalculationSummary(taxFilingId) {
    try {
      const calculations = await this.findByTaxFilingId(taxFilingId);
      
      const summary = {
        income: { amount: 0, breakdown: {}, isFinal: false },
        deduction: { amount: 0, breakdown: {}, isFinal: false },
        liability: { amount: 0, breakdown: {}, isFinal: false },
        refund: { amount: 0, breakdown: {}, isFinal: false }
      };
      
      calculations.forEach(calc => {
        if (calc.isFinal) {
          summary[calc.calculationType] = {
            amount: calc.resultAmount,
            breakdown: calc.breakdown || {},
            isFinal: true,
            calculationDate: calc.calculationDate
          };
        }
      });
      
      return summary;
    } catch (error) {
      throw new Error(`Failed to get calculation summary: ${error.message}`);
    }
  }

  /**
   * Get calculation statistics
   * @param {Object} filters - Optional filters
   * @returns {Promise<Object>} Calculation statistics
   */
  async getCalculationStats(filters = {}) {
    try {
      const matchStage = { ...filters };
      
      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalCalculations: { $sum: 1 },
            finalCalculations: {
              $sum: { $cond: [{ $eq: ['$isFinal', true] }, 1, 0] }
            },
            draftCalculations: {
              $sum: { $cond: [{ $eq: ['$isFinal', false] }, 1, 0] }
            },
            totalAmount: { $sum: '$resultAmount' },
            avgAmount: { $avg: '$resultAmount' },
            maxAmount: { $max: '$resultAmount' },
            minAmount: { $min: '$resultAmount' }
          }
        }
      ]);

      const typeStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$calculationType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$resultAmount' },
            avgAmount: { $avg: '$resultAmount' },
            finalCount: {
              $sum: { $cond: [{ $eq: ['$isFinal', true] }, 1, 0] }
            }
          }
        }
      ]);

      const monthlyStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              year: { $year: '$calculationDate' },
              month: { $month: '$calculationDate' }
            },
            count: { $sum: 1 },
            totalAmount: { $sum: '$resultAmount' }
          }
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 12 }
      ]);

      return {
        summary: stats[0] || {
          totalCalculations: 0,
          finalCalculations: 0,
          draftCalculations: 0,
          totalAmount: 0,
          avgAmount: 0,
          maxAmount: 0,
          minAmount: 0
        },
        typeDistribution: typeStats,
        monthlyTrend: monthlyStats
      };
    } catch (error) {
      throw new Error(`Failed to get calculation statistics: ${error.message}`);
    }
  }

  /**
   * Compare calculations between periods
   * @param {Date} period1Start - Period 1 start date
   * @param {Date} period1End - Period 1 end date
   * @param {Date} period2Start - Period 2 start date
   * @param {Date} period2End - Period 2 end date
   * @returns {Promise<Object>} Comparison result
   */
  async compareCalculationPeriods(period1Start, period1End, period2Start, period2End) {
    try {
      const period1Stats = await this.aggregate([
        {
          $match: {
            calculationDate: { $gte: period1Start, $lte: period1End },
            isFinal: true
          }
        },
        {
          $group: {
            _id: '$calculationType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$resultAmount' },
            avgAmount: { $avg: '$resultAmount' }
          }
        }
      ]);

      const period2Stats = await this.aggregate([
        {
          $match: {
            calculationDate: { $gte: period2Start, $lte: period2End },
            isFinal: true
          }
        },
        {
          $group: {
            _id: '$calculationType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$resultAmount' },
            avgAmount: { $avg: '$resultAmount' }
          }
        }
      ]);

      const comparison = {};
      const allTypes = [...new Set([...period1Stats.map(s => s._id), ...period2Stats.map(s => s._id)])];

      allTypes.forEach(type => {
        const p1 = period1Stats.find(s => s._id === type) || { count: 0, totalAmount: 0, avgAmount: 0 };
        const p2 = period2Stats.find(s => s._id === type) || { count: 0, totalAmount: 0, avgAmount: 0 };

        comparison[type] = {
          period1: p1,
          period2: p2,
          countChange: p1.count - p2.count,
          totalAmountChange: p1.totalAmount - p2.totalAmount,
          avgAmountChange: p1.avgAmount - p2.avgAmount,
          countChangePercent: p2.count > 0 ? ((p1.count - p2.count) / p2.count) * 100 : 0,
          totalAmountChangePercent: p2.totalAmount > 0 ? ((p1.totalAmount - p2.totalAmount) / p2.totalAmount) * 100 : 0
        };
      });

      return comparison;
    } catch (error) {
      throw new Error(`Failed to compare calculation periods: ${error.message}`);
    }
  }

  /**
   * Delete draft calculations older than specified days
   * @param {number} days - Number of days
   * @returns {Promise<Object>} Delete result
   */
  async deleteDraftCalculationsOlderThan(days) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.deleteMany({
        isFinal: false,
        calculationDate: { $lt: cutoffDate }
      });
    } catch (error) {
      throw new Error(`Failed to delete old draft calculations: ${error.message}`);
    }
  }

  /**
   * Recalculate tax amounts for a filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} inputData - Input data for recalculation
   * @returns {Promise<Object>} Recalculation results
   */
  async recalculateTaxAmounts(taxFilingId, inputData) {
    try {
      const results = {};
      
      // This would typically involve complex tax calculation logic
      // For now, we'll create placeholder calculations
      const calculationTypes = ['income', 'deduction', 'liability', 'refund'];
      
      for (const type of calculationTypes) {
        if (inputData[type]) {
          const calculationData = {
            taxFilingId,
            clientId: inputData.clientId,
            calculationType: type,
            inputData: inputData[type],
            calculationSteps: [], // Would contain actual calculation steps
            resultAmount: inputData[type].amount || 0,
            breakdown: inputData[type].breakdown || {}
          };
          
          results[type] = await this.createOrUpdateCalculation(calculationData, false);
        }
      }
      
      return results;
    } catch (error) {
      throw new Error(`Failed to recalculate tax amounts: ${error.message}`);
    }
  }
}

module.exports = TaxCalculationRepository;