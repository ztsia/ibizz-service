const BaseRepository = require('./BaseRepository');
const Income = require('../models/Income');

/**
 * Income Repository
 * Handles all database operations for Income model
 */
class IncomeRepository extends BaseRepository {
  constructor() {
    super(Income);
  }

  /**
   * Find income by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, {
        sort: { incomeDate: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find income by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Find income by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ clientId }, {
        sort: { incomeDate: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find income by client ID: ${error.message}`);
    }
  }

  /**
   * Find income by income type
   * @param {string} incomeType - Income type (salary, business, investment, rental, other)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByIncomeType(incomeType, options = {}) {
    try {
      return await this.find({ incomeType }, options);
    } catch (error) {
      throw new Error(`Failed to find income by income type: ${error.message}`);
    }
  }

  /**
   * Find income by income source
   * @param {string} incomeSource - Income source
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByIncomeSource(incomeSource, options = {}) {
    try {
      return await this.find({
        incomeSource: { $regex: incomeSource, $options: 'i' }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find income by income source: ${error.message}`);
    }
  }

  /**
   * Find income by amount range
   * @param {number} minAmount - Minimum amount
   * @param {number} maxAmount - Maximum amount
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByAmountRange(minAmount, maxAmount, options = {}) {
    try {
      return await this.find({
        amount: {
          $gte: minAmount,
          $lte: maxAmount
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find income by amount range: ${error.message}`);
    }
  }

  /**
   * Find income by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        incomeDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, {
        sort: { incomeDate: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find income by date range: ${error.message}`);
    }
  }

  /**
   * Find income by currency
   * @param {string} currency - Currency code
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records
   */
  async findByCurrency(currency, options = {}) {
    try {
      return await this.find({ currency }, options);
    } catch (error) {
      throw new Error(`Failed to find income by currency: ${error.message}`);
    }
  }

  /**
   * Find high-value income records
   * @param {number} threshold - Amount threshold
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of high-value income records
   */
  async findHighValueIncome(threshold = 100000, options = {}) {
    try {
      return await this.find({
        amount: { $gte: threshold }
      }, {
        sort: { amount: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find high-value income: ${error.message}`);
    }
  }

  /**
   * Find recent income records
   * @param {number} days - Number of days to look back
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent income records
   */
  async findRecentIncome(days = 30, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.find({
        incomeDate: { $gte: cutoffDate }
      }, {
        sort: { incomeDate: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find recent income: ${error.message}`);
    }
  }

  /**
   * Get total income for tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} incomeType - Optional income type filter
   * @returns {Promise<number>} Total income amount
   */
  async getTotalIncomeForTaxFiling(taxFilingId, incomeType = null) {
    try {
      const matchQuery = { taxFilingId };
      if (incomeType) {
        matchQuery.incomeType = incomeType;
      }
      
      const result = await this.model.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);
      
      return result[0]?.totalAmount || 0;
    } catch (error) {
      throw new Error(`Failed to get total income for tax filing: ${error.message}`);
    }
  }

  /**
   * Get total income for client
   * @param {string} clientId - Client ID
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<number>} Total income amount
   */
  async getTotalIncomeForClient(clientId, startDate = null, endDate = null) {
    try {
      const matchQuery = { clientId };
      
      if (startDate && endDate) {
        matchQuery.incomeDate = {
          $gte: startDate,
          $lte: endDate
        };
      }
      
      const result = await this.model.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);
      
      return result[0]?.totalAmount || 0;
    } catch (error) {
      throw new Error(`Failed to get total income for client: ${error.message}`);
    }
  }

