const BaseRepository = require('./BaseRepository');
const ApprovedDonationZakatSecOther = require('../models/ApprovedDonationZakatSecOther');

/**
 * Approved Donation Zakat Sec Other Repository
 * Handles all database operations for ApprovedDonationZakatSecOther model
 */
class ApprovedDonationZakatSecOtherRepository extends BaseRepository {
  constructor() {
    super(ApprovedDonationZakatSecOther);
  }

  /**
   * Get approved donation/zakat/sec other for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Document or null
   */
  async getByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get approved donation/zakat/sec other by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update approved donation/zakat/sec other for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Data to save
   * @returns {Promise<Object>} Created or updated document
   */
  async upsertByTaxFilingId(taxFilingId, data) {
    try {
      const { donations, expenses, zakatPaid, foreignFund60G, totals } = data;

      return await this.updateOne(
        { taxFilingId },
        {
          taxFilingId,
          donations: donations || {},
          expenses: expenses || {},
          zakatPaid: zakatPaid || 0,
          foreignFund60G: foreignFund60G || 0,
          totals: totals || {
            totalA11: 0,
            totalA12: 0,
            zakatEligible: 0,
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
      throw new Error(`Failed to upsert approved donation/zakat/sec other: ${error.message}`);
    }
  }

  /**
   * Delete approved donation/zakat/sec other for a tax filing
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
      throw new Error(`Failed to delete approved donation/zakat/sec other: ${error.message}`);
    }
  }
}

module.exports = ApprovedDonationZakatSecOtherRepository;

