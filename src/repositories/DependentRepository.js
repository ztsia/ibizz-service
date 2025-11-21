const BaseRepository = require('./BaseRepository');
const Dependent = require('../models/Dependent');

/**
 * Repository for Dependent model
 * Handles CRUD operations and business logic for client dependents
 */
class DependentRepository extends BaseRepository {
  constructor() {
    super(Dependent);
  }

  /**
   * Find dependents by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of dependents
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding dependents by client: ${error.message}`);
    }
  }

  /**
   * Find dependents by relationship
   * @param {string} relationship - Relationship type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of dependents
   */
  async findByRelationship(relationship, options = {}) {
    try {
      return await this.find({ relationship }, options);
    } catch (error) {
      throw new Error(`Error finding dependents by relationship: ${error.message}`);
    }
  }

  /**
   * Find active dependents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active dependents
   */
  async findActive(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Error finding active dependents: ${error.message}`);
    }
  }

  /**
   * Find student dependents
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of student dependents
   */
  async findStudents(options = {}) {
    try {
      return await this.find({ isStudent: true }, options);
    } catch (error) {
      throw new Error(`Error finding student dependents: ${error.message}`);
    }
  }

  /**
   * Find dependents who lived with taxpayer
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of dependents
   */
  async findLivedWithTaxpayer(options = {}) {
    try {
      return await this.find({ livedWithTaxpayer: true }, options);
    } catch (error) {
      throw new Error(`Error finding dependents who lived with taxpayer: ${error.message}`);
    }
  }

  /**
   * Calculate total support amount for a client
   * @param {string} clientId - Client ID
   * @returns {Promise<number>} Total support amount
   */
  async calculateTotalSupport(clientId) {
    try {
      const result = await this.model.aggregate([
        { $match: { clientId: this.toObjectId(clientId), isActive: true } },
        { $group: { _id: null, total: { $sum: '$supportAmount' } } }
      ]);
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      throw new Error(`Error calculating total support: ${error.message}`);
    }
  }

  /**
   * Get dependent statistics by relationship
   * @param {string} clientId - Client ID (optional)
   * @returns {Promise<Array>} Dependent statistics
   */
  async getDependentStatsByRelationship(clientId = null) {
    try {
      const matchStage = clientId ? { clientId: this.toObjectId(clientId) } : {};
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$relationship',
            count: { $sum: 1 },
            totalSupport: { $sum: '$supportAmount' },
            averageSupport: { $avg: '$supportAmount' },
            studentCount: {
              $sum: { $cond: [{ $eq: ['$isStudent', true] }, 1, 0] }
            },
            livedWithTaxpayerCount: {
              $sum: { $cond: [{ $eq: ['$livedWithTaxpayer', true] }, 1, 0] }
            }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting dependent statistics: ${error.message}`);
    }
  }

  /**
   * Find dependents by age range
   * @param {number} minAge - Minimum age
   * @param {number} maxAge - Maximum age
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of dependents
   */
  async findByAgeRange(minAge, maxAge, options = {}) {
    try {
      const currentDate = new Date();
      const maxBirthDate = new Date(currentDate.getFullYear() - minAge, currentDate.getMonth(), currentDate.getDate());
      const minBirthDate = new Date(currentDate.getFullYear() - maxAge - 1, currentDate.getMonth(), currentDate.getDate());
      
      return await this.find({
        dateOfBirth: {
          $gte: minBirthDate,
          $lte: maxBirthDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding dependents by age range: ${error.message}`);
    }
  }

  /**
   * Find minor dependents (under 18)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of minor dependents
   */
  async findMinors(options = {}) {
    try {
      return await this.findByAgeRange(0, 17, options);
    } catch (error) {
      throw new Error(`Error finding minor dependents: ${error.message}`);
    }
  }

  /**
   * Update dependent status
   * @param {string} id - Dependent ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Updated dependent
   */
  async updateStatus(id, isActive) {
    try {
      return await this.update(id, { isActive });
    } catch (error) {
      throw new Error(`Error updating dependent status: ${error.message}`);
    }
  }

  /**
   * Update support amount
   * @param {string} id - Dependent ID
   * @param {number} supportAmount - New support amount
   * @returns {Promise<Object>} Updated dependent
   */
  async updateSupportAmount(id, supportAmount) {
    try {
      return await this.update(id, { supportAmount });
    } catch (error) {
      throw new Error(`Error updating support amount: ${error.message}`);
    }
  }

  /**
   * Get eligible dependents for tax deduction
   * @param {string} clientId - Client ID
   * @returns {Promise<Array>} Array of eligible dependents
   */
  async findEligibleForDeduction(clientId) {
    try {
      return await this.find({
        clientId: this.toObjectId(clientId),
        isActive: true,
        $or: [
          { livedWithTaxpayer: true },
          { supportAmount: { $gt: 0 } }
        ]
      });
    } catch (error) {
      throw new Error(`Error finding eligible dependents: ${error.message}`);
    }
  }
}

module.exports = DependentRepository;