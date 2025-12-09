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
      const { assets, totals } = data;

      // Ensure all assets have unique IDs using MongoDB ObjectId
      const processedAssets = (assets || []).map((asset) => {
        if (!asset.id || asset.id.trim() === '') {
          return {
            ...asset,
            id: new mongoose.Types.ObjectId().toString(),
          };
        }
        return asset;
      });

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          assets: processedAssets,
          totals: totals || {
            totalCost: 0,
            totalAllowance: 0,
            totalWDV: 0,
            totalAssets: 0,
          },
          updatedAt: new Date(),
        },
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

