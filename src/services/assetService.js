const AssetRepository = require('../repositories/assetRepository');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * Service class for handling asset-related business logic
 */
class AssetService {
  /**
   * Get all asset records with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Asset records with pagination info
   */
  static async getAllAssets(filters = {}, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      const skip = (page - 1) * limit;

      const [assets, total] = await Promise.all([
        AssetRepository.find(filters, { skip, limit, sort: { createdAt: -1 } }),
        AssetRepository.countDocuments(filters)
      ]);

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      };

      return {
        data: assets,
        pagination
      };
    } catch (error) {
      console.error('Error in AssetService.getAllAssets:', error);
      throw error;
    }
  }

  /**
   * Get asset record by ID
   * @param {string} id - Asset record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Asset record or null if not found
   */
  static async getAssetById(id, userId) {
    try {
      const asset = await AssetRepository.findById(id);
      
      if (!asset || asset.userId.toString() !== userId) {
        return null;
      }

      return asset;
    } catch (error) {
      console.error('Error in AssetService.getAssetById:', error);
      throw error;
    }
  }

  /**
   * Create a new asset record
   * @param {Object} assetData - Asset data
   * @returns {Promise<Object>} Created asset record
   */
  static async createAsset(assetData) {
    try {
      // Validate business rules
      await this.validateAssetData(assetData);

      // Set default values
      const processedData = {
        ...assetData,
        currency: assetData.currency || 'MYR',
        currentValue: assetData.currentValue || assetData.purchasePrice,
        depreciationMethod: assetData.depreciationMethod || 'straight_line',
        isActive: assetData.isActive !== undefined ? assetData.isActive : true,
        documents: assetData.documents || []
      };

      // Set default useful life based on asset type
      if (!processedData.usefulLife) {
        processedData.usefulLife = this.getDefaultUsefulLife(processedData.type);
      }

      // Set default salvage value if not provided
      if (processedData.salvageValue === undefined) {
        processedData.salvageValue = processedData.purchasePrice * 0.1; // 10% of purchase price
      }

      const asset = await AssetRepository.create(processedData);
      return asset;
    } catch (error) {
      console.error('Error in AssetService.createAsset:', error);
      throw error;
    }
  }

  /**
   * Update asset record
   * @param {string} id - Asset record ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated asset record or null if not found
   */
  static async updateAsset(id, updateData, userId) {
    try {
      // Check if asset exists and belongs to user
      const existingAsset = await this.getAssetById(id, userId);
      if (!existingAsset) {
        return null;
      }

      // Validate business rules for update
      const mergedData = { ...existingAsset.toObject(), ...updateData };
      await this.validateAssetData(mergedData, true);

      const asset = await AssetRepository.findByIdAndUpdate(id, updateData, { new: true });
      return asset;
    } catch (error) {
      console.error('Error in AssetService.updateAsset:', error);
      throw error;
    }
  }

  /**
   * Delete asset record
   * @param {string} id - Asset record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteAsset(id, userId) {
    try {
      // Check if asset exists and belongs to user
      const existingAsset = await this.getAssetById(id, userId);
      if (!existingAsset) {
        return false;
      }

      await AssetRepository.findByIdAndDelete(id);
      return true;
    } catch (error) {
      console.error('Error in AssetService.deleteAsset:', error);
      throw error;
    }
  }

  /**
   * Calculate depreciation for an asset
   * @param {string} id - Asset record ID
   * @param {string} userId - User ID for ownership verification
   * @param {number} year - Year for calculation (optional, defaults to current year)
   * @returns {Promise<Object|null>} Depreciation calculation or null if not found
   */
  static async calculateDepreciation(id, userId, year = null) {
    try {
      const asset = await this.getAssetById(id, userId);
      if (!asset) {
        return null;
      }

      const targetYear = year || new Date().getFullYear();
      const purchaseYear = new Date(asset.purchaseDate).getFullYear();
      const yearsElapsed = Math.max(0, targetYear - purchaseYear);

      let depreciation = {
        annualDepreciation: 0,
        accumulatedDepreciation: 0,
        bookValue: asset.purchasePrice,
        remainingLife: asset.usefulLife
      };

      if (asset.depreciationMethod === 'none' || yearsElapsed === 0) {
        return depreciation;
      }

      const depreciableAmount = asset.purchasePrice - (asset.salvageValue || 0);

      switch (asset.depreciationMethod) {
        case 'straight_line':
          depreciation = this.calculateStraightLineDepreciation(
            depreciableAmount,
            asset.usefulLife,
            yearsElapsed
          );
          break;
        case 'declining_balance':
          depreciation = this.calculateDecliningBalanceDepreciation(
            asset.purchasePrice,
            asset.salvageValue || 0,
            asset.usefulLife,
            yearsElapsed
          );
          break;
        case 'units_of_production':
          // For simplicity, treat as straight line
          depreciation = this.calculateStraightLineDepreciation(
            depreciableAmount,
            asset.usefulLife,
            yearsElapsed
          );
          break;
        default:
          break;
      }

      depreciation.bookValue = Math.max(
        asset.purchasePrice - depreciation.accumulatedDepreciation,
        asset.salvageValue || 0
      );
      depreciation.remainingLife = Math.max(0, asset.usefulLife - yearsElapsed);

      return depreciation;
    } catch (error) {
      console.error('Error in AssetService.calculateDepreciation:', error);
      throw error;
    }
  }

  /**
   * Get asset summary for a user
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Asset summary
   */
  static async getAssetSummary(userId) {
    try {
      const assets = await AssetRepository.find({ userId });

      const summary = {
        totalValue: 0,
        totalPurchasePrice: 0,
        assetsByType: {},
        count: assets.length,
        activeCount: 0
      };

      assets.forEach(asset => {
        summary.totalValue += asset.currentValue || asset.purchasePrice;
        summary.totalPurchasePrice += asset.purchasePrice;
        
        if (asset.isActive) {
          summary.activeCount += 1;
        }

        if (!summary.assetsByType[asset.type]) {
          summary.assetsByType[asset.type] = {
            count: 0,
            totalValue: 0,
            totalPurchasePrice: 0,
            activeCount: 0
          };
        }

        summary.assetsByType[asset.type].count += 1;
        summary.assetsByType[asset.type].totalValue += asset.currentValue || asset.purchasePrice;
        summary.assetsByType[asset.type].totalPurchasePrice += asset.purchasePrice;
        
        if (asset.isActive) {
          summary.assetsByType[asset.type].activeCount += 1;
        }
      });

      return summary;
    } catch (error) {
      console.error('Error in AssetService.getAssetSummary:', error);
      throw error;
    }
  }

  /**
   * Get assets by type
   * @param {string} userId - User ID
   * @param {string} type - Asset type
   * @returns {Promise<Array>} Asset records
   */
  static async getAssetsByType(userId, type) {
    try {
      const assets = await AssetRepository.find(
        { userId, type },
        { sort: { createdAt: -1 } }
      );
      return assets;
    } catch (error) {
      console.error('Error in AssetService.getAssetsByType:', error);
      throw error;
    }
  }

  /**
   * Get active assets
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Active asset records
   */
  static async getActiveAssets(userId) {
    try {
      const assets = await AssetRepository.find(
        { userId, isActive: true },
        { sort: { createdAt: -1 } }
      );
      return assets;
    } catch (error) {
      console.error('Error in AssetService.getActiveAssets:', error);
      throw error;
    }
  }

  /**
   * Bulk create asset records
   * @param {Array} assetDataArray - Array of asset data
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Created asset records
   */
  static async bulkCreateAssets(assetDataArray, userId) {
    try {
      // Validate all asset data
      for (const assetData of assetDataArray) {
        await this.validateAssetData({ ...assetData, userId });
      }

      // Process and create assets
      const processedData = assetDataArray.map(data => ({
        ...data,
        userId,
        currency: data.currency || 'MYR',
        currentValue: data.currentValue || data.purchasePrice,
        depreciationMethod: data.depreciationMethod || 'straight_line',
        isActive: data.isActive !== undefined ? data.isActive : true,
        documents: data.documents || [],
        usefulLife: data.usefulLife || this.getDefaultUsefulLife(data.type),
        salvageValue: data.salvageValue !== undefined ? data.salvageValue : data.purchasePrice * 0.1
      }));

      const assets = await AssetRepository.insertMany(processedData);
      return assets;
    } catch (error) {
      console.error('Error in AssetService.bulkCreateAssets:', error);
      throw error;
    }
  }

  /**
   * Calculate straight line depreciation
   * @param {number} depreciableAmount - Amount to depreciate
   * @param {number} usefulLife - Useful life in years
   * @param {number} yearsElapsed - Years elapsed since purchase
   * @returns {Object} Depreciation calculation
   */
  static calculateStraightLineDepreciation(depreciableAmount, usefulLife, yearsElapsed) {
    const annualDepreciation = depreciableAmount / usefulLife;
    const accumulatedDepreciation = Math.min(annualDepreciation * yearsElapsed, depreciableAmount);

    return {
      annualDepreciation,
      accumulatedDepreciation
    };
  }

  /**
   * Calculate declining balance depreciation
   * @param {number} purchasePrice - Original purchase price
   * @param {number} salvageValue - Salvage value
   * @param {number} usefulLife - Useful life in years
   * @param {number} yearsElapsed - Years elapsed since purchase
   * @returns {Object} Depreciation calculation
   */
  static calculateDecliningBalanceDepreciation(purchasePrice, salvageValue, usefulLife, yearsElapsed) {
    const rate = 2 / usefulLife; // Double declining balance
    let bookValue = purchasePrice;
    let accumulatedDepreciation = 0;
    let annualDepreciation = 0;

    for (let year = 1; year <= yearsElapsed; year++) {
      annualDepreciation = Math.min(bookValue * rate, bookValue - salvageValue);
      accumulatedDepreciation += annualDepreciation;
      bookValue -= annualDepreciation;

      if (bookValue <= salvageValue) {
        break;
      }
    }

    return {
      annualDepreciation,
      accumulatedDepreciation
    };
  }

  /**
   * Get default useful life based on asset type
   * @param {string} type - Asset type
   * @returns {number} Default useful life in years
   */
  static getDefaultUsefulLife(type) {
    const defaultUsefulLives = {
      property: 30,
      vehicle: 5,
      equipment: 7,
      investment: 10,
      intellectual_property: 15,
      other: 5
    };

    return defaultUsefulLives[type] || 5;
  }

  /**
   * Validate asset data
   * @param {Object} assetData - Asset data to validate
   * @param {boolean} isUpdate - Whether this is an update operation
   * @throws {Error} If validation fails
   */
  static async validateAssetData(assetData, isUpdate = false) {
    // Validate required fields for creation
    if (!isUpdate) {
      if (!assetData.userId) {
        throw new Error('User ID is required');
      }
      if (!assetData.type) {
        throw new Error('Asset type is required');
      }
      if (!assetData.name) {
        throw new Error('Asset name is required');
      }
      if (assetData.purchasePrice === undefined || assetData.purchasePrice === null) {
        throw new Error('Purchase price is required');
      }
      if (!assetData.purchaseDate) {
        throw new Error('Purchase date is required');
      }
    }

    // Validate purchase price
    if (assetData.purchasePrice !== undefined && assetData.purchasePrice < 0) {
      throw new Error('Purchase price cannot be negative');
    }

    // Validate current value
    if (assetData.currentValue !== undefined && assetData.currentValue < 0) {
      throw new Error('Current value cannot be negative');
    }

    // Validate useful life
    if (assetData.usefulLife !== undefined && assetData.usefulLife <= 0) {
      throw new Error('Useful life must be greater than zero');
    }

    // Validate salvage value
    if (assetData.salvageValue !== undefined && assetData.salvageValue < 0) {
      throw new Error('Salvage value cannot be negative');
    }

    // Validate salvage value doesn't exceed purchase price
    if (assetData.purchasePrice !== undefined && assetData.salvageValue !== undefined) {
      if (assetData.salvageValue > assetData.purchasePrice) {
        throw new Error('Salvage value cannot exceed purchase price');
      }
    }

    // Validate purchase date
    if (assetData.purchaseDate) {
      const purchaseDate = new Date(assetData.purchaseDate);
      const currentDate = new Date();
      if (purchaseDate > currentDate) {
        throw new Error('Purchase date cannot be in the future');
      }
    }

    // Validate asset type
    if (assetData.type) {
      const validTypes = ['property', 'vehicle', 'equipment', 'investment', 'intellectual_property', 'other'];
      if (!validTypes.includes(assetData.type)) {
        throw new Error('Invalid asset type');
      }
    }

    // Validate depreciation method
    if (assetData.depreciationMethod) {
      const validMethods = ['straight_line', 'declining_balance', 'units_of_production', 'none'];
      if (!validMethods.includes(assetData.depreciationMethod)) {
        throw new Error('Invalid depreciation method');
      }
    }

    // Validate documents array
    if (assetData.documents && !Array.isArray(assetData.documents)) {
      throw new Error('Documents must be an array');
    }
  }
}

module.exports = AssetService;