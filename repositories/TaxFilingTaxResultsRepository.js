const BaseRepository = require('./BaseRepository');
const TaxFilingTaxResults = require('../models/TaxFilingTaxResults');

class TaxFilingTaxResultsRepository extends BaseRepository {
  constructor() {
    super(TaxFilingTaxResults);
  }

  /**
   * Find tax results by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Tax results or null
   */
  async findByTaxFilingId(taxFilingId) {
    try {
      return await this.findOne({ taxFilingId });
    } catch (error) {
      throw new Error(`Failed to find tax results by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Upsert tax results for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} taxResultsData - Tax results data to save
   * @returns {Promise<Object>} Saved tax results
   */
  async upsertByTaxFilingId(taxFilingId, taxResultsData) {
    try {
      return await this.model.findOneAndUpdate(
        { taxFilingId },
        {
          ...taxResultsData,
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
      throw new Error(`Failed to upsert tax results: ${error.message}`);
    }
  }
}

module.exports = TaxFilingTaxResultsRepository;

