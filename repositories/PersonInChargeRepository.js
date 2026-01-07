const BaseRepository = require('./BaseRepository');
const PersonInCharge = require('../models/PersonInCharge');

/**
 * PersonInCharge Repository
 * Handles all database operations for PersonInCharge model
 */
class PersonInChargeRepository extends BaseRepository {
  constructor() {
    super(PersonInCharge);
  }

  /**
   * Get all persons in charge for a client
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of persons
   */
  async getByClientId(clientId, options = {}) {
    try {
      return await this.find(
        { clientId },
        { 
          sort: { name: 1 },
          lean: true,
          ...options 
        }
      );
    } catch (error) {
      throw new Error(`Failed to get persons in charge by client ID: ${error.message}`);
    }
  }

  /**
   * Get only active persons in charge for a client
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active persons
   */
  async getActiveByClientId(clientId, options = {}) {
    try {
      return await this.find(
        { clientId, isActive: true },
        { 
          sort: { name: 1 },
          lean: true,
          ...options 
        }
      );
    } catch (error) {
      throw new Error(`Failed to get active persons in charge: ${error.message}`);
    }
  }

  /**
   * Get a person by ID
   * @param {string} id - Person ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Person or null
   */
  async getById(id, options = {}) {
    try {
      return await this.findById(id, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get person in charge by ID: ${error.message}`);
    }
  }

  /**
   * Create a new person in charge
   * @param {Object} data - Person data
   * @returns {Promise<Object>} Created person
   */
  async createPerson(data) {
    try {
      const { clientId, name, identityType, idNumber, designation } = data;
      
      return await this.create({
        clientId,
        name,
        identityType,
        idNumber,
        designation,
        isActive: true,
      });
    } catch (error) {
      // Handle duplicate key error
      if (error.message.includes('duplicate key') || error.code === 11000) {
        throw new Error('A person with this ID number already exists for this client');
      }
      throw new Error(`Failed to create person in charge: ${error.message}`);
    }
  }

  /**
   * Update a person in charge
   * @param {string} id - Person ID
   * @param {Object} data - Data to update
   * @returns {Promise<Object|null>} Updated person or null
   */
  async updatePerson(id, data) {
    try {
      const allowedFields = ['name', 'identityType', 'idNumber', 'designation', 'isActive'];
      const updateData = {};
      
      for (const field of allowedFields) {
        if (data[field] !== undefined) {
          updateData[field] = data[field];
        }
      }
      
      return await this.update(id, updateData, { new: true });
    } catch (error) {
      // Handle duplicate key error
      if (error.message.includes('duplicate key') || error.code === 11000) {
        throw new Error('A person with this ID number already exists for this client');
      }
      throw new Error(`Failed to update person in charge: ${error.message}`);
    }
  }

  /**
   * Soft delete a person (set isActive to false)
   * @param {string} id - Person ID
   * @returns {Promise<Object|null>} Updated person or null
   */
  async softDelete(id) {
    try {
      return await this.update(id, { isActive: false }, { new: true });
    } catch (error) {
      throw new Error(`Failed to soft delete person in charge: ${error.message}`);
    }
  }

  /**
   * Hard delete a person
   * @param {string} id - Person ID
   * @returns {Promise<Object|null>} Deleted person or null
   */
  async deletePerson(id) {
    try {
      return await this.delete(id);
    } catch (error) {
      throw new Error(`Failed to delete person in charge: ${error.message}`);
    }
  }

  /**
   * Check if a person with the same ID number exists for a client
   * @param {string} clientId - Client ID
   * @param {string} idNumber - ID number to check
   * @param {string} excludeId - Optional person ID to exclude (for updates)
   * @returns {Promise<boolean>} True if exists
   */
  async existsByIdNumber(clientId, idNumber, excludeId = null) {
    try {
      const query = { clientId, idNumber };
      if (excludeId) {
        query._id = { $ne: excludeId };
      }
      return await this.exists(query);
    } catch (error) {
      throw new Error(`Failed to check person existence: ${error.message}`);
    }
  }
}

module.exports = PersonInChargeRepository;









