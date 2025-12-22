const mongoose = require('mongoose');
const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get capital allowance for a tax filing
 * @route GET /api/capital-allowance/:taxFilingId
 */
const getCapitalAllowance = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const capitalAllowanceRepo = new CapitalAllowanceRepository();
    const capitalAllowance = await capitalAllowanceRepo.getCapitalAllowanceByTaxFilingId(taxFilingId);

    if (!capitalAllowance) {
      return res.status(200).json({
        assets: [],
        totals: {
          totalCost: 0,
          totalAllowance: 0,
          totalWDV: 0,
          totalAssets: 0,
        },
      });
    }

    return res.status(200).json({
      assets: capitalAllowance.assets || [],
      totals: capitalAllowance.totals || {
        totalCost: 0,
        totalAllowance: 0,
        totalWDV: 0,
        totalAssets: 0,
      },
    });
  } catch (error) {
    console.error('Get capital allowance error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve capital allowance');
  }
};

/**
 * Create or update capital allowance for a tax filing
 * @route PUT /api/capital-allowance/:taxFilingId
 */
const upsertCapitalAllowance = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { assets, totals } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!Array.isArray(assets)) {
      return ApiResponse.validationError(res, [{ msg: 'Assets must be an array' }]);
    }

    // Validate each asset has required fields
    const validationErrors = [];
    assets.forEach((asset, index) => {
      if (!asset.description || asset.description.trim() === '') {
        validationErrors.push({ msg: `Asset ${index + 1}: Description is required` });
      }
      if (!asset.assetType || asset.assetType.trim() === '') {
        validationErrors.push({ msg: `Asset ${index + 1}: Asset type is required` });
      }
      if (asset.yaAcquired === undefined && asset.yearAcquired === undefined) {
        validationErrors.push({ msg: `Asset ${index + 1}: Year Acquired (YA) is required` });
      }
    });

    if (validationErrors.length > 0) {
      return ApiResponse.validationError(res, validationErrors);
    }

    const capitalAllowanceRepo = new CapitalAllowanceRepository();
    const result = await capitalAllowanceRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
      assets,
      totals: totals || {
        totalCost: 0,
        totalAllowance: 0,
        totalWDV: 0,
        totalAssets: 0,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Capital allowance saved successfully',
      assets: result.assets || assets,
      totals: result.totals || totals,
    });
  } catch (error) {
    console.error('Upsert capital allowance error:', error);
    return ApiResponse.internalError(res, 'Failed to save capital allowance');
  }
};

module.exports = {
  getCapitalAllowance,
  upsertCapitalAllowance,
};

