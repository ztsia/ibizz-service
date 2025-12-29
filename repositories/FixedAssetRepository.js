const BaseRepository = require('./BaseRepository');
const FixedAsset = require('../models/FixedAsset');
const mongoose = require('mongoose');

/**
 * Fixed Asset Repository
 * Handles all database operations for FixedAsset model
 */
class FixedAssetRepository extends BaseRepository {
  constructor() {
    super(FixedAsset);
  }

  /**
   * Get all fixed assets for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options (pagination, filtering)
   * @returns {Promise<Array>} Array of fixed assets
   */
  async getByTaxFilingId(taxFilingId, options = {}) {
    try {
      const query = { taxFilingId: new mongoose.Types.ObjectId(taxFilingId) };
      
      if (options.assetType) {
        query.assetType = options.assetType;
      }
      
      return await this.find(query, { 
        lean: true, 
        sort: { createdAt: -1 },
        ...options 
      });
    } catch (error) {
      throw new Error(`Failed to get fixed assets by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Get a single fixed asset by ID
   * @param {string} id - Asset ID (can be MongoDB ObjectId or custom string ID)
   * @returns {Promise<Object|null>} Fixed asset or null
   */
  async getById(id) {
    try {
      // Try to find by MongoDB _id first
      if (mongoose.Types.ObjectId.isValid(id)) {
        const result = await this.findById(id, { lean: true });
        if (result) return result;
      }
      
      // Fallback to custom id field
      return await this.findOne({ customId: id }, { lean: true });
    } catch (error) {
      throw new Error(`Failed to get fixed asset by ID: ${error.message}`);
    }
  }

  /**
   * Create a new fixed asset
   * @param {Object} data - Asset data
   * @returns {Promise<Object>} Created asset
   */
  async createAsset(data) {
    try {
      // Generate a custom ID for frontend compatibility
      const customId = data.id || `fa_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      
      // Convert taxFilingId to ObjectId if it's a string
      const taxFilingId = typeof data.taxFilingId === 'string' 
        ? new mongoose.Types.ObjectId(data.taxFilingId) 
        : data.taxFilingId;
      
      // Handle clientId - make it optional by using taxFilingId lookup or a placeholder
      let clientId = data.clientId;
      if (!clientId) {
        // Try to get clientId from TaxFiling
        const TaxFiling = mongoose.model('TaxFiling');
        const taxFiling = await TaxFiling.findById(taxFilingId).lean();
        clientId = taxFiling?.clientId || taxFilingId; // Fallback to taxFilingId as placeholder
      }
      clientId = typeof clientId === 'string' ? new mongoose.Types.ObjectId(clientId) : clientId;

      // Calculate derived fields
      const costBF = Number(data.costBF) || 0;
      const costAddition = Number(data.costAddition) || 0;
      const costDisposal = Number(data.costDisposal) || 0;
      const costCF = costBF + costAddition - costDisposal;
      
      const depreciationBF = Number(data.depreciationBF) || 0;
      const depreciationCharged = Number(data.depreciationCharged) || 0;
      const depreciationDeleted = Number(data.depreciationDeleted) || 0;
      const depreciationCF = depreciationBF + depreciationCharged - depreciationDeleted;
      
      const nbvCF = costCF - depreciationCF;

      const assetData = {
        customId,
        taxFilingId,
        clientId,
        description: data.description || '',
        assetType: data.assetType || 'Plant & Machinery',
        yearAcquired: data.yearAcquired || new Date().getFullYear(),
        dateAcquired: data.dateAcquired || '',
        depreciationRate: data.depreciationRate || data.rate || 20,
        remarks: data.remarks || '',
        costBF,
        costAddition,
        costDisposal,
        costCF,
        depreciationBF,
        depreciationCharged,
        depreciationDeleted,
        depreciationCF,
        nbvCF,
        isHP: data.isHP || false,
        claimCA: data.claimCA || false,
        disposalStatus: data.disposalStatus || 'not-applicable',
        disposalPrice: Number(data.disposalPrice) || 0,
        disposalProfitLoss: Number(data.disposalProfitLoss) || 0,
        controlTransferIn: data.controlTransferIn || false,
        controlTransferOut: data.controlTransferOut || false,
        source: data.source || 'manual',
        extractionMetadata: data.extractionMetadata || {},
      };

      const created = await this.create(assetData);
      
      // Return with customId as id for frontend compatibility
      const result = created.toObject ? created.toObject() : created;
      result.id = customId;
      return result;
    } catch (error) {
      throw new Error(`Failed to create fixed asset: ${error.message}`);
    }
  }

  /**
   * Update a fixed asset
   * @param {string} id - Asset ID
   * @param {Object} data - Updated asset data
   * @returns {Promise<Object|null>} Updated asset or null
   */
  async updateAsset(id, data) {
    try {
      // Calculate derived fields if cost data is provided
      if (data.costBF !== undefined || data.costAddition !== undefined || data.costDisposal !== undefined) {
        const costBF = Number(data.costBF) || 0;
        const costAddition = Number(data.costAddition) || 0;
        const costDisposal = Number(data.costDisposal) || 0;
        data.costCF = costBF + costAddition - costDisposal;
      }
      
      if (data.depreciationBF !== undefined || data.depreciationCharged !== undefined || data.depreciationDeleted !== undefined) {
        const depreciationBF = Number(data.depreciationBF) || 0;
        const depreciationCharged = Number(data.depreciationCharged) || 0;
        const depreciationDeleted = Number(data.depreciationDeleted) || 0;
        data.depreciationCF = depreciationBF + depreciationCharged - depreciationDeleted;
      }
      
      if (data.costCF !== undefined && data.depreciationCF !== undefined) {
        data.nbvCF = data.costCF - data.depreciationCF;
      }

      data.updatedAt = new Date();

      // Try to find by MongoDB _id first
      if (mongoose.Types.ObjectId.isValid(id)) {
        const result = await this.update(id, data);
        if (result) {
          const obj = result.toObject ? result.toObject() : result;
          obj.id = obj.customId || obj._id.toString();
          return obj;
        }
      }
      
      // Fallback to custom id field
      const result = await this.updateOne({ customId: id }, data);
      if (result) {
        const obj = result.toObject ? result.toObject() : result;
        obj.id = obj.customId || obj._id.toString();
        return obj;
      }
      
      return null;
    } catch (error) {
      throw new Error(`Failed to update fixed asset: ${error.message}`);
    }
  }

  /**
   * Delete a fixed asset
   * @param {string} id - Asset ID
   * @returns {Promise<Object|null>} Deleted asset or null
   */
  async deleteAsset(id) {
    try {
      // Try to find by MongoDB _id first
      if (mongoose.Types.ObjectId.isValid(id)) {
        const result = await this.delete(id);
        if (result) return result;
      }
      
      // Fallback to custom id field
      return await this.deleteOne({ customId: id });
    } catch (error) {
      throw new Error(`Failed to delete fixed asset: ${error.message}`);
    }
  }

  /**
   * Get all fixed assets for a client
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of fixed assets
   */
  async getByClientId(clientId, options = {}) {
    try {
      const query = { clientId: new mongoose.Types.ObjectId(clientId) };
      return await this.find(query, { lean: true, sort: { createdAt: -1 }, ...options });
    } catch (error) {
      throw new Error(`Failed to get fixed assets by client ID: ${error.message}`);
    }
  }

  /**
   * Bulk create fixed assets
   * @param {string} taxFilingId - Tax filing ID
   * @param {Array} assets - Array of asset data
   * @returns {Promise<Array>} Array of created assets
   */
  async bulkCreate(taxFilingId, assets) {
    try {
      const createdAssets = [];
      for (const asset of assets) {
        const created = await this.createAsset({ ...asset, taxFilingId });
        createdAssets.push(created);
      }
      return createdAssets;
    } catch (error) {
      throw new Error(`Failed to bulk create fixed assets: ${error.message}`);
    }
  }

  /**
   * Delete all fixed assets for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object>} Delete result
   */
  async deleteByTaxFilingId(taxFilingId) {
    try {
      return await this.deleteMany({ taxFilingId: new mongoose.Types.ObjectId(taxFilingId) });
    } catch (error) {
      throw new Error(`Failed to delete fixed assets by tax filing ID: ${error.message}`);
    }
  }
}

module.exports = FixedAssetRepository;

