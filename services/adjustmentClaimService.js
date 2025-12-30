const AdjustmentClaimRepository = require('../repositories/AdjustmentClaimRepository');

class AdjustmentClaimService {
    /**
     * Get adjustment claim data for a tax filing
     * @param {string} taxFilingId - The tax filing ID
     * @returns {Promise<Object|null>} The adjustment claim data or null
     */
    async getAdjustmentClaim(taxFilingId) {
        const claim = await AdjustmentClaimRepository.findByTaxFilingId(taxFilingId);
        if (!claim) return null;

        return {
            surplusRecoveredExpenditure: claim.surplusRecoveredExpenditure || 0,
            miningAllowance: claim.miningAllowance || 0,
            surplusResidualExpenditure: claim.surplusResidualExpenditure || 0,
            items: claim.items || [],
            totals: claim.totals || { totalAdjustments: 0, totalClaims: 0 },
        };
    }

    /**
     * Save adjustment claim data for a tax filing
     * @param {string} taxFilingId - The tax filing ID
     * @param {Object} data - The adjustment claim data
     * @returns {Promise<Object>} The saved adjustment claim data
     */
    async saveAdjustmentClaim(taxFilingId, data) {
        // Calculate totals
        const items = data.items || [];
        const adjustmentTypes = ['disallowable_loss', 'chargeable_gain_not_in_pnl', 'disallowable_expenses'];
        const claimTypes = ['non_taxable_gain', 'allowable_expenses_not_in_pnl', 'claim_on_deduction'];

        const totalAdjustments = items
            .filter(item => adjustmentTypes.includes(item.type))
            .reduce((sum, item) => sum + (item.amount || 0), 0);

        const totalClaims = items
            .filter(item => claimTypes.includes(item.type))
            .reduce((sum, item) => sum + (item.amount || 0), 0);

        const saveData = {
            surplusRecoveredExpenditure: data.surplusRecoveredExpenditure || 0,
            miningAllowance: data.miningAllowance || 0,
            surplusResidualExpenditure: data.surplusResidualExpenditure || 0,
            items,
            totals: { totalAdjustments, totalClaims },
        };

        return AdjustmentClaimRepository.upsert(taxFilingId, saveData);
    }

    /**
     * Delete adjustment claim for a tax filing
     * @param {string} taxFilingId - The tax filing ID
     * @returns {Promise<Object>} The deletion result
     */
    async deleteAdjustmentClaim(taxFilingId) {
        return AdjustmentClaimRepository.deleteByTaxFilingId(taxFilingId);
    }
}

module.exports = new AdjustmentClaimService();
