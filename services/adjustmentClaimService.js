const AdjustmentClaimRepository = require('../repositories/AdjustmentClaimRepository');
const AdjustmentClaimHistory = require('../models/AdjustmentClaimHistory');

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
     * Save adjustment claim data for a tax filing and create history entry
     * @param {string} taxFilingId - The tax filing ID
     * @param {Object} data - The adjustment claim data
     * @param {string} userId - The user ID creating this version
     * @param {string} changeDescription - Optional description of changes
     * @param {boolean} isRestored - Whether this is a restore operation
     * @param {number} restoredFromVersion - Version number restored from (if applicable)
     * @returns {Promise<Object>} The saved adjustment claim data
     */
    async saveAdjustmentClaim(taxFilingId, data, userId = null, changeDescription = '', isRestored = false, restoredFromVersion = null) {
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

<<<<<<< Updated upstream
        return AdjustmentClaimRepository.upsert(taxFilingId, saveData);
=======
        console.log('[AdjustmentClaimService] Saving data:', JSON.stringify({
            taxFilingId,
            itemsCount: items.length,
            items: items,
            saveData: saveData
        }, null, 2));

        // Save the current adjustment claim
        const savedClaim = await AdjustmentClaimRepository.upsert(taxFilingId, saveData);

        console.log('[AdjustmentClaimService] Saved claim:', JSON.stringify({
            itemsCount: savedClaim.items?.length || 0,
            items: savedClaim.items
        }, null, 2));

        // Create history entry if userId is provided
        if (userId) {
            await this.createHistoryEntry(taxFilingId, saveData, userId, changeDescription, isRestored, restoredFromVersion);
        }

        return savedClaim;
    }

    /**
     * Create a history entry for an adjustment claim
     * @param {string} taxFilingId - The tax filing ID
     * @param {Object} data - The adjustment claim data to save in history
     * @param {string} userId - The user ID creating this version
     * @param {string} changeDescription - Optional description of changes
     * @param {boolean} isRestored - Whether this is a restore operation
     * @param {number} restoredFromVersion - Version number restored from (if applicable)
     * @returns {Promise<Object>} The created history entry
     */
    async createHistoryEntry(taxFilingId, data, userId, changeDescription = '', isRestored = false, restoredFromVersion = null) {
        // Get next version number
        const latestVersion = await AdjustmentClaimHistory.getLatestVersion(taxFilingId);
        const nextVersion = latestVersion + 1;

        const historyEntry = new AdjustmentClaimHistory({
            taxFilingId,
            version: nextVersion,
            data: {
                surplusRecoveredExpenditure: data.surplusRecoveredExpenditure || 0,
                miningAllowance: data.miningAllowance || 0,
                surplusResidualExpenditure: data.surplusResidualExpenditure || 0,
                items: data.items || [],
                totals: data.totals || { totalAdjustments: 0, totalClaims: 0 },
            },
            createdBy: userId,
            changeDescription,
            isRestored,
            restoredFromVersion,
        });

        return await historyEntry.save();
    }

    /**
     * Get history for an adjustment claim
     * @param {string} taxFilingId - The tax filing ID
     * @param {Object} options - Query options (page, limit, startDate, endDate, createdBy)
     * @returns {Promise<Object>} History entries with pagination
     */
    async getHistory(taxFilingId, options = {}) {
        const {
            page = 1,
            limit = 20,
            startDate,
            endDate,
            createdBy
        } = options;

        const skip = (page - 1) * limit;

        const historyOptions = {
            limit: parseInt(limit),
            skip,
            startDate,
            endDate,
            createdBy
        };

        const history = await AdjustmentClaimHistory.getHistory(taxFilingId, historyOptions);
        const totalCount = await AdjustmentClaimHistory.countDocuments({ taxFilingId });

        return {
            data: history,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(totalCount / limit),
                totalCount,
                hasNext: skip + history.length < totalCount,
                hasPrev: page > 1
            }
        };
    }

    /**
     * Get a specific version of an adjustment claim
     * @param {string} taxFilingId - The tax filing ID
     * @param {number} version - The version number
     * @returns {Promise<Object|null>} The history entry or null
     */
    async getVersion(taxFilingId, version) {
        return await AdjustmentClaimHistory.getVersion(taxFilingId, version);
    }

    /**
     * Restore an adjustment claim from a specific version
     * @param {string} taxFilingId - The tax filing ID
     * @param {number} version - The version number to restore from
     * @param {string} userId - The user ID performing the restore
     * @param {string} changeDescription - Optional description for the restore
     * @returns {Promise<Object>} The restored adjustment claim data
     */
    async restoreFromVersion(taxFilingId, version, userId, changeDescription = '') {
        // Get the version to restore
        const historyEntry = await AdjustmentClaimHistory.getVersion(taxFilingId, version);
        if (!historyEntry) {
            throw new Error('VERSION_NOT_FOUND');
        }

        // Restore the data to the current adjustment claim (this will create a history entry with isRestored=true)
        const restoredData = await this.saveAdjustmentClaim(
            taxFilingId,
            historyEntry.data,
            userId,
            changeDescription || `Restored from version ${version}`,
            true,
            version
        );

        return restoredData;
>>>>>>> Stashed changes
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
