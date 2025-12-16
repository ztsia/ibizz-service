const mongoose = require('mongoose');
const RentalIncomeRepository = require('../repositories/RentalIncomeRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get rental income for a tax filing
 * @route GET /api/rental-income/:taxFilingId
 */
const getRentalIncome = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const rentalIncomeRepo = new RentalIncomeRepository();
    const rentalIncome = await rentalIncomeRepo.getRentalIncomeByTaxFilingId(taxFilingId);

    if (!rentalIncome) {
      return res.status(200).json({
        items: [],
        summaryData: {
          partnershipRental: 0,
          interestIncurred: 0,
          claimCABF: 0,
          setOffRentalLoss: false,
          setOffCategory: false,
        },
        totals: {
          totalGrossRent: 0,
          totalNetRent: 0,
        },
      });
    }

    return res.status(200).json({
      items: rentalIncome.items || [],
      summaryData: rentalIncome.summaryData || {
        partnershipRental: 0,
        interestIncurred: 0,
        claimCABF: 0,
        setOffRentalLoss: false,
        setOffCategory: false,
      },
      totals: rentalIncome.totals || {
        totalGrossRent: 0,
        totalNetRent: 0,
      },
    });
  } catch (error) {
    console.error('Get rental income error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve rental income');
  }
};

/**
 * Create or update rental income for a tax filing
 * @route PUT /api/rental-income/:taxFilingId
 */
const upsertRentalIncome = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { items, summaryData, totals } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!Array.isArray(items)) {
      return ApiResponse.validationError(res, [{ msg: 'Items must be an array' }]);
    }

    const rentalIncomeRepo = new RentalIncomeRepository();
    const result = await rentalIncomeRepo.upsertRentalIncomeByTaxFilingId(taxFilingId, {
      items,
      summaryData: summaryData || {
        partnershipRental: 0,
        interestIncurred: 0,
        claimCABF: 0,
        setOffRentalLoss: false,
        setOffCategory: false,
      },
      totals: totals || {
        totalGrossRent: 0,
        totalNetRent: 0,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Rental income saved successfully',
      items: result.items || items,
      summaryData: result.summaryData || summaryData,
      totals: result.totals || totals,
    });
  } catch (error) {
    console.error('Upsert rental income error:', error);
    return ApiResponse.internalError(res, 'Failed to save rental income');
  }
};

module.exports = {
  getRentalIncome,
  upsertRentalIncome,
};

