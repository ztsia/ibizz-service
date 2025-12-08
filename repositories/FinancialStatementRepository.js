const BaseRepository = require('./BaseRepository');
const FinancialStatement = require('../models/FinancialStatement');

/**
 * Repository for FinancialStatement model
 * Handles CRUD operations and business logic for financial statements
 */
class FinancialStatementRepository extends BaseRepository {
  constructor() {
    super(FinancialStatement);
  }

  /**
   * Find financial statements by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding financial statements by client: ${error.message}`);
    }
  }

  /**
   * Find financial statements by document ID
   * @param {string} documentId - Document ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements
   */
  async findByDocument(documentId, options = {}) {
    try {
      return await this.find({ documentId }, options);
    } catch (error) {
      throw new Error(`Error finding financial statements by document: ${error.message}`);
    }
  }

  /**
   * Find financial statements by financial year
   * @param {number} financialYear - Financial year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements
   */
  async findByFinancialYear(financialYear, options = {}) {
    try {
      return await this.find({ financialYear }, options);
    } catch (error) {
      throw new Error(`Error finding financial statements by financial year: ${error.message}`);
    }
  }

  /**
   * Find financial statements by statement type
   * @param {string} statementType - Statement type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements
   */
  async findByStatementType(statementType, options = {}) {
    try {
      return await this.find({ statementType }, options);
    } catch (error) {
      throw new Error(`Error finding financial statements by type: ${error.message}`);
    }
  }

  /**
   * Find imported financial statements
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of imported financial statements
   */
  async findImported(options = {}) {
    try {
      return await this.find({ isImported: true }, options);
    } catch (error) {
      throw new Error(`Error finding imported financial statements: ${error.message}`);
    }
  }

  /**
   * Find financial statements by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        statementDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding financial statements by date range: ${error.message}`);
    }
  }

  /**
   * Get latest financial statement for a client
   * @param {string} clientId - Client ID
   * @param {string} statementType - Statement type (optional)
   * @returns {Promise<Object|null>} Latest financial statement
   */
  async findLatestByClient(clientId, statementType = null) {
    try {
      const query = { clientId: this.toObjectId(clientId) };
      if (statementType) {
        query.statementType = statementType;
      }
      
      return await this.model.findOne(query)
        .sort({ financialYear: -1, statementDate: -1 })
        .populate('clientId', 'name contactEmail')
        .populate('documentId', 'documentName fileName');
    } catch (error) {
      throw new Error(`Error finding latest financial statement: ${error.message}`);
    }
  }

  /**
   * Calculate financial metrics for a client
   * @param {string} clientId - Client ID
   * @param {number} financialYear - Financial year (optional)
   * @returns {Promise<Object>} Financial metrics
   */
  async calculateFinancialMetrics(clientId, financialYear = null) {
    try {
      const matchStage = { clientId: this.toObjectId(clientId) };
      if (financialYear) {
        matchStage.financialYear = financialYear;
      }
      
      const result = await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$totalRevenue' },
            totalExpenses: { $sum: '$totalExpenses' },
            totalNetProfit: { $sum: '$netProfit' },
            avgRevenue: { $avg: '$totalRevenue' },
            avgExpenses: { $avg: '$totalExpenses' },
            avgNetProfit: { $avg: '$netProfit' },
            statementCount: { $sum: 1 }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalRevenue: 0,
        totalExpenses: 0,
        totalNetProfit: 0,
        avgRevenue: 0,
        avgExpenses: 0,
        avgNetProfit: 0,
        statementCount: 0
      };
    } catch (error) {
      throw new Error(`Error calculating financial metrics: ${error.message}`);
    }
  }

  /**
   * Get financial trends by year
   * @param {string} clientId - Client ID
   * @param {number} startYear - Start year
   * @param {number} endYear - End year
   * @returns {Promise<Array>} Financial trends
   */
  async getFinancialTrends(clientId, startYear, endYear) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            clientId: this.toObjectId(clientId),
            financialYear: {
              $gte: startYear,
              $lte: endYear
            }
          }
        },
        {
          $group: {
            _id: '$financialYear',
            totalRevenue: { $sum: '$totalRevenue' },
            totalExpenses: { $sum: '$totalExpenses' },
            netProfit: { $sum: '$netProfit' },
            statementCount: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting financial trends: ${error.message}`);
    }
  }

  /**
   * Get statement type distribution
   * @param {string} clientId - Client ID (optional)
   * @returns {Promise<Array>} Statement type distribution
   */
  async getStatementTypeDistribution(clientId = null) {
    try {
      const matchStage = clientId ? { clientId: this.toObjectId(clientId) } : {};
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$statementType',
            count: { $sum: 1 },
            totalRevenue: { $sum: '$totalRevenue' },
            totalExpenses: { $sum: '$totalExpenses' },
            totalNetProfit: { $sum: '$netProfit' }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting statement type distribution: ${error.message}`);
    }
  }

  /**
   * Mark financial statement as imported
   * @param {string} id - Financial statement ID
   * @param {Date} importedDate - Import date
   * @returns {Promise<Object>} Updated financial statement
   */
  async markAsImported(id, importedDate = new Date()) {
    try {
      return await this.update(id, {
        isImported: true,
        importedDate
      });
    } catch (error) {
      throw new Error(`Error marking financial statement as imported: ${error.message}`);
    }
  }

  /**
   * Update statement data
   * @param {string} id - Financial statement ID
   * @param {Object} statementData - Statement data
   * @returns {Promise<Object>} Updated financial statement
   */
  async updateStatementData(id, statementData) {
    try {
      return await this.update(id, { statementData });
    } catch (error) {
      throw new Error(`Error updating statement data: ${error.message}`);
    }
  }

  /**
   * Find statements with profit above threshold
   * @param {number} threshold - Profit threshold
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements
   */
  async findProfitableStatements(threshold, options = {}) {
    try {
      return await this.find({
        netProfit: { $gte: threshold }
      }, options);
    } catch (error) {
      throw new Error(`Error finding profitable statements: ${error.message}`);
    }
  }

  /**
   * Find statements with losses
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of financial statements with losses
   */
  async findLossStatements(options = {}) {
    try {
      return await this.find({
        netProfit: { $lt: 0 }
      }, options);
    } catch (error) {
      throw new Error(`Error finding loss statements: ${error.message}`);
    }
  }

  /**
   * Get recently imported statements
   * @param {number} days - Number of days to look back
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recently imported statements
   */
  async findRecentlyImported(days = 30, options = {}) {
    try {
      const cutoffDate = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
      
      return await this.find({
        isImported: true,
        importedDate: { $gte: cutoffDate }
      }, {
        ...options,
        sort: { importedDate: -1 }
      });
    } catch (error) {
      throw new Error(`Error finding recently imported statements: ${error.message}`);
    }
  }
}

module.exports = FinancialStatementRepository;