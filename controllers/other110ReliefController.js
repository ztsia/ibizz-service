const mongoose = require('mongoose');
const Other110ReliefRepository = require('../repositories/Other110ReliefRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get other 110 relief for a tax filing
 * @route GET /api/other110relief/:taxFilingId
 */
const getOther110Relief = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const repo = new Other110ReliefRepository();
    const data = await repo.getByTaxFilingId(taxFilingId);

    if (!data) {
      return res.status(200).json({
        entries: [],
        totalAmount: 0,
      });
    }

    return res.status(200).json({
      entries: data.entries || [],
      totalAmount: data.totalAmount || 0,
    });
  } catch (error) {
    console.error('Get other 110 relief error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve other 110 relief');
  }
};

/**
 * Create or update other 110 relief for a tax filing
 * @route PUT /api/other110relief/:taxFilingId
 */
const upsertOther110Relief = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { entries, totalAmount } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    // Calculate total if not provided
    let calculatedTotal = totalAmount;
    if (calculatedTotal === undefined && Array.isArray(entries)) {
      calculatedTotal = entries.reduce((sum, entry) => {
        return sum + (entry.amount || 0);
      }, 0);
    }

    const repo = new Other110ReliefRepository();
    const result = await repo.upsertByTaxFilingId(taxFilingId, {
      entries: entries || [],
      totalAmount: calculatedTotal || 0,
    });

    return res.status(200).json({
      success: true,
      message: 'Other 110 relief saved successfully',
      entries: result.entries || entries || [],
      totalAmount: result.totalAmount || calculatedTotal || 0,
    });
  } catch (error) {
    console.error('Upsert other 110 relief error:', error);
    return ApiResponse.internalError(res, 'Failed to save other 110 relief');
  }
};

module.exports = {
  getOther110Relief,
  upsertOther110Relief,
};

