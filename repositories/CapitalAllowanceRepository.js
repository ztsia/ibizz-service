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
        
        // Map frontend field names to model field names (handle case variations)
        // qualifyingCostBF -> qualifyingCostBf
        if (processedAsset.qualifyingCostBF !== undefined && processedAsset.qualifyingCostBf === undefined) {
          processedAsset.qualifyingCostBf = processedAsset.qualifyingCostBF;
        }
        // residueValueBF -> residueValueBf
        if (processedAsset.residueValueBF !== undefined && processedAsset.residueValueBf === undefined) {
          processedAsset.residueValueBf = processedAsset.residueValueBF;
        }
        // iaPercentage -> iaPercent
        if (processedAsset.iaPercentage !== undefined && processedAsset.iaPercent === undefined) {
          processedAsset.iaPercent = processedAsset.iaPercentage;
        }
        // aaPercentage -> aaPercent
        if (processedAsset.aaPercentage !== undefined && processedAsset.aaPercent === undefined) {
          processedAsset.aaPercent = processedAsset.aaPercentage;
        }
        // claimRestrictedPercentage -> claimRestrictedPercent
        if (processedAsset.claimRestrictedPercentage !== undefined && processedAsset.claimRestrictedPercent === undefined) {
          processedAsset.claimRestrictedPercent = processedAsset.claimRestrictedPercentage;
        }
        // yaAcquired -> yearAcquired
        if (processedAsset.yaAcquired !== undefined && processedAsset.yearAcquired === undefined) {
          processedAsset.yearAcquired = processedAsset.yaAcquired;
        }
        
        // acquisitionCost or qualifyingCost -> cost
        if (processedAsset.cost === undefined) {
          processedAsset.cost = processedAsset.acquisitionCost || processedAsset.qualifyingCost || 0;
        }
        
        // Map qualifyingCost from qualifyingCostAddition if not set
        if (!processedAsset.qualifyingCost && processedAsset.qualifyingCostAddition) {
          processedAsset.qualifyingCost = processedAsset.qualifyingCostAddition;
        }
        
        // Map initialAllowance/annualAllowance to ia/aa
        if (processedAsset.initialAllowance !== undefined && processedAsset.ia === undefined) {
          processedAsset.ia = processedAsset.initialAllowance;
        }
        if (processedAsset.annualAllowance !== undefined && processedAsset.aa === undefined) {
          processedAsset.aa = processedAsset.annualAllowance;
        }
        
        // Map residueValueCF -> residueValueCf
        if (processedAsset.residueValueCF !== undefined && processedAsset.residueValueCf === undefined) {
          processedAsset.residueValueCf = processedAsset.residueValueCF;
        }
        
        // Map qualifyingCostCF -> qualifyingCostCf
        if (processedAsset.qualifyingCostCF !== undefined && processedAsset.qualifyingCostCf === undefined) {
          processedAsset.qualifyingCostCf = processedAsset.qualifyingCostCF;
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
        
        // Normalize specialClaimType - convert invalid values to null
        // Valid enum values: 'rental-iba', 'iba', 'claim-ra', 'claim-ita', null
        const validSpecialClaimTypes = ['rental-iba', 'iba', 'claim-ra', 'claim-ita'];
        if (!processedAsset.specialClaimType || 
            !validSpecialClaimTypes.includes(processedAsset.specialClaimType)) {
          processedAsset.specialClaimType = null;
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

