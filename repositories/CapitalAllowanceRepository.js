const BaseRepository = require('./BaseRepository');
const CapitalAllowance = require('../models/CapitalAllowance');
const mongoose = require('mongoose');

/**
 * Capital Allowance Repository
 * Handles all database operations for CapitalAllowance model
 */
class CapitalAllowanceRepository extends BaseRepository {
  constructor() {
    super(CapitalAllowance);
  }

  /**
   * Get capital allowance for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Capital allowance document or null
   */
  async getCapitalAllowanceByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get capital allowance by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update capital allowance for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Capital allowance data
   * @returns {Promise<Object>} Created or updated capital allowance
   */
  async upsertCapitalAllowanceByTaxFilingId(taxFilingId, data) {
    try {
      const { assets, totals, settings } = data;

      // Ensure all assets have unique IDs and map frontend fields to model fields
      const processedAssets = (assets || []).map((asset) => {
        const processedAsset = { ...asset };
        
        // Ensure ID exists
        if (!processedAsset.id || processedAsset.id.trim() === '') {
          processedAsset.id = new mongoose.Types.ObjectId().toString();
        }
        
        // Map frontend field names to model field names
        // yaAcquired -> yearAcquired
        if (processedAsset.yaAcquired !== undefined && processedAsset.yearAcquired === undefined) {
          processedAsset.yearAcquired = processedAsset.yaAcquired;
        }
        
        // acquisitionCost or qualifyingCost -> cost
        if (processedAsset.cost === undefined) {
          processedAsset.cost = processedAsset.acquisitionCost || processedAsset.qualifyingCost || 0;
        }
        
        // Ensure required fields have defaults
        if (processedAsset.yearAcquired === undefined || processedAsset.yearAcquired === null) {
          processedAsset.yearAcquired = new Date().getFullYear();
        }
        if (processedAsset.cost === undefined || processedAsset.cost === null) {
          processedAsset.cost = 0;
        }
        if (!processedAsset.description) {
          processedAsset.description = '';
        }
        if (!processedAsset.assetType) {
          processedAsset.assetType = 'plant-machinery';
        }
        if (processedAsset.allowanceRate === undefined || processedAsset.allowanceRate === null) {
          processedAsset.allowanceRate = processedAsset.aaPercent || 20;
        }
        if (processedAsset.allowanceAmount === undefined || processedAsset.allowanceAmount === null) {
          processedAsset.allowanceAmount = (processedAsset.ia || 0) + (processedAsset.aa || 0);
        }
        if (processedAsset.writtenDownValue === undefined || processedAsset.writtenDownValue === null) {
          processedAsset.writtenDownValue = processedAsset.residueValueCf || 0;
        }
        
        return processedAsset;
      });

      const updateData = {
        taxFilingId,
        assets: processedAssets,
        totals: totals || {
          totalCost: 0,
          totalAllowance: 0,
          totalWDV: 0,
          totalAssets: 0,
        },
        updatedAt: new Date(),
      };
      
      // Include settings if provided
      if (settings) {
        updateData.settings = settings;
      }
      
      return await this.updateOne(
        { taxFilingId },
        updateData,
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert capital allowance: ${error.message}`);
    }
  }

  /**
   * Delete capital allowance for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteCapitalAllowanceByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete capital allowance: ${error.message}`);
    }
  }
}

module.exports = CapitalAllowanceRepository;

