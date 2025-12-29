const mongoose = require('mongoose');
const TaxFilingDividendsRepository = require('../repositories/TaxFilingDividendsRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get dividend income for a tax filing
 * @route GET /api/dividend-income/:taxFilingId
 */
const getDividendIncome = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const dividendsRepo = new TaxFilingDividendsRepository();
    const dividends = await dividendsRepo.getDividendsByTaxFilingId(taxFilingId);

    if (!dividends) {
      return res.status(404).json({
        items: [],
        totals: {
          totalInterestIncurred: 0,
          totalGross: 0,
          totalTax: 0,
          totalNet: 0,
        },
      });
    }

    // Calculate totals
    const items = dividends.items || [];
    const totals = {
      totalInterestIncurred: Number(dividends.totalInterestIncurred) || 0,
      totalGross: items.reduce((sum, item) => sum + (Number(item.gross) || 0), 0),
      totalTax: items.reduce((sum, item) => sum + (Number(item.taxAtSource) || 0), 0),
      totalNet: items.reduce((sum, item) => {
        const gross = Number(item.gross) || 0;
        const taxAtSource = Number(item.taxAtSource) || 0;
        return sum + (gross - taxAtSource);
      }, 0),
    };

    return res.status(200).json({
      success: true,
      message: 'Dividend income retrieved successfully',
      items: items,
      totals: totals,
    });
  } catch (error) {
    console.error('Get dividend income error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve dividend income');
  }
};

/**
 * Create or update dividend income for a tax filing
 * @route PUT /api/dividend-income/:taxFilingId
 */
const upsertDividendIncome = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { items, totalInterestIncurred } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!Array.isArray(items)) {
      return ApiResponse.validationError(res, [{ msg: 'Items must be an array' }]);
    }

    // Ensure net is calculated for each item
    const processedItems = items.map((item) => {
      const gross = Number(item.gross) || 0;
      const taxAtSource = Number(item.taxAtSource) || 0;
      return {
        ...item,
        gross: gross,
        taxAtSource: taxAtSource,
        net: gross - taxAtSource, // Auto-calculate net
        taxRate: Number(item.taxRate) || 0,
        regrössRate: Number(item.regrössRate) || item.regrossRate || 0,
      };
    });

    const dividendsRepo = new TaxFilingDividendsRepository();
    const savedInterestIncurred = Number(totalInterestIncurred) || 0;
    const result = await dividendsRepo.upsertDividendsByTaxFilingId(taxFilingId, processedItems, savedInterestIncurred);

    // Calculate totals
    const totals = {
      totalInterestIncurred: savedInterestIncurred,
      totalGross: processedItems.reduce((sum, item) => sum + (Number(item.gross) || 0), 0),
      totalTax: processedItems.reduce((sum, item) => sum + (Number(item.taxAtSource) || 0), 0),
      totalNet: processedItems.reduce((sum, item) => {
        const gross = Number(item.gross) || 0;
        const taxAtSource = Number(item.taxAtSource) || 0;
        return sum + (gross - taxAtSource);
      }, 0),
    };

    return res.status(200).json({
      success: true,
      message: 'Dividend income saved successfully',
      items: result.items || processedItems,
      totals: totals,
    });
  } catch (error) {
    console.error('Upsert dividend income error:', error);
    return ApiResponse.internalError(res, 'Failed to save dividend income');
  }
};

module.exports = {
  getDividendIncome,
  upsertDividendIncome,
};

