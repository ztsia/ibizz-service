const PartnershipRepository = require('../repositories/PartnershipRepository');
const ClientRepository = require('../repositories/ClientRepository');

/**
 * Partnership Service
 * Business logic for Partnership operations
 */
class PartnershipService {
  constructor() {
    this.partnershipRepository = new PartnershipRepository();
    this.clientRepository = new ClientRepository();
  }

  /**
   * Get all partnerships with pagination and filtering
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Paginated partnerships
   */
  async getAllPartnerships(options = {}) {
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
          { partnershipName: { $regex: search, $options: 'i' } },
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
      
      return await this.partnershipRepository.paginate(query, paginationOptions);
    } catch (error) {
      throw new Error(`Failed to get partnerships: ${error.message}`);
    }
  }

  /**
   * Get partnership by ID
   * @param {string} id - Partnership ID
   * @returns {Promise<Object|null>} Partnership document
   */
  async getPartnershipById(id) {
    try {
      const options = {
        populate: [
          {
            path: 'clientId',
            select: 'name contactEmail companyRegistrationNumber'
          }
        ]
      };
      
      return await this.partnershipRepository.findById(id, options);
    } catch (error) {
      throw new Error(`Failed to get partnership: ${error.message}`);
    }
  }

  /**
   * Create new partnership
   * @param {Object} partnershipData - Partnership data
   * @returns {Promise<Object>} Created partnership
   */
  async createPartnership(partnershipData) {
    try {
      // Validate client exists
      const client = await this.clientRepository.findById(partnershipData.clientId);
      if (!client) {
        throw new Error('Client not found');
      }
      
      // Validate partner details
      if (partnershipData.partnerDetails && partnershipData.partnerDetails.length > 0) {
        const totalSharePercentage = partnershipData.partnerDetails.reduce(
          (sum, partner) => sum + (partner.sharePercentage || 0), 0
        );
        
        if (totalSharePercentage > 100) {
          throw new Error('Total share percentage cannot exceed 100%');
        }
      }
      
      // Check if registration number already exists (if provided)
      if (partnershipData.registrationNumber) {
        const existingPartnership = await this.partnershipRepository.findByRegistrationNumber(
          partnershipData.registrationNumber
        );
        if (existingPartnership) {
          throw new Error('Partnership with this registration number already exists');
        }
      }
      
      // Set default values
      const partnershipToCreate = {
        ...partnershipData,
        isActive: partnershipData.isActive !== undefined ? partnershipData.isActive : true
      };
      
      const newPartnership = await this.partnershipRepository.create(partnershipToCreate);
      
      // Return with populated data
      return await this.getPartnershipById(newPartnership._id);
    } catch (error) {
      throw new Error(`Failed to create partnership: ${error.message}`);
    }
  }

  /**
   * Update partnership
   * @param {string} id - Partnership ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated partnership
   */
  async updatePartnership(id, updateData) {
    try {
      // Check if partnership exists
      const existingPartnership = await this.partnershipRepository.findById(id);
      if (!existingPartnership) {
        return null;
      }
      
      // If updating registration number, check for duplicates
      if (updateData.registrationNumber && 
          updateData.registrationNumber !== existingPartnership.registrationNumber) {
        const duplicatePartnership = await this.partnershipRepository.findByRegistrationNumber(
          updateData.registrationNumber
        );
        if (duplicatePartnership && duplicatePartnership._id.toString() !== id) {
          throw new Error('Partnership with this registration number already exists');
        }
      }
      
      // If updating client, validate client exists
      if (updateData.clientId) {
        const client = await this.clientRepository.findById(updateData.clientId);
        if (!client) {
          throw new Error('Client not found');
        }
      }
      
      // Validate partner details if provided
      if (updateData.partnerDetails && updateData.partnerDetails.length > 0) {
        const totalSharePercentage = updateData.partnerDetails.reduce(
          (sum, partner) => sum + (partner.sharePercentage || 0), 0
        );
        
        if (totalSharePercentage > 100) {
          throw new Error('Total share percentage cannot exceed 100%');
        }
      }
      
      const updatedPartnership = await this.partnershipRepository.update(id, updateData);
      
      // Return with populated data
      return await this.getPartnershipById(updatedPartnership._id);
    } catch (error) {
      throw new Error(`Failed to update partnership: ${error.message}`);
    }
  }

  /**
   * Delete partnership
   * @param {string} id - Partnership ID
   * @returns {Promise<boolean>} Success status
   */
  async deletePartnership(id) {
    try {
      const deletedPartnership = await this.partnershipRepository.delete(id);
      return !!deletedPartnership;
    } catch (error) {
      throw new Error(`Failed to delete partnership: ${error.message}`);
    }
  }

  /**
   * Get partnerships by client
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Paginated partnerships
   */
  async getPartnershipsByClient(clientId, options = {}) {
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
      
      return await this.partnershipRepository.paginate(query, paginationOptions);
    } catch (error) {
      throw new Error(`Failed to get partnerships by client: ${error.message}`);
    }
  }

  /**
   * Get partnership statistics
   * @returns {Promise<Object>} Partnership statistics
   */
  async getPartnershipStats() {
    try {
      const [totalPartnerships, activePartnerships, inactivePartnerships, recentPartnerships] = await Promise.all([
        this.partnershipRepository.count(),
        this.partnershipRepository.count({ isActive: true }),
        this.partnershipRepository.count({ isActive: false }),
        this.partnershipRepository.count({
          createdAt: {
            $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
          }
        })
      ]);
      
      return {
        totalPartnerships,
        activePartnerships,
        inactivePartnerships,
        recentPartnerships,
        activePercentage: totalPartnerships > 0 ? Math.round((activePartnerships / totalPartnerships) * 100) : 0
      };
    } catch (error) {
      throw new Error(`Failed to get partnership statistics: ${error.message}`);
    }
  }

  /**
   * Search partnerships
   * @param {string} searchTerm - Search term
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results
   */
  async searchPartnerships(searchTerm, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      
      const query = {
        $or: [
          { partnershipName: { $regex: searchTerm, $options: 'i' } },
          { registrationNumber: { $regex: searchTerm, $options: 'i' } },
          { taxId: { $regex: searchTerm, $options: 'i' } }
        ],
        isActive: true
      };
      
      const paginationOptions = {
        page,
        limit,
        sort: { partnershipName: 1 },
        populate: [
          {
            path: 'clientId',
            select: 'name contactEmail'
          }
        ]
      };
      
      return await this.partnershipRepository.paginate(query, paginationOptions);
    } catch (error) {
      throw new Error(`Failed to search partnerships: ${error.message}`);
    }
  }

  /**
   * Add partner to partnership
   * @param {string} partnershipId - Partnership ID
   * @param {Object} partnerData - Partner data
   * @returns {Promise<Object|null>} Updated partnership
   */
  async addPartner(partnershipId, partnerData) {
    try {
      const partnership = await this.partnershipRepository.findById(partnershipId);
      if (!partnership) {
        return null;
      }
      
      // Validate share percentage
      const currentTotalShare = partnership.partnerDetails.reduce(
        (sum, partner) => sum + (partner.sharePercentage || 0), 0
      );
      
      const newTotalShare = currentTotalShare + (partnerData.sharePercentage || 0);
      if (newTotalShare > 100) {
        throw new Error('Adding this partner would exceed 100% total share');
      }
      
      // Add unique ID to partner
      const newPartner = {
        ...partnerData,
        partnerId: new Date().getTime().toString() // Simple unique ID
      };
      
      const updatedPartnerDetails = [...partnership.partnerDetails, newPartner];
      
      return await this.updatePartnership(partnershipId, {
        partnerDetails: updatedPartnerDetails
      });
    } catch (error) {
      throw new Error(`Failed to add partner: ${error.message}`);
    }
  }

  /**
   * Remove partner from partnership
   * @param {string} partnershipId - Partnership ID
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object|null>} Updated partnership
   */
  async removePartner(partnershipId, partnerId) {
    try {
      const partnership = await this.partnershipRepository.findById(partnershipId);
      if (!partnership) {
        return null;
      }
      
      const updatedPartnerDetails = partnership.partnerDetails.filter(
        partner => partner.partnerId !== partnerId
      );
      
      if (updatedPartnerDetails.length === partnership.partnerDetails.length) {
        throw new Error('Partner not found in partnership');
      }
      
      return await this.updatePartnership(partnershipId, {
        partnerDetails: updatedPartnerDetails
      });
    } catch (error) {
      throw new Error(`Failed to remove partner: ${error.message}`);
    }
  }

  /**
   * Get partnership by registration number
   * @param {string} registrationNumber - Registration number
   * @returns {Promise<Object|null>} Partnership document
   */
  async getPartnershipByRegistrationNumber(registrationNumber) {
    try {
      return await this.partnershipRepository.findByRegistrationNumber(registrationNumber);
    } catch (error) {
      throw new Error(`Failed to get partnership by registration number: ${error.message}`);
    }
  }

  /**
   * Activate/Deactivate partnership
   * @param {string} id - Partnership ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object|null>} Updated partnership
   */
  async togglePartnershipStatus(id, isActive) {
    try {
      return await this.updatePartnership(id, { isActive });
    } catch (error) {
      throw new Error(`Failed to toggle partnership status: ${error.message}`);
    }
  }
}

module.exports = new PartnershipService();