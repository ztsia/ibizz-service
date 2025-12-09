const LlpRepository = require('../repositories/LlpRepository');
const ClientRepository = require('../repositories/ClientRepository');

/**
 * LLP Service
 * Business logic for LLP (Limited Liability Partnership) operations
 */
class LlpService {
  constructor() {
    this.llpRepository = new LlpRepository();
    this.clientRepository = new ClientRepository();
  }

  /**
   * Get all LLPs with pagination and filtering
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Paginated LLPs
   */
  async getAllLlps(options = {}) {
    try {
      const { page = 1, limit = 10, search, clientId, isActive } = options;
      
      let query = {};
      
      // Add filters
      if (clientId) {
        query.clientId = clientId;
      }
      
      if (isActive !== undefined) {
        query.isActive = isActive;
      }
      
      if (search) {
        query.$or = [
          { llpName: { $regex: search, $options: 'i' } },
          { registrationNumber: { $regex: search, $options: 'i' } },
          { taxId: { $regex: search, $options: 'i' } }
        ];
      }
      
      const paginationOptions = {
        page,
        limit,
        sort: { createdAt: -1 },
        populate: [
          {
            path: 'clientId',
            select: 'name contactEmail'
          }
        ]
      };
      
      return await this.llpRepository.paginate(query, paginationOptions);
    } catch (error) {
      throw new Error(`Failed to get LLPs: ${error.message}`);
    }
  }

  /**
   * Get LLP by ID
   * @param {string} id - LLP ID
   * @returns {Promise<Object|null>} LLP document
   */
  async getLlpById(id) {
    try {
      const options = {
        populate: [
          {
            path: 'clientId',
            select: 'name contactEmail companyRegistrationNumber'
          }
        ]
      };
      
      return await this.llpRepository.findById(id, options);
    } catch (error) {
      throw new Error(`Failed to get LLP: ${error.message}`);
    }
  }

  /**
   * Create new LLP
   * @param {Object} llpData - LLP data
   * @returns {Promise<Object>} Created LLP
   */
  async createLlp(llpData) {
    try {
      // Validate client exists
      const client = await this.clientRepository.findById(llpData.clientId);
      if (!client) {
        throw new Error('Client not found');
      }
      
      // Check if registration number already exists
      const existingLlp = await this.llpRepository.findByRegistrationNumber(llpData.registrationNumber);
      if (existingLlp) {
        throw new Error('LLP with this registration number already exists');
      }
      
      // Set default values
      const llpToCreate = {
        ...llpData,
        isActive: llpData.isActive !== undefined ? llpData.isActive : true
      };
      
      const newLlp = await this.llpRepository.create(llpToCreate);
      
      // Return with populated data
      return await this.getLlpById(newLlp._id);
    } catch (error) {
      throw new Error(`Failed to create LLP: ${error.message}`);
    }
  }

  /**
   * Update LLP
   * @param {string} id - LLP ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated LLP
   */
  async updateLlp(id, updateData) {
    try {
      // Check if LLP exists
      const existingLlp = await this.llpRepository.findById(id);
      if (!existingLlp) {
        return null;
      }
      
      // If updating registration number, check for duplicates
      if (updateData.registrationNumber && updateData.registrationNumber !== existingLlp.registrationNumber) {
        const duplicateLlp = await this.llpRepository.findByRegistrationNumber(updateData.registrationNumber);
        if (duplicateLlp && duplicateLlp._id.toString() !== id) {
          throw new Error('LLP with this registration number already exists');
        }
      }
      
      // If updating client, validate client exists
      if (updateData.clientId) {
        const client = await this.clientRepository.findById(updateData.clientId);
        if (!client) {
          throw new Error('Client not found');
        }
      }
      
      const updatedLlp = await this.llpRepository.update(id, updateData);
      
      // Return with populated data
      return await this.getLlpById(updatedLlp._id);
    } catch (error) {
      throw new Error(`Failed to update LLP: ${error.message}`);
    }
  }

  /**
   * Delete LLP
   * @param {string} id - LLP ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteLlp(id) {
    try {
      const deletedLlp = await this.llpRepository.delete(id);
      return !!deletedLlp;
    } catch (error) {
      throw new Error(`Failed to delete LLP: ${error.message}`);
    }
  }

  /**
   * Get LLPs by client
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Paginated LLPs
   */
  async getLlpsByClient(clientId, options = {}) {
    try {
      // Validate client exists
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new Error('Client not found');
      }
      
      const { page = 1, limit = 10 } = options;
      
      const query = { clientId };
      const paginationOptions = {
        page,
        limit,
        sort: { createdAt: -1 }
      };
      
      return await this.llpRepository.paginate(query, paginationOptions);
    } catch (error) {
      throw new Error(`Failed to get LLPs by client: ${error.message}`);
    }
  }

  /**
   * Get LLP statistics
   * @returns {Promise<Object>} LLP statistics
   */
  async getLlpStats() {
    try {
      const [totalLlps, activeLlps, inactiveLlps, recentLlps] = await Promise.all([
        this.llpRepository.count(),
        this.llpRepository.count({ isActive: true }),
        this.llpRepository.count({ isActive: false }),
        this.llpRepository.count({
          createdAt: {
            $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
          }
        })
      ]);
      
      return {
        totalLlps,
        activeLlps,
        inactiveLlps,
        recentLlps,
        activePercentage: totalLlps > 0 ? Math.round((activeLlps / totalLlps) * 100) : 0
      };
    } catch (error) {
      throw new Error(`Failed to get LLP statistics: ${error.message}`);
    }
  }

  /**
   * Search LLPs
   * @param {string} searchTerm - Search term
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results
   */
  async searchLlps(searchTerm, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      
      const query = {
        $or: [
          { llpName: { $regex: searchTerm, $options: 'i' } },
          { registrationNumber: { $regex: searchTerm, $options: 'i' } },
          { taxId: { $regex: searchTerm, $options: 'i' } }
        ],
        isActive: true
      };
      
      const paginationOptions = {
        page,
        limit,
        sort: { llpName: 1 },
        populate: [
          {
            path: 'clientId',
            select: 'name contactEmail'
          }
        ]
      };
      
      return await this.llpRepository.paginate(query, paginationOptions);
    } catch (error) {
      throw new Error(`Failed to search LLPs: ${error.message}`);
    }
  }

  /**
   * Get LLP by registration number
   * @param {string} registrationNumber - Registration number
   * @returns {Promise<Object|null>} LLP document
   */
  async getLlpByRegistrationNumber(registrationNumber) {
    try {
      return await this.llpRepository.findByRegistrationNumber(registrationNumber);
    } catch (error) {
      throw new Error(`Failed to get LLP by registration number: ${error.message}`);
    }
  }

  /**
   * Activate/Deactivate LLP
   * @param {string} id - LLP ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object|null>} Updated LLP
   */
  async toggleLlpStatus(id, isActive) {
    try {
      return await this.updateLlp(id, { isActive });
    } catch (error) {
      throw new Error(`Failed to toggle LLP status: ${error.message}`);
    }
  }
}

module.exports = new LlpService();