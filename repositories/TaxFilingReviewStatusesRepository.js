const BaseRepository = require('./BaseRepository');
const TaxFilingReviewStatuses = require('../models/TaxFilingReviewStatuses');

class TaxFilingReviewStatusesRepository extends BaseRepository {
  constructor() {
    super(TaxFilingReviewStatuses);
  }

  /**
   * Find review statuses by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Review statuses or null
   */
  async findByTaxFilingId(taxFilingId) {
    try {
      return await this.findOne({ taxFilingId });
    } catch (error) {
      throw new Error(`Failed to find review statuses by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Upsert review statuses for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} reviewStatusesData - Review statuses data to save
   * @returns {Promise<Object>} Saved review statuses
   */
  async upsertByTaxFilingId(taxFilingId, reviewStatusesData) {
    try {
      return await this.model.findOneAndUpdate(
        { taxFilingId },
        {
          ...reviewStatusesData,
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
      throw new Error(`Failed to upsert review statuses: ${error.message}`);
    }
  }
}

module.exports = TaxFilingReviewStatusesRepository;

