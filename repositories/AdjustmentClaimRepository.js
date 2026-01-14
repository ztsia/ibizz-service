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

        console.log('[AdjustmentClaimRepository] Upserting with data:', JSON.stringify({
            taxFilingId,
            itemsCount: updateData.items?.length || 0,
            items: updateData.items
        }, null, 2));

        const result = await AdjustmentClaim.findOneAndUpdate(
            { taxFilingId },
            { $set: updateData },
            { upsert: true, new: true, runValidators: true }
        ).lean();

        console.log('[AdjustmentClaimRepository] Upsert result:', JSON.stringify({
            itemsCount: result.items?.length || 0,
            items: result.items
        }, null, 2));

        return result;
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
