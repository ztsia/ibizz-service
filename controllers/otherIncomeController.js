const mongoose = require('mongoose');
const OtherIncomeService = require('../services/otherIncomeService');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get other income for a tax filing
 * @route GET /api/other-income/:taxFilingId
 */
const getOtherIncome = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const otherIncome = await OtherIncomeService.getOtherIncomeByTaxFilingId(taxFilingId);

    if (!otherIncome) {
      return res.status(200).json({
        items: [],
        totals: {
          total_gross_other_income_received: 0,
          total_adjusted_income: 0,
        },
      });
    }

    return res.status(200).json({
      items: otherIncome.items || [],
      totals: otherIncome.totals || {
        total_gross_other_income_received: 0,
        total_adjusted_income: 0,
      },
    });
  } catch (error) {
    console.error('Get other income error:', error);
    if (error.message === 'Tax filing not found') {
      return ApiResponse.notFound(res, 'Tax filing not found');
    }
    return ApiResponse.internalError(res, 'Failed to retrieve other income');
  }
};

/**
 * Create or update other income for a tax filing
 * @route PUT /api/other-income/:taxFilingId
 */
const upsertOtherIncome = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { items, totals } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!Array.isArray(items)) {
      return ApiResponse.validationError(res, [{ msg: 'Items must be an array' }]);
    }

    const result = await OtherIncomeService.upsertOtherIncomeByTaxFilingId(taxFilingId, {
      items,
      totals: totals || {
        total_gross_other_income_received: 0,
        total_adjusted_income: 0,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Other income saved successfully',
      items: result.items || items,
      totals: result.totals || totals || {
        total_gross_other_income_received: 0,
        total_adjusted_income: 0,
      },
    });
  } catch (error) {
    console.error('Upsert other income error:', error);
    if (error.message === 'Tax filing not found') {
      return ApiResponse.notFound(res, 'Tax filing not found');
    }
    if (error.message.includes('must be') || error.message.includes('required')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    return ApiResponse.internalError(res, 'Failed to save other income');
  }
};

module.exports = {
  getOtherIncome,
  upsertOtherIncome,
};

