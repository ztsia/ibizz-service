const BaseRepository = require('./BaseRepository');
const Llp = require('../models/Llp');

/**
 * Repository for LLP model
 * Handles CRUD operations and business logic for Limited Liability Partnership entities
 */
class LlpRepository extends BaseRepository {
  constructor() {
    super(Llp);
  }

  /**
   * Find LLPs by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LLPs
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding LLPs by client: ${error.message}`);
    }
  }

  /**
   * Find LLP by registration number
   * @param {string} registrationNumber - LLP registration number
   * @returns {Promise<Object|null>} LLP or null
   */
  async findByRegistrationNumber(registrationNumber) {
    try {
      return await this.findOne({ registrationNumber });
    } catch (error) {
      throw new Error(`Error finding LLP by registration number: ${error.message}`);
    }
  }

  /**
   * Find LLP by tax ID
   * @param {string} taxId - Tax ID
   * @returns {Promise<Object|null>} LLP or null
   */
  async findByTaxId(taxId) {
    try {
      return await this.findOne({ taxId });
    } catch (error) {
      throw new Error(`Error finding LLP by tax ID: ${error.message}`);
    }
  }

  /**
   * Find active LLPs
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active LLPs
   */
  async findActive(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Error finding active LLPs: ${error.message}`);
    }
  }

  /**
   * Find LLPs by establishment year
   * @param {number} year - Establishment year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LLPs
   */
  async findByEstablishmentYear(year, options = {}) {
    try {
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31, 23, 59, 59);
      
      return await this.find({
        establishmentDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding LLPs by establishment year: ${error.message}`);
    }
  }

  /**
   * Search LLPs by name
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LLPs
   */
  async searchByName(searchTerm, options = {}) {
    try {
      return await this.find({
        llpName: {
          $regex: searchTerm,
          $options: 'i'
        }
      }, options);
    } catch (error) {
      throw new Error(`Error searching LLPs by name: ${error.message}`);
    }
  }

  /**
   * Update LLP status
   * @param {string} id - LLP ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Updated LLP
   */
  async updateStatus(id, isActive) {
    try {
      return await this.update(id, { isActive });
    } catch (error) {
      throw new Error(`Error updating LLP status: ${error.message}`);
    }
  }

  /**
   * Update partner details
   * @param {string} id - LLP ID
   * @param {Object} partnerDetails - Partner details object
   * @returns {Promise<Object>} Updated LLP
   */
  async updatePartnerDetails(id, partnerDetails) {
    try {
      return await this.update(id, { partnerDetails });
    } catch (error) {
      throw new Error(`Error updating partner details: ${error.message}`);
    }
  }

  /**
   * Get LLP statistics
   * @returns {Promise<Object>} LLP statistics
   */
  async getLlpStatistics() {
    try {
      const result = await this.model.aggregate([
        {
          $group: {
            _id: null,
            totalLlps: { $sum: 1 },
            activeLlps: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            inactiveLlps: {
              $sum: { $cond: [{ $eq: ['$isActive', false] }, 1, 0] }
            },
            avgEstablishmentYear: {
              $avg: { $year: '$establishmentDate' }
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalLlps: 0,
        activeLlps: 0,
        inactiveLlps: 0,
        avgEstablishmentYear: null
      };
    } catch (error) {
      throw new Error(`Error getting LLP statistics: ${error.message}`);
    }
  }

  /**
   * Validate registration number uniqueness
   * @param {string} registrationNumber - Registration number
   * @param {string} excludeId - ID to exclude from check (for updates)
   * @returns {Promise<boolean>} True if unique, false otherwise
   */
  async isRegistrationNumberUnique(registrationNumber, excludeId = null) {
    try {
      const query = { registrationNumber };
      if (excludeId) {
        query._id = { $ne: this.toObjectId(excludeId) };
      }
      
      const existingLlp = await this.findOne(query);
      return !existingLlp;
    } catch (error) {
      throw new Error(`Error validating registration number uniqueness: ${error.message}`);
    }
  }

  /**
   * Get LLP establishment trends by year
   * @param {number} startYear - Start year
   * @param {number} endYear - End year
   * @returns {Promise<Array>} Establishment trends
   */
  async getEstablishmentTrends(startYear, endYear) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            establishmentDate: {
              $gte: new Date(startYear, 0, 1),
              $lte: new Date(endYear, 11, 31)
            }
          }
        },
        {
          $group: {
            _id: { $year: '$establishmentDate' },
            count: { $sum: 1 },
            llpNames: { $push: '$llpName' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting establishment trends: ${error.message}`);
    }
  }

  /**
   * Find LLPs with specific partner count
   * @param {number} minPartners - Minimum number of partners
   * @param {number} maxPartners - Maximum number of partners
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LLPs
   */
  async findByPartnerCount(minPartners, maxPartners = null, options = {}) {
    try {
      const pipeline = [
        {
          $addFields: {
            partnerCount: {
              $cond: {
                if: { $isArray: '$partnerDetails.partners' },
                then: { $size: '$partnerDetails.partners' },
                else: 0
              }
            }
          }
        },
        {
          $match: {
            partnerCount: {
              $gte: minPartners,
              ...(maxPartners && { $lte: maxPartners })
            }
          }
        }
      ];
      
      if (options.limit) {
        pipeline.push({ $limit: options.limit });
      }
      
      if (options.skip) {
        pipeline.push({ $skip: options.skip });
      }
      
      return await this.model.aggregate(pipeline);
    } catch (error) {
      throw new Error(`Error finding LLPs by partner count: ${error.message}`);
    }
  }

  /**
   * Get recently established LLPs
   * @param {number} days - Number of days to look back
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recently established LLPs
   */
  async findRecentlyEstablished(days = 30, options = {}) {
    try {
      const cutoffDate = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
      
      return await this.find({
        establishmentDate: { $gte: cutoffDate }
      }, {
        ...options,
        sort: { establishmentDate: -1 }
      });
    } catch (error) {
      throw new Error(`Error finding recently established LLPs: ${error.message}`);
    }
  }
}

module.exports = LlpRepository;