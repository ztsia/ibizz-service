const BaseRepository = require('./BaseRepository');
const Partnership = require('../models/Partnership');

/**
 * Repository for Partnership model
 * Handles CRUD operations and business logic for Partnership entities
 */
class PartnershipRepository extends BaseRepository {
  constructor() {
    super(Partnership);
  }

  /**
   * Find partnerships by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of partnerships
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding partnerships by client: ${error.message}`);
    }
  }

  /**
   * Find partnership by registration number
   * @param {string} registrationNumber - Partnership registration number
   * @returns {Promise<Object|null>} Partnership or null
   */
  async findByRegistrationNumber(registrationNumber) {
    try {
      return await this.findOne({ registrationNumber });
    } catch (error) {
      throw new Error(`Error finding partnership by registration number: ${error.message}`);
    }
  }

  /**
   * Find partnership by tax ID
   * @param {string} taxId - Tax ID
   * @returns {Promise<Object|null>} Partnership or null
   */
  async findByTaxId(taxId) {
    try {
      return await this.findOne({ taxId });
    } catch (error) {
      throw new Error(`Error finding partnership by tax ID: ${error.message}`);
    }
  }

  /**
   * Find active partnerships
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active partnerships
   */
  async findActive(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Error finding active partnerships: ${error.message}`);
    }
  }

  /**
   * Find partnerships by establishment year
   * @param {number} year - Establishment year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of partnerships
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
      throw new Error(`Error finding partnerships by establishment year: ${error.message}`);
    }
  }

  /**
   * Search partnerships by name
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of partnerships
   */
  async searchByName(searchTerm, options = {}) {
    try {
      return await this.find({
        partnershipName: {
          $regex: searchTerm,
          $options: 'i'
        }
      }, options);
    } catch (error) {
      throw new Error(`Error searching partnerships by name: ${error.message}`);
    }
  }

  /**
   * Update partnership status
   * @param {string} id - Partnership ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Updated partnership
   */
  async updateStatus(id, isActive) {
    try {
      return await this.update(id, { isActive });
    } catch (error) {
      throw new Error(`Error updating partnership status: ${error.message}`);
    }
  }

  /**
   * Update partner details
   * @param {string} id - Partnership ID
   * @param {Object} partnerDetails - Partner details object
   * @returns {Promise<Object>} Updated partnership
   */
  async updatePartnerDetails(id, partnerDetails) {
    try {
      return await this.update(id, { partnerDetails });
    } catch (error) {
      throw new Error(`Error updating partner details: ${error.message}`);
    }
  }

  /**
   * Get partnership statistics
   * @returns {Promise<Object>} Partnership statistics
   */
  async getPartnershipStatistics() {
    try {
      const result = await this.model.aggregate([
        {
          $group: {
            _id: null,
            totalPartnerships: { $sum: 1 },
            activePartnerships: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            inactivePartnerships: {
              $sum: { $cond: [{ $eq: ['$isActive', false] }, 1, 0] }
            },
            avgEstablishmentYear: {
              $avg: { $year: '$establishmentDate' }
            }
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalPartnerships: 0,
        activePartnerships: 0,
        inactivePartnerships: 0,
        avgEstablishmentYear: null
      };
    } catch (error) {
      throw new Error(`Error getting partnership statistics: ${error.message}`);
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
      
      const existingPartnership = await this.findOne(query);
      return !existingPartnership;
    } catch (error) {
      throw new Error(`Error validating registration number uniqueness: ${error.message}`);
    }
  }

  /**
   * Get partnership establishment trends by year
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
            partnershipNames: { $push: '$partnershipName' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting establishment trends: ${error.message}`);
    }
  }

  /**
   * Find partnerships with specific partner count
   * @param {number} minPartners - Minimum number of partners
   * @param {number} maxPartners - Maximum number of partners
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of partnerships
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
      throw new Error(`Error finding partnerships by partner count: ${error.message}`);
    }
  }

  /**
   * Get recently established partnerships
   * @param {number} days - Number of days to look back
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recently established partnerships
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
      throw new Error(`Error finding recently established partnerships: ${error.message}`);
    }
  }

  /**
   * Find partnerships by partner name
   * @param {string} partnerName - Partner name to search for
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of partnerships
   */
  async findByPartnerName(partnerName, options = {}) {
    try {
      return await this.find({
        'partnerDetails.partners.name': {
          $regex: partnerName,
          $options: 'i'
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding partnerships by partner name: ${error.message}`);
    }
  }

  /**
   * Get partner distribution statistics
   * @returns {Promise<Array>} Partner distribution data
   */
  async getPartnerDistribution() {
    try {
      return await this.model.aggregate([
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
          $group: {
            _id: '$partnerCount',
            count: { $sum: 1 },
            partnerships: { $push: '$partnershipName' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting partner distribution: ${error.message}`);
    }
  }
}

module.exports = PartnershipRepository;