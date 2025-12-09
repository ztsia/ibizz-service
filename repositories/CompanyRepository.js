const BaseRepository = require('./BaseRepository');
const Company = require('../models/Company');

/**
 * Repository for Company model
 * Handles CRUD operations and business logic for company entities
 */
class CompanyRepository extends BaseRepository {
  constructor() {
    super(Company);
  }

  /**
   * Find companies by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of companies
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding companies by client: ${error.message}`);
    }
  }

  /**
   * Find company by registration number
   * @param {string} registrationNumber - Company registration number
   * @returns {Promise<Object|null>} Company or null
   */
  async findByRegistrationNumber(registrationNumber) {
    try {
      return await this.findOne({ registrationNumber });
    } catch (error) {
      throw new Error(`Error finding company by registration number: ${error.message}`);
    }
  }

  /**
   * Find company by tax ID
   * @param {string} taxId - Tax ID
   * @returns {Promise<Object|null>} Company or null
   */
  async findByTaxId(taxId) {
    try {
      return await this.findOne({ taxId });
    } catch (error) {
      throw new Error(`Error finding company by tax ID: ${error.message}`);
    }
  }

  /**
   * Find companies by entity type
   * @param {string} entityType - Entity type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of companies
   */
  async findByEntityType(entityType, options = {}) {
    try {
      return await this.find({ entityType }, options);
    } catch (error) {
      throw new Error(`Error finding companies by entity type: ${error.message}`);
    }
  }

  /**
   * Find active companies
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active companies
   */
  async findActive(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Error finding active companies: ${error.message}`);
    }
  }

  /**
   * Find companies by incorporation year
   * @param {number} year - Incorporation year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of companies
   */
  async findByIncorporationYear(year, options = {}) {
    try {
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31, 23, 59, 59);
      
      return await this.find({
        incorporationDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding companies by incorporation year: ${error.message}`);
    }
  }

  /**
   * Find companies by fiscal year end
   * @param {string} fiscalYearEnd - Fiscal year end (MM-DD format)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of companies
   */
  async findByFiscalYearEnd(fiscalYearEnd, options = {}) {
    try {
      return await this.find({ fiscalYearEnd }, options);
    } catch (error) {
      throw new Error(`Error finding companies by fiscal year end: ${error.message}`);
    }
  }

  /**
   * Get company statistics by entity type
   * @returns {Promise<Array>} Company statistics
   */
  async getCompanyStatsByEntityType() {
    try {
      return await this.model.aggregate([
        {
          $group: {
            _id: '$entityType',
            count: { $sum: 1 },
            activeCount: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            companies: { $push: '$companyName' }
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting company statistics: ${error.message}`);
    }
  }

  /**
   * Search companies by name
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of companies
   */
  async searchByName(searchTerm, options = {}) {
    try {
      return await this.find({
        companyName: {
          $regex: searchTerm,
          $options: 'i'
        }
      }, options);
    } catch (error) {
      throw new Error(`Error searching companies by name: ${error.message}`);
    }
  }

  /**
   * Update company status
   * @param {string} id - Company ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Updated company
   */
  async updateStatus(id, isActive) {
    try {
      return await this.update(id, { isActive });
    } catch (error) {
      throw new Error(`Error updating company status: ${error.message}`);
    }
  }

  /**
   * Update company details
   * @param {string} id - Company ID
   * @param {Object} companyDetails - Company details object
   * @returns {Promise<Object>} Updated company
   */
  async updateCompanyDetails(id, companyDetails) {
    try {
      return await this.update(id, { companyDetails });
    } catch (error) {
      throw new Error(`Error updating company details: ${error.message}`);
    }
  }

  /**
   * Get companies with upcoming fiscal year end
   * @param {number} daysAhead - Number of days to look ahead
   * @returns {Promise<Array>} Array of companies
   */
  async findUpcomingFiscalYearEnd(daysAhead = 30) {
    try {
      const today = new Date();
      const futureDate = new Date(today.getTime() + (daysAhead * 24 * 60 * 60 * 1000));
      
      // Convert fiscal year end to comparable format
      const todayMMDD = String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
      const futureDateMMDD = String(futureDate.getMonth() + 1).padStart(2, '0') + '-' + String(futureDate.getDate()).padStart(2, '0');
      
      return await this.find({
        fiscalYearEnd: {
          $gte: todayMMDD,
          $lte: futureDateMMDD
        },
        isActive: true
      });
    } catch (error) {
      throw new Error(`Error finding companies with upcoming fiscal year end: ${error.message}`);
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
      
      const existingCompany = await this.findOne(query);
      return !existingCompany;
    } catch (error) {
      throw new Error(`Error validating registration number uniqueness: ${error.message}`);
    }
  }

  /**
   * Get company incorporation trends by year
   * @param {number} startYear - Start year
   * @param {number} endYear - End year
   * @returns {Promise<Array>} Incorporation trends
   */
  async getIncorporationTrends(startYear, endYear) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            incorporationDate: {
              $gte: new Date(startYear, 0, 1),
              $lte: new Date(endYear, 11, 31)
            }
          }
        },
        {
          $group: {
            _id: { $year: '$incorporationDate' },
            count: { $sum: 1 },
            entityTypes: { $push: '$entityType' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting incorporation trends: ${error.message}`);
    }
  }
}

module.exports = CompanyRepository;