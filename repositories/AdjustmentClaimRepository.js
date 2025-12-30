const AdjustmentClaim = require('../models/AdjustmentClaim');

class AdjustmentClaimRepository {
    /**
     * Find adjustment claim by tax filing ID
     * @param {string} taxFilingId - The tax filing ID
     * @returns {Promise<Object|null>} The adjustment claim document or null
     */
    async findByTaxFilingId(taxFilingId) {
        return AdjustmentClaim.findOne({ taxFilingId }).lean();
    }

    /**
     * Create or update adjustment claim for a tax filing
     * @param {string} taxFilingId - The tax filing ID
     * @param {Object} data - The adjustment claim data
     * @returns {Promise<Object>} The saved adjustment claim document
     */
    async upsert(taxFilingId, data) {
        const updateData = {
            ...data,
            taxFilingId,
            updatedAt: new Date(),
        };

        return AdjustmentClaim.findOneAndUpdate(
            { taxFilingId },
            { $set: updateData },
            { upsert: true, new: true, runValidators: true }
        ).lean();
    }

    /**
     * Delete adjustment claim by tax filing ID
     * @param {string} taxFilingId - The tax filing ID
     * @returns {Promise<Object>} The deletion result
     */
    async deleteByTaxFilingId(taxFilingId) {
        return AdjustmentClaim.deleteOne({ taxFilingId });
    }
}

module.exports = new AdjustmentClaimRepository();
