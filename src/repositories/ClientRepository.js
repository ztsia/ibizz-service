const BaseRepository = require('./BaseRepository');
const Client = require('../models/Client');

/**
 * Client Repository
 * Handles all database operations for Client model
 */
class ClientRepository extends BaseRepository {
  constructor() {
    super(Client);
  }

  /**
   * Find client by email
   * @param {string} email - Client email
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Client document or null
   */
  async findByEmail(email, options = {}) {
    try {
      return await this.findOne({ contactEmail: email.toLowerCase() }, options);
    } catch (error) {
      throw new Error(`Failed to find client by email: ${error.message}`);
    }
  }

  /**
   * Find clients by assigned preparer
   * @param {string} preparerId - Tax preparer user ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of clients
   */
  async findByAssignedPreparer(preparerId, options = {}) {
    try {
      return await this.find({ assignedPreparer: preparerId }, options);
    } catch (error) {
      throw new Error(`Failed to find clients by assigned preparer: ${error.message}`);
    }
  }

  /**
   * Find active clients
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active clients
   */
  async findActiveClients(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Failed to find active clients: ${error.message}`);
    }
  }

  /**
   * Find clients by ownership type
   * @param {string} ownership - Ownership type (General, Finance, Healthcare)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of clients
   */
  async findByOwnership(ownership, options = {}) {
    try {
      return await this.find({ ownership }, options);
    } catch (error) {
      throw new Error(`Failed to find clients by ownership: ${error.message}`);
    }
  }

  /**
   * Find clients by company registration number
   * @param {string} registrationNumber - Company registration number
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Client document or null
   */
  async findByRegistrationNumber(registrationNumber, options = {}) {
    try {
      return await this.findOne({ companyRegistrationNumber: registrationNumber }, options);
    } catch (error) {
      throw new Error(`Failed to find client by registration number: ${error.message}`);
    }
  }

  /**
   * Find clients by city
   * @param {string} city - City name
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of clients
   */
  async findByCity(city, options = {}) {
    try {
      return await this.find({ 'address.city': city }, options);
    } catch (error) {
      throw new Error(`Failed to find clients by city: ${error.message}`);
    }
  }

  /**
   * Find clients by province/state
   * @param {string} province - Province/state name
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of clients
   */
  async findByProvince(province, options = {}) {
    try {
      return await this.find({ 'address.province': province }, options);
    } catch (error) {
      throw new Error(`Failed to find clients by province: ${error.message}`);
    }
  }

  /**
   * Find clients by country
   * @param {string} country - Country name
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of clients
   */
  async findByCountry(country, options = {}) {
    try {
      return await this.find({ 'address.country': country }, options);
    } catch (error) {
      throw new Error(`Failed to find clients by country: ${error.message}`);
    }
  }

  /**
   * Find clients without assigned preparer
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of unassigned clients
   */
  async findUnassignedClients(options = {}) {
    try {
      return await this.find({
        $or: [
          { assignedPreparer: { $exists: false } },
          { assignedPreparer: null }
        ],
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find unassigned clients: ${error.message}`);
    }
  }

  /**
   * Search clients by name, email, or company registration
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching clients
   */
  async searchClients(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { name: regex },
          { contactEmail: regex },
          { companyRegistrationNumber: regex },
          { contactPerson: regex },
          { contactPhone: regex }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to search clients: ${error.message}`);
    }
  }

  /**
   * Assign preparer to client
   * @param {string} clientId - Client ID
   * @param {string} preparerId - Tax preparer user ID
   * @returns {Promise<Object>} Updated client
   */
  async assignPreparer(clientId, preparerId) {
    try {
      return await this.update(clientId, { assignedPreparer: preparerId });
    } catch (error) {
      throw new Error(`Failed to assign preparer: ${error.message}`);
    }
  }

  /**
   * Remove preparer from client
   * @param {string} clientId - Client ID
   * @returns {Promise<Object>} Updated client
   */
  async removePreparer(clientId) {
    try {
      return await this.update(clientId, { $unset: { assignedPreparer: 1 } });
    } catch (error) {
      throw new Error(`Failed to remove preparer: ${error.message}`);
    }
  }

  /**
   * Deactivate client
   * @param {string} clientId - Client ID
   * @returns {Promise<Object>} Updated client
   */
  async deactivateClient(clientId) {
    try {
      return await this.update(clientId, { isActive: false });
    } catch (error) {
      throw new Error(`Failed to deactivate client: ${error.message}`);
    }
  }

  /**
   * Activate client
   * @param {string} clientId - Client ID
   * @returns {Promise<Object>} Updated client
   */
  async activateClient(clientId) {
    try {
      return await this.update(clientId, { isActive: true });
    } catch (error) {
      throw new Error(`Failed to activate client: ${error.message}`);
    }
  }

  /**
   * Get client statistics
   * @returns {Promise<Object>} Client statistics
   */
  async getClientStats() {
    try {
      const stats = await this.aggregate([
        {
          $group: {
            _id: null,
            totalClients: { $sum: 1 },
            activeClients: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            assignedClients: {
              $sum: {
                $cond: [
                  { $ne: ['$assignedPreparer', null] },
                  1,
                  0
                ]
              }
            },
            unassignedClients: {
              $sum: {
                $cond: [
                  { $eq: ['$assignedPreparer', null] },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]);

      const ownershipStats = await this.aggregate([
        {
          $group: {
            _id: '$ownership',
            count: { $sum: 1 }
          }
        }
      ]);

      const locationStats = await this.aggregate([
        {
          $group: {
            _id: '$address.country',
            count: { $sum: 1 }
          }
        }
      ]);

      return {
        ...stats[0] || {
          totalClients: 0,
          activeClients: 0,
          assignedClients: 0,
          unassignedClients: 0
        },
        ownershipDistribution: ownershipStats,
        locationDistribution: locationStats
      };
    } catch (error) {
      throw new Error(`Failed to get client statistics: ${error.message}`);
    }
  }

  /**
   * Get clients by preparer with statistics
   * @param {string} preparerId - Tax preparer user ID
   * @returns {Promise<Object>} Preparer's clients with stats
   */
  async getPreparerClientsWithStats(preparerId) {
    try {
      const clients = await this.findByAssignedPreparer(preparerId);
      const stats = await this.aggregate([
        { $match: { assignedPreparer: preparerId } },
        {
          $group: {
            _id: null,
            totalClients: { $sum: 1 },
            activeClients: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        }
      ]);

      return {
        clients,
        statistics: stats[0] || { totalClients: 0, activeClients: 0 }
      };
    } catch (error) {
      throw new Error(`Failed to get preparer clients with stats: ${error.message}`);
    }
  }

  /**
   * Find clients created within date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of clients
   */
  async findByCreatedDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find clients by created date range: ${error.message}`);
    }
  }

  /**
   * Update client contact information
   * @param {string} clientId - Client ID
   * @param {Object} contactInfo - Contact information
   * @returns {Promise<Object>} Updated client
   */
  async updateContactInfo(clientId, contactInfo) {
    try {
      const allowedFields = [
        'contactEmail',
        'contactPhone',
        'contactFax',
        'contactPerson',
        'website'
      ];
      
      const updateData = {};
      Object.keys(contactInfo).forEach(key => {
        if (allowedFields.includes(key)) {
          updateData[key] = contactInfo[key];
        }
      });

      return await this.update(clientId, updateData);
    } catch (error) {
      throw new Error(`Failed to update contact info: ${error.message}`);
    }
  }

  /**
   * Update client address
   * @param {string} clientId - Client ID
   * @param {Object} address - Address information
   * @returns {Promise<Object>} Updated client
   */
  async updateAddress(clientId, address) {
    try {
      return await this.update(clientId, { address });
    } catch (error) {
      throw new Error(`Failed to update address: ${error.message}`);
    }
  }
}

module.exports = ClientRepository;