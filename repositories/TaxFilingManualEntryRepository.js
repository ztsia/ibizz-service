const BaseRepository = require('./BaseRepository');
const TaxFilingManualEntry = require('../models/TaxFilingManualEntry');

class TaxFilingManualEntryRepository extends BaseRepository {
  constructor() {
    super(TaxFilingManualEntry);
  }

  /**
   * Find manual entry data by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Manual entry data or null
   */
  async findByTaxFilingId(taxFilingId) {
    try {
      return await this.findOne({ taxFilingId });
    } catch (error) {
      throw new Error(`Failed to find manual entry data by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Upsert manual entry data for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} manualEntryData - Manual entry data to save
   * @returns {Promise<Object>} Saved manual entry data
   */
  async upsertByTaxFilingId(taxFilingId, manualEntryData) {
    try {
      return await this.model.findOneAndUpdate(
        { taxFilingId },
        {
          ...manualEntryData,
          taxFilingId,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          runValidators: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert manual entry data: ${error.message}`);
    }
  }
}

module.exports = TaxFilingManualEntryRepository;

