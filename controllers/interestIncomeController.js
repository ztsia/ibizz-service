const mongoose = require('mongoose');
const InterestIncomeRepository = require('../repositories/InterestIncomeRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get interest income for a tax filing
 * @route GET /api/interest-income/:taxFilingId
 */
const getInterestIncome = async (req, res) => {
    try {
        const { taxFilingId } = req.params;

        if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
            return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
        }

        const interestIncomeRepo = new InterestIncomeRepository();
        const interestIncome = await interestIncomeRepo.getInterestIncomeByTaxFilingId(taxFilingId);

        if (!interestIncome) {
            return res.status(404).json({
                items: [],
                interestIncurredNotRelated: 0,
                totalGrossInterest: 0,
                totals: {
                    totalAmount: 0,
                },
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Interest income retrieved successfully',
            items: interestIncome.items || [],
            interestIncurredNotRelated: interestIncome.interestIncurredNotRelated || 0,
            totalGrossInterest: interestIncome.totalGrossInterest || 0,
            totals: interestIncome.totals || { totalAmount: 0 },
        });
    } catch (error) {
        console.error('Get interest income error:', error);
        return ApiResponse.internalError(res, 'Failed to retrieve interest income');
    }
};

/**
 * Create or update interest income for a tax filing
 * @route PUT /api/interest-income/:taxFilingId
 */
const upsertInterestIncome = async (req, res) => {
    try {
        const { taxFilingId } = req.params;
        const { items, interestIncurredNotRelated, totalGrossInterest, totals } = req.body;

        if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
            return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
        }

        if (!Array.isArray(items)) {
            return ApiResponse.validationError(res, [{ msg: 'Items must be an array' }]);
        }

        const interestIncomeRepo = new InterestIncomeRepository();
        const result = await interestIncomeRepo.upsertInterestIncomeByTaxFilingId(taxFilingId, {
            items,
            interestIncurredNotRelated: interestIncurredNotRelated || 0,
            totalGrossInterest: totalGrossInterest || 0,
            totals: totals || { totalAmount: 0 },
        });

        return res.status(200).json({
            success: true,
            message: 'Interest income saved successfully',
            items: result.items || items,
            interestIncurredNotRelated: result.interestIncurredNotRelated || 0,
            totalGrossInterest: result.totalGrossInterest || 0,
            totals: result.totals || { totalAmount: 0 },
        });
    } catch (error) {
        console.error('Upsert interest income error:', error);
        return ApiResponse.internalError(res, 'Failed to save interest income');
    }
};

module.exports = {
    getInterestIncome,
    upsertInterestIncome,
};