  /**
   * Get income breakdown by type
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Array>} Array of income breakdown by type
   */
  async getIncomeBreakdownByType(taxFilingId) {
    try {
      return await this.model.aggregate([
        { $match: { taxFilingId: mongoose.Types.ObjectId(taxFilingId) } },
        {
          $group: {
            _id: '$incomeType',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
            averageAmount: { $avg: '$amount' },
            maxAmount: { $max: '$amount' },
            minAmount: { $min: '$amount' }
          }
        },
        { $sort: { totalAmount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get income breakdown by type: ${error.message}`);
    }
  }

  /**
   * Get income breakdown by source
   * @param {string} clientId - Client ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of income breakdown by source
   */
  async getIncomeBreakdownBySource(clientId, startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            clientId: mongoose.Types.ObjectId(clientId),
            incomeDate: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: '$incomeSource',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
            incomeType: { $first: '$incomeType' }
          }
        },
        { $sort: { totalAmount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get income breakdown by source: ${error.message}`);
    }
  }

  /**
   * Get monthly income summary
   * @param {string} clientId - Client ID
   * @param {number} year - Year
   * @returns {Promise<Array>} Array of monthly income summary
   */
  async getMonthlyIncomeSummary(clientId, year) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            clientId: mongoose.Types.ObjectId(clientId),
            incomeDate: {
              $gte: new Date(`${year}-01-01`),
              $lt: new Date(`${year + 1}-01-01`)
            }
          }
        },
        {
          $group: {
            _id: {
              month: { $month: '$incomeDate' },
              year: { $year: '$incomeDate' }
            },
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
            incomeTypes: { $addToSet: '$incomeType' }
          }
        },
        { $sort: { '_id.month': 1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get monthly income summary: ${error.message}`);
    }
  }

  /**
   * Get income statistics
   * @param {string} clientId - Client ID (optional)
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Income statistics
   */
  async getIncomeStatistics(clientId = null, startDate, endDate) {
    try {
      const matchQuery = {
        incomeDate: {
          $gte: startDate,
          $lte: endDate
        }
      };
      
      if (clientId) {
        matchQuery.clientId = mongoose.Types.ObjectId(clientId);
      }
      
      const result = await this.model.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalIncome: { $sum: '$amount' },
            averageIncome: { $avg: '$amount' },
            maxIncome: { $max: '$amount' },
            minIncome: { $min: '$amount' },
            incomeCount: { $sum: 1 },
            uniqueIncomeTypes: { $addToSet: '$incomeType' },
            uniqueIncomeSources: { $addToSet: '$incomeSource' },
            uniqueCurrencies: { $addToSet: '$currency' }
          }
        },
        {
          $addFields: {
            uniqueIncomeTypesCount: { $size: '$uniqueIncomeTypes' },
            uniqueIncomeSourcesCount: { $size: '$uniqueIncomeSources' },
            uniqueCurrenciesCount: { $size: '$uniqueCurrencies' }
          }
        }
      ]);
      
      return result[0] || {
        totalIncome: 0,
        averageIncome: 0,
        maxIncome: 0,
        minIncome: 0,
        incomeCount: 0,
        uniqueIncomeTypesCount: 0,
        uniqueIncomeSourcesCount: 0,
        uniqueCurrenciesCount: 0,
        uniqueIncomeTypes: [],
        uniqueIncomeSources: [],
        uniqueCurrencies: []
      };
    } catch (error) {
      throw new Error(`Failed to get income statistics: ${error.message}`);
    }
  }

  /**
   * Find income requiring verification
   * @param {number} threshold - Amount threshold for verification
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of income records requiring verification
   */
  async findIncomeRequiringVerification(threshold = 50000, options = {}) {
    try {
      return await this.find({
        $or: [
          { amount: { $gte: threshold } },
          { 'additionalData.requiresVerification': true },
          { incomeType: 'other' }
        ]
      }, {
        sort: { amount: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find income requiring verification: ${error.message}`);
    }
  }

  /**
   * Get top income sources
   * @param {string} clientId - Client ID
   * @param {number} limit - Number of top sources to return
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Array>} Array of top income sources
   */
  async getTopIncomeSources(clientId, limit = 10, startDate = null, endDate = null) {
    try {
      const matchQuery = { clientId: mongoose.Types.ObjectId(clientId) };
      
      if (startDate && endDate) {
        matchQuery.incomeDate = {
          $gte: startDate,
          $lte: endDate
        };
      }
      
      return await this.model.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: '$incomeSource',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
            averageAmount: { $avg: '$amount' },
            incomeType: { $first: '$incomeType' }
          }
        },
        { $sort: { totalAmount: -1 } },
        { $limit: limit }
      ]);
    } catch (error) {
      throw new Error(`Failed to get top income sources: ${error.message}`);
    }
  }

  /**
   * Compare income year over year
   * @param {string} clientId - Client ID
   * @param {number} currentYear - Current year
   * @param {number} previousYear - Previous year
   * @returns {Promise<Object>} Year over year comparison
   */
  async compareIncomeYearOverYear(clientId, currentYear, previousYear) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            clientId: mongoose.Types.ObjectId(clientId),
            incomeDate: {
              $gte: new Date(`${previousYear}-01-01`),
              $lt: new Date(`${currentYear + 1}-01-01`)
            }
          }
        },
        {
          $group: {
            _id: { $year: '$incomeDate' },
            totalIncome: { $sum: '$amount' },
            count: { $sum: 1 },
            averageIncome: { $avg: '$amount' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      
      const currentYearData = result.find(r => r._id === currentYear) || { totalIncome: 0, count: 0, averageIncome: 0 };
      const previousYearData = result.find(r => r._id === previousYear) || { totalIncome: 0, count: 0, averageIncome: 0 };
      
      const totalIncomeChange = currentYearData.totalIncome - previousYearData.totalIncome;
      const totalIncomeChangePercent = previousYearData.totalIncome > 0 ? 
        (totalIncomeChange / previousYearData.totalIncome) * 100 : 0;
      
      return {
        currentYear: {
          year: currentYear,
          totalIncome: currentYearData.totalIncome,
          count: currentYearData.count,
          averageIncome: currentYearData.averageIncome
        },
        previousYear: {
          year: previousYear,
          totalIncome: previousYearData.totalIncome,
          count: previousYearData.count,
          averageIncome: previousYearData.averageIncome
        },
        comparison: {
          totalIncomeChange,
          totalIncomeChangePercent,
          countChange: currentYearData.count - previousYearData.count,
          averageIncomeChange: currentYearData.averageIncome - previousYearData.averageIncome
        }
      };
    } catch (error) {
      throw new Error(`Failed to compare income year over year: ${error.message}`);
    }
  }
}

module.exports = IncomeRepository;