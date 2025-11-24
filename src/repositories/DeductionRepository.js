const BaseRepository = require('./BaseRepository');
const Deduction = require('../models/Deduction');

/**
 * Repository for Deduction model
 * Handles CRUD operations and business logic for tax deductions
 */
class DeductionRepository extends BaseRepository {
  constructor() {
    super(Deduction);
  }

  /**
   * Find deductions by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of deductions
   */
  async findByTaxFiling(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, options);
    } catch (error) {
      throw new Error(`Error finding deductions by tax filing: ${error.message}`);
    }
  }

  /**
   * Find deductions by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of deductions
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding deductions by client: ${error.message}`);
    }
  }

  /**
   * Find deductions by type
   * @param {string} deductionType - Type of deduction
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of deductions
   */
  async findByType(deductionType, options = {}) {
    try {
      return await this.find({ deductionType }, options);
    } catch (error) {
      throw new Error(`Error finding deductions by type: ${error.message}`);
    }
  }

  /**
   * Find verified deductions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of verified deductions
   */
  async findVerified(options = {}) {
    try {
      return await this.find({ isVerified: true }, options);
    } catch (error) {
      throw new Error(`Error finding verified deductions: ${error.message}`);
    }
  }

  /**
   * Calculate total deductions for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<number>} Total deduction amount
   */
  async calculateTotalDeductions(taxFilingId) {
    try {
      const result = await this.model.aggregate([
        { $match: { taxFilingId: this.toObjectId(taxFilingId) } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      throw new Error(`Error calculating total deductions: ${error.message}`);
    }
  }

  /**
   * Get deduction statistics by type
   * @param {string} clientId - Client ID (optional)
   * @returns {Promise<Array>} Deduction statistics
   */
  async getDeductionStatsByType(clientId = null) {
    try {
      const matchStage = clientId ? { clientId: this.toObjectId(clientId) } : {};
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$deductionType',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            averageAmount: { $avg: '$amount' },
            verifiedCount: {
              $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] }
            }
          }
        },
        { $sort: { totalAmount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting deduction statistics: ${error.message}`);
    }
  }

  /**
   * Verify a deduction
   * @param {string} id - Deduction ID
   * @returns {Promise<Object>} Updated deduction
   */
  async verifyDeduction(id) {
    try {
      return await this.update(id, { isVerified: true });
    } catch (error) {
      throw new Error(`Error verifying deduction: ${error.message}`);
    }
  }

  /**
   * Bulk verify deductions
   * @param {Array} ids - Array of deduction IDs
   * @returns {Promise<Object>} Update result
   */
  async bulkVerifyDeductions(ids) {
    try {
      const objectIds = ids.map(id => this.toObjectId(id));
      return await this.updateMany(
        { _id: { $in: objectIds } },
        { isVerified: true }
      );
    } catch (error) {
      throw new Error(`Error bulk verifying deductions: ${error.message}`);
    }
  }
}

module.exports = DeductionRepository;