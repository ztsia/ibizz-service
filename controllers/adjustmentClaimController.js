const AdjustmentClaimService = require('../services/adjustmentClaimService');
const TaxFiling = require('../models/TaxFiling');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get adjustment claim for a tax filing
 * @route GET /api/adjustment-claims/:taxFilingId
 * @query prefill - If true and no data exists, try to prefill from previous year
 */
const getAdjustmentClaim = async (req, res) => {
    try {
        const { taxFilingId } = req.params;
        const { prefill } = req.query;

        if (!taxFilingId) {
            return ApiResponse.badRequest(res, 'Tax filing ID is required');
        }

        // First, try to get data for current tax filing
        const data = await AdjustmentClaimService.getAdjustmentClaim(taxFilingId);

        console.log('[adjustmentClaimController] GET adjustment claim:', JSON.stringify({
            taxFilingId,
            found: !!data,
            itemsCount: data?.items?.length || 0,
            items: data?.items
        }, null, 2));

        if (data) {
            return ApiResponse.success(res, data, 'Adjustment claim retrieved successfully');
        }

        // No data exists for current filing
        // If prefill=true, try to get data from previous year
        if (prefill === 'true') {
            try {
                // Get current tax filing to find clientId and taxYear
                const currentFiling = await TaxFiling.findById(taxFilingId).select('clientId taxYear');

                if (currentFiling && currentFiling.clientId && currentFiling.taxYear) {
                    // Find previous year's tax filing for same client
                    const previousFiling = await TaxFiling.findOne({
                        clientId: currentFiling.clientId,
                        taxYear: currentFiling.taxYear - 1,
                    }).select('_id');

                    if (previousFiling) {
                        // Get adjustment claim from previous year
                        const previousData = await AdjustmentClaimService.getAdjustmentClaim(previousFiling._id.toString());

                        if (previousData) {
                            // Strip IDs from items to create new ones on save
                            const prefillData = {
                                ...previousData,
                                isPrefill: true, // Mark as prefill data
                                items: (previousData.items || []).map(item => ({
                                    ...item,
                                    id: undefined, // Clear ID so new ones are generated
                                })),
                            };
                            return ApiResponse.success(res, prefillData, 'Adjustment claim prefilled from previous year');
                        }
                    }
                }
            } catch (prefillError) {
                console.error('[adjustmentClaimController] Prefill lookup error:', prefillError);
                // Continue to return not found if prefill fails
            }
        }

        return ApiResponse.notFound(res, 'Adjustment claim not found');
    } catch (error) {
        console.error('[adjustmentClaimController] getAdjustmentClaim error:', error);
        return ApiResponse.error(res, error.message || 'Failed to get adjustment claim');
    }
};

/**
 * Save adjustment claim for a tax filing
 * @route PUT /api/adjustment-claims/:taxFilingId
 */
const saveAdjustmentClaim = async (req, res) => {
    try {
        const { taxFilingId } = req.params;
        const data = req.body;
        const userId = req.user?.id || null;
        const changeDescription = req.body.changeDescription || '';

        console.log('[adjustmentClaimController] Received save request:', JSON.stringify({
            taxFilingId,
            itemsCount: data.items?.length || 0,
            items: data.items
        }, null, 2));

        if (!taxFilingId) {
            return ApiResponse.badRequest(res, 'Tax filing ID is required');
        }

        const saved = await AdjustmentClaimService.saveAdjustmentClaim(taxFilingId, data, userId, changeDescription);

        return ApiResponse.success(res, saved, 'Adjustment claim saved successfully');
    } catch (error) {
        console.error('[adjustmentClaimController] saveAdjustmentClaim error:', error);
        return ApiResponse.error(res, error.message || 'Failed to save adjustment claim');
    }
};

/**
 * Delete adjustment claim for a tax filing
 * @route DELETE /api/adjustment-claims/:taxFilingId
 */
const deleteAdjustmentClaim = async (req, res) => {
    try {
        const { taxFilingId } = req.params;

        if (!taxFilingId) {
            return ApiResponse.badRequest(res, 'Tax filing ID is required');
        }

        await AdjustmentClaimService.deleteAdjustmentClaim(taxFilingId);

        return ApiResponse.success(res, null, 'Adjustment claim deleted successfully');
    } catch (error) {
        console.error('[adjustmentClaimController] deleteAdjustmentClaim error:', error);
        return ApiResponse.error(res, error.message || 'Failed to delete adjustment claim');
    }
};

/**
 * Get adjustment claim history for a tax filing
 * @route GET /api/adjustment-claims/:taxFilingId/history
 */
const getHistory = async (req, res) => {
    try {
        const { taxFilingId } = req.params;
        const {
            page = 1,
            limit = 20,
            startDate,
            endDate,
            createdBy
        } = req.query;

        if (!taxFilingId) {
            return ApiResponse.badRequest(res, 'Tax filing ID is required');
        }

        const options = {
            page,
            limit,
            startDate,
            endDate,
            createdBy
        };

        const result = await AdjustmentClaimService.getHistory(taxFilingId, options);

        return ApiResponse.paginated(res, result, 'Adjustment claim history retrieved successfully');
    } catch (error) {
        console.error('[adjustmentClaimController] getHistory error:', error);
        return ApiResponse.error(res, error.message || 'Failed to get adjustment claim history');
    }
};

/**
 * Get a specific version of an adjustment claim
 * @route GET /api/adjustment-claims/:taxFilingId/history/:version
 */
const getVersion = async (req, res) => {
    try {
        const { taxFilingId, version } = req.params;

        if (!taxFilingId) {
            return ApiResponse.badRequest(res, 'Tax filing ID is required');
        }

        if (!version) {
            return ApiResponse.badRequest(res, 'Version number is required');
        }

        const versionData = await AdjustmentClaimService.getVersion(taxFilingId, parseInt(version));

        if (!versionData) {
            return ApiResponse.notFound(res, 'Version not found');
        }

        return ApiResponse.success(res, versionData, 'Version retrieved successfully');
    } catch (error) {
        console.error('[adjustmentClaimController] getVersion error:', error);
        return ApiResponse.error(res, error.message || 'Failed to get version');
    }
};

/**
 * Restore adjustment claim from a specific version
 * @route POST /api/adjustment-claims/:taxFilingId/history/:version/restore
 */
const restoreVersion = async (req, res) => {
    try {
        const { taxFilingId, version } = req.params;
        const userId = req.user?.id || null;
        const changeDescription = req.body.changeDescription || '';

        if (!taxFilingId) {
            return ApiResponse.badRequest(res, 'Tax filing ID is required');
        }

        if (!version) {
            return ApiResponse.badRequest(res, 'Version number is required');
        }

        if (!userId) {
            return ApiResponse.badRequest(res, 'User ID is required');
        }

        const restored = await AdjustmentClaimService.restoreFromVersion(
            taxFilingId,
            parseInt(version),
            userId,
            changeDescription
        );

        return ApiResponse.success(res, restored, 'Adjustment claim restored successfully');
    } catch (error) {
        console.error('[adjustmentClaimController] restoreVersion error:', error);
        if (error.message === 'VERSION_NOT_FOUND') {
            return ApiResponse.notFound(res, 'Version not found');
        }
        return ApiResponse.error(res, error.message || 'Failed to restore version');
    }
};

module.exports = {
    getAdjustmentClaim,
    saveAdjustmentClaim,
    deleteAdjustmentClaim,
    getHistory,
    getVersion,
    restoreVersion,
};
