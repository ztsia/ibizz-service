const BaseRepository = require('./BaseRepository');
const Asset = require('../models/Asset');

/**
 * Repository for Asset model
 * Handles CRUD operations and business logic for client assets
 */
class AssetRepository extends BaseRepository {
  constructor() {
    super(Asset);
  }

  /**
   * Find assets by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of assets
   */
  async findByClient(clientId, options = {}) {
    try {
      return await this.find({ clientId }, options);
    } catch (error) {
      throw new Error(`Error finding assets by client: ${error.message}`);
    }
  }

  /**
   * Find assets by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of assets
   */
  async findByTaxFiling(taxFilingId, options = {}) {
    try {
      return await this.find({ taxFilingId }, options);
    } catch (error) {
      throw new Error(`Error finding assets by tax filing: ${error.message}`);
    }
  }

  /**
   * Find assets by type
   * @param {string} assetType - Type of asset
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of assets
   */
  async findByType(assetType, options = {}) {
    try {
      return await this.find({ assetType }, options);
    } catch (error) {
      throw new Error(`Error finding assets by type: ${error.message}`);
    }
  }

  /**
   * Find active assets
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active assets
   */
  async findActive(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Error finding active assets: ${error.message}`);
    }
  }

  /**
   * Find disposed assets
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of disposed assets
   */
  async findDisposed(options = {}) {
    try {
      return await this.find({ disposalDate: { $exists: true } }, options);
    } catch (error) {
      throw new Error(`Error finding disposed assets: ${error.message}`);
    }
  }

  /**
   * Calculate total asset value for a client
   * @param {string} clientId - Client ID
   * @param {boolean} currentValue - Use current value instead of purchase price
   * @returns {Promise<number>} Total asset value
   */
  async calculateTotalValue(clientId, currentValue = true) {
    try {
      const valueField = currentValue ? 'currentValue' : 'purchasePrice';
      const result = await this.model.aggregate([
        { $match: { clientId: this.toObjectId(clientId), isActive: true } },
        { $group: { _id: null, total: { $sum: `$${valueField}` } } }
      ]);
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      throw new Error(`Error calculating total asset value: ${error.message}`);
    }
  }

  /**
   * Calculate total depreciation for a client
   * @param {string} clientId - Client ID
   * @returns {Promise<number>} Total depreciation
   */
  async calculateTotalDepreciation(clientId) {
    try {
      const result = await this.model.aggregate([
        { $match: { clientId: this.toObjectId(clientId) } },
        { $group: { _id: null, total: { $sum: '$depreciation' } } }
      ]);
      return result.length > 0 ? result[0].total : 0;
    } catch (error) {
      throw new Error(`Error calculating total depreciation: ${error.message}`);
    }
  }

  /**
   * Get asset statistics by type
   * @param {string} clientId - Client ID (optional)
   * @returns {Promise<Array>} Asset statistics
   */
  async getAssetStatsByType(clientId = null) {
    try {
      const matchStage = clientId ? { clientId: this.toObjectId(clientId) } : {};
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$assetType',
            count: { $sum: 1 },
            totalPurchasePrice: { $sum: '$purchasePrice' },
            totalCurrentValue: { $sum: '$currentValue' },
            totalDepreciation: { $sum: '$depreciation' },
            activeCount: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        },
        { $sort: { totalCurrentValue: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting asset statistics: ${error.message}`);
    }
  }

  /**
   * Dispose an asset
   * @param {string} id - Asset ID
   * @param {Date} disposalDate - Disposal date
   * @returns {Promise<Object>} Updated asset
   */
  async disposeAsset(id, disposalDate = new Date()) {
    try {
      return await this.update(id, {
        disposalDate,
        isActive: false
      });
    } catch (error) {
      throw new Error(`Error disposing asset: ${error.message}`);
    }
  }

  /**
   * Update asset depreciation
   * @param {string} id - Asset ID
   * @param {number} depreciation - New depreciation amount
   * @returns {Promise<Object>} Updated asset
   */
  async updateDepreciation(id, depreciation) {
    try {
      return await this.update(id, { depreciation });
    } catch (error) {
      throw new Error(`Error updating asset depreciation: ${error.message}`);
    }
  }

  /**
   * Get assets purchased in a date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of assets
   */
  async findByPurchaseDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        purchaseDate: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding assets by purchase date range: ${error.message}`);
    }
  }
}

module.exports = AssetRepository;