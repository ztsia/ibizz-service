const mongoose = require('mongoose');
const ApprovedDonationZakatSecOtherRepository = require('../repositories/ApprovedDonationZakatSecOtherRepository');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get approved donation/zakat/sec other for a tax filing
 * @route GET /api/approved-donation-zakat-sec-other/:taxFilingId
 */
const getApprovedDonationZakatSecOther = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const repo = new ApprovedDonationZakatSecOtherRepository();
    const data = await repo.getByTaxFilingId(taxFilingId);

    if (!data) {
      return res.status(200).json({
        donations: {},
        expenses: {},
        zakatPaid: 0,
        foreignFund60G: 0,
        totals: {
          totalA11: 0,
          totalA12: 0,
          zakatEligible: 0,
        },
      });
    }

    return res.status(200).json({
      donations: data.donations || {},
      expenses: data.expenses || {},
      zakatPaid: data.zakatPaid || 0,
      foreignFund60G: data.foreignFund60G || 0,
      totals: data.totals || {
        totalA11: 0,
        totalA12: 0,
        zakatEligible: 0,
      },
    });
  } catch (error) {
    console.error('Get approved donation/zakat/sec other error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve approved donation/zakat/sec other');
  }
};

/**
 * Create or update approved donation/zakat/sec other for a tax filing
 * @route PUT /api/approved-donation-zakat-sec-other/:taxFilingId
 */
const upsertApprovedDonationZakatSecOther = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const { donations, expenses, zakatPaid, foreignFund60G, totals } = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const repo = new ApprovedDonationZakatSecOtherRepository();
    const result = await repo.upsertByTaxFilingId(taxFilingId, {
      donations,
      expenses,
      zakatPaid,
      foreignFund60G,
      totals,
    });

    return res.status(200).json({
      success: true,
      message: 'Approved donation/zakat/sec other saved successfully',
      donations: result.donations || donations,
      expenses: result.expenses || expenses,
      zakatPaid: result.zakatPaid || zakatPaid || 0,
      foreignFund60G: result.foreignFund60G || foreignFund60G || 0,
      totals: result.totals || totals,
    });
  } catch (error) {
    console.error('Upsert approved donation/zakat/sec other error:', error);
    return ApiResponse.internalError(res, 'Failed to save approved donation/zakat/sec other');
  }
};

module.exports = {
  getApprovedDonationZakatSecOther,
  upsertApprovedDonationZakatSecOther,
};

