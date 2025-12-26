const BaseRepository = require('./BaseRepository');
const Other110Relief = require('../models/Other110Relief');

/**
 * Other 110 Relief Repository
 * Handles all database operations for Other110Relief model
 */
class Other110ReliefRepository extends BaseRepository {
  constructor() {
    super(Other110Relief);
  }

  /**
   * Get other 110 relief for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Document or null
   */
  async getByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get other 110 relief by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update other 110 relief for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Data to save
   * @returns {Promise<Object>} Created or updated document
   */
  async upsertByTaxFilingId(taxFilingId, data) {
    try {
      const { entries, totalAmount } = data;

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          entries: entries || [],
          totalAmount: totalAmount || 0,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert other 110 relief: ${error.message}`);
    }
  }

  /**
   * Delete other 110 relief for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} session - MongoDB session (optional)
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteByTaxFilingId(taxFilingId, session = null) {
    try {
      const options = session ? { session } : {};
      const result = await this.deleteOne({ taxFilingId }, options);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete other 110 relief: ${error.message}`);
    }
  }
}

module.exports = Other110ReliefRepository;

