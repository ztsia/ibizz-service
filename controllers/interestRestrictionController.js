const mongoose = require('mongoose');
const InterestRestrictionRepository = require('../repositories/InterestRestrictionRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get interest restriction for a tax filing
 * @route GET /api/interest-restriction/:taxFilingId
 */
const getInterestRestriction = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const interestRestrictionRepo = new InterestRestrictionRepository();
    const interestRestriction = await interestRestrictionRepo.getInterestRestrictionByTaxFilingId(taxFilingId);

    if (!interestRestriction) {
      return res.status(200).json({
        entries: [],
        computeMonthlyInterestRestriction: false,
        interestLossSetOff: false,
        selectedActivityType: '',
        totals: {
          totalGrossExpenses: 0,
          totalInvestments: 0,
          interestDisallowed: 0,
          totalInterestAllowable: 0,
        },
      });
    }

    return res.status(200).json({
      entries: interestRestriction.entries || [],
      computeMonthlyInterestRestriction: interestRestriction.computeMonthlyInterestRestriction || false,
      interestLossSetOff: interestRestriction.interestLossSetOff || false,
      selectedActivityType: interestRestriction.selectedActivityType || '',
      totals: interestRestriction.totals || {
        totalGrossExpenses: 0,
        totalInvestments: 0,
        interestDisallowed: 0,
        totalInterestAllowable: 0,
      },
    });
  } catch (error) {
    console.error('Get interest restriction error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve interest restriction');
  }
};

/**
 * Create or update interest restriction for a tax filing
 * @route PUT /api/interest-restriction/:taxFilingId
 */
const upsertInterestRestriction = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { entries, computeMonthlyInterestRestriction, interestLossSetOff, selectedActivityType, totals } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!Array.isArray(entries)) {
      return ApiResponse.validationError(res, [{ msg: 'Entries must be an array' }]);
    }

    // Validate each entry has required fields
    const validationErrors = [];
    entries.forEach((entry, index) => {
      if (!entry.description || entry.description.trim() === '') {
        validationErrors.push({ msg: `Entry ${index + 1}: Description is required` });
      }
      if (!entry.entryType || !['Interest Expense', 'Monthly Interest', 'Yearly Interest'].includes(entry.entryType)) {
        validationErrors.push({ msg: `Entry ${index + 1}: Valid entryType is required` });
      }
      // Type is required for Interest Expense and Monthly Interest, but not for Yearly Interest
      if (entry.entryType !== 'Yearly Interest') {
        if (!entry.type || entry.type.trim() === '') {
          validationErrors.push({ msg: `Entry ${index + 1}: Type is required` });
        }
      }
      // For Monthly Interest, validate monthlyAmounts
      if (entry.entryType === 'Monthly Interest') {
        if (!Array.isArray(entry.monthlyAmounts) || entry.monthlyAmounts.length === 0) {
          validationErrors.push({ msg: `Entry ${index + 1}: Monthly amounts are required for Monthly Interest entries` });
        }
      }
      // For Interest Expense and Yearly Interest, validate amount
      if (entry.entryType === 'Interest Expense' || entry.entryType === 'Yearly Interest') {
        if (entry.amount === undefined || entry.amount === null) {
          validationErrors.push({ msg: `Entry ${index + 1}: Amount is required for ${entry.entryType} entries` });
        }
      }
    });

    if (validationErrors.length > 0) {
      return ApiResponse.validationError(res, validationErrors);
    }

    const interestRestrictionRepo = new InterestRestrictionRepository();
    const result = await interestRestrictionRepo.upsertInterestRestrictionByTaxFilingId(taxFilingId, {
      entries,
      computeMonthlyInterestRestriction: computeMonthlyInterestRestriction || false,
      interestLossSetOff: interestLossSetOff || false,
      selectedActivityType: selectedActivityType || '',
      totals: totals || {
        totalGrossExpenses: 0,
        totalInvestments: 0,
        interestDisallowed: 0,
        totalInterestAllowable: 0,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Interest restriction saved successfully',
      entries: result.entries || entries,
      computeMonthlyInterestRestriction: result.computeMonthlyInterestRestriction !== undefined 
        ? result.computeMonthlyInterestRestriction 
        : computeMonthlyInterestRestriction,
      interestLossSetOff: result.interestLossSetOff !== undefined 
        ? result.interestLossSetOff 
        : interestLossSetOff,
      selectedActivityType: result.selectedActivityType || selectedActivityType || '',
      totals: result.totals || totals,
    });
  } catch (error) {
    console.error('Upsert interest restriction error:', error);
    return ApiResponse.internalError(res, 'Failed to save interest restriction');
  }
};

/**
 * Delete interest restriction for a tax filing
 * @route DELETE /api/interest-restriction/:taxFilingId
 */
const deleteInterestRestriction = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const interestRestrictionRepo = new InterestRestrictionRepository();
    const deleted = await interestRestrictionRepo.deleteInterestRestrictionByTaxFilingId(taxFilingId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Interest restriction not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Interest restriction deleted successfully',
    });
  } catch (error) {
    console.error('Delete interest restriction error:', error);
    return ApiResponse.internalError(res, 'Failed to delete interest restriction');
  }
};

module.exports = {
  getInterestRestriction,
  upsertInterestRestriction,
  deleteInterestRestriction,
};

