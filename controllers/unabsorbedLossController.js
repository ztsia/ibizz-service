const mongoose = require('mongoose');
const TaxFiling = require('../models/TaxFiling');
const UnabsorbedLoss = require('../models/UnabsorbedLoss');
const ApiResponse = require('../utils/apiResponse');

/**
 * Helper function to generate default year entries based on tax year
 * @param {number} taxYear - The current tax year
 * @returns {Array} Array of default loss entries
 */
const generateDefaultEntries = (taxYear) => {
  const entries = [];

  // Always start with "2018 & before" if we haven't passed 2029
  // After 2029, the 2018 losses expire (10 year limit)
  if (taxYear <= 2028) {
    entries.push({
      yearOfAssessment: '2018 & before',
      yearLabel: '2018 & before',
      unabsorbedLossesBf: 0,
      currentYearLosses: 0,
      accumulatedAmountAbsorbed: 0,
      disregardedDuringYear: 0,
      isHistorical: true,
    });
  }

  // Add individual years from 2019 up to previous year (max 10 years total)
  for (let year = 2019; year < taxYear; year++) {
    // Check if this year's losses have expired (more than 10 years)
    if (taxYear - year > 10) continue;

    entries.push({
      yearOfAssessment: year,
      yearLabel: String(year),
      unabsorbedLossesBf: 0,
      currentYearLosses: 0,
      accumulatedAmountAbsorbed: 0,
      disregardedDuringYear: 0,
      isHistorical: year < taxYear,
    });
  }

  // Add current year row for new losses
  entries.push({
    yearOfAssessment: taxYear,
    yearLabel: String(taxYear),
    unabsorbedLossesBf: 0,
    currentYearLosses: 0,
    accumulatedAmountAbsorbed: 0,
    disregardedDuringYear: 0,
    isHistorical: false,
  });

  return entries;
};

/**
 * Create or update unabsorbed loss record
 * @route POST /api/unabsorbed-loss
 */
const createOrUpdate = async (req, res) => {
  try {
    const { taxFilingId, clientId, companyId, entries, notes } = req.body;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    // Validate taxFilingId
    const isValidObjectId = (v) => {
      try {
        return new mongoose.Types.ObjectId(v) && String(new mongoose.Types.ObjectId(v)) === String(v);
      } catch {
        return false;
      }
    };

    if (!isValidObjectId(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Invalid taxFilingId format' }]);
    }

    // Get tax year from TaxFiling
    let taxYear;
    let resolvedClientId = clientId;
    try {
      const filing = await TaxFiling.findById(taxFilingId).select('taxYear clientId');
      if (!filing) {
        return ApiResponse.notFound(res, 'TaxFiling not found');
      }
      taxYear = filing.taxYear;
      if (!resolvedClientId) {
        resolvedClientId = filing.clientId;
      }
    } catch (e) {
      console.error('TaxFiling lookup error:', e);
      return ApiResponse.internalError(res, 'Failed to lookup tax filing');
    }

    if (!resolvedClientId) {
      return ApiResponse.validationError(res, [{ msg: 'clientId is required' }]);
    }

    // Check if record exists
    let doc = await UnabsorbedLoss.findOne({ taxFilingId: new mongoose.Types.ObjectId(taxFilingId) });

    if (doc) {
      // Update existing record
      doc.entries = entries || doc.entries;
      doc.notes = notes !== undefined ? notes : doc.notes;
      doc.updatedBy = req.user?.id;
      await doc.save();

      return ApiResponse.success(res, doc, 'Unabsorbed loss record updated');
    } else {
      // Create new record with default entries if none provided
      const defaultEntries = generateDefaultEntries(taxYear);
      const mergedEntries = entries || defaultEntries;

      doc = await UnabsorbedLoss.create({
        taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
        clientId: new mongoose.Types.ObjectId(resolvedClientId),
        companyId: companyId ? new mongoose.Types.ObjectId(companyId) : undefined,
        taxYear,
        entries: mergedEntries,
        notes,
        createdBy: req.user?.id,
      });

      return ApiResponse.created(res, doc, 'Unabsorbed loss record created');
    }
  } catch (error) {
    console.error('Create/Update UnabsorbedLoss error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

/**
 * Get unabsorbed loss record by tax filing ID
 * @route GET /api/unabsorbed-loss
 */
const getByTaxFiling = async (req, res) => {
  try {
    const { taxFilingId } = req.query;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    const doc = await UnabsorbedLoss.findOne({ taxFilingId: new mongoose.Types.ObjectId(taxFilingId) });

    if (!doc) {
      // Return empty structure with default entries
      let taxYear = new Date().getFullYear();
      try {
        const filing = await TaxFiling.findById(taxFilingId).select('taxYear');
        if (filing) taxYear = filing.taxYear;
      } catch (e) {
        console.error('TaxFiling lookup error:', e);
      }

      const defaultEntries = generateDefaultEntries(taxYear);
      return ApiResponse.success(
        res,
        {
          taxFilingId,
          taxYear,
          entries: defaultEntries,
          entriesWithCalculations: defaultEntries.map((entry) => {
            const baseYear = entry.yearOfAssessment === '2018 & before' ? 2018 : Number(entry.yearOfAssessment);
            return {
              ...entry,
              unabsorbedLossesCf: 0,
              lastYACanBeUtilised: baseYear + 10,
              lossesDisregardedInYA: baseYear + 11,
            };
          }),
          totals: {
            totalUnabsorbedLossesBf: 0,
            totalCurrentYearLosses: 0,
            totalAccumulatedAbsorbed: 0,
            totalDisregarded: 0,
            totalUnabsorbedLossesCf: 0,
          },
          isNew: true,
        },
        'Default unabsorbed loss structure'
      );
    }

    return ApiResponse.success(res, doc, 'Unabsorbed loss record retrieved');
  } catch (error) {
    console.error('Get UnabsorbedLoss error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

/**
 * Get unabsorbed loss records by client ID
 * @route GET /api/unabsorbed-loss/client/:clientId
 */
const getByClient = async (req, res) => {
  try {
    const { clientId } = req.params;
    const { limit = 10, page = 1 } = req.query;

    if (!clientId) {
      return ApiResponse.validationError(res, [{ msg: 'clientId is required' }]);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const docs = await UnabsorbedLoss.find({ clientId: new mongoose.Types.ObjectId(clientId) })
      .sort({ taxYear: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await UnabsorbedLoss.countDocuments({ clientId: new mongoose.Types.ObjectId(clientId) });

    return ApiResponse.success(
      res,
      {
        records: docs,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
      'Unabsorbed loss records retrieved'
    );
  } catch (error) {
    console.error('Get UnabsorbedLoss by client error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

/**
 * Update a specific entry within the unabsorbed loss record
 * @route PUT /api/unabsorbed-loss/entry
 */
const updateEntry = async (req, res) => {
  try {
    const { taxFilingId, yearOfAssessment, updates } = req.body;

    if (!taxFilingId || yearOfAssessment === undefined || !updates) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId, yearOfAssessment, and updates are required' }]);
    }

    const doc = await UnabsorbedLoss.findOne({ taxFilingId: new mongoose.Types.ObjectId(taxFilingId) });

    if (!doc) {
      return ApiResponse.notFound(res, 'Unabsorbed loss record not found');
    }

    // Find and update the specific entry
    const entryIndex = doc.entries.findIndex((e) => String(e.yearOfAssessment) === String(yearOfAssessment));

    if (entryIndex === -1) {
      return ApiResponse.notFound(res, 'Entry not found for the specified year');
    }

    // Update the entry fields
    Object.keys(updates).forEach((key) => {
      if (key !== 'yearOfAssessment' && key !== 'yearLabel') {
        doc.entries[entryIndex][key] = updates[key];
      }
    });

    doc.updatedBy = req.user?.id;
    await doc.save();

    return ApiResponse.success(res, doc, 'Entry updated successfully');
  } catch (error) {
    console.error('Update entry error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

/**
 * Delete unabsorbed loss record
 * @route DELETE /api/unabsorbed-loss/:id
 */
const remove = async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await UnabsorbedLoss.findByIdAndDelete(id);

    if (!doc) {
      return ApiResponse.notFound(res, 'Unabsorbed loss record not found');
    }

    return ApiResponse.success(res, null, 'Unabsorbed loss record deleted');
  } catch (error) {
    console.error('Delete UnabsorbedLoss error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

/**
 * Get unabsorbed loss history for carry forward
 * Returns the c/f amounts from previous year to use as b/f for current year
 * @route GET /api/unabsorbed-loss/carry-forward
 */
const getCarryForward = async (req, res) => {
  try {
    const { clientId, currentTaxYear } = req.query;

    if (!clientId || !currentTaxYear) {
      return ApiResponse.validationError(res, [{ msg: 'clientId and currentTaxYear are required' }]);
    }

    const previousYear = parseInt(currentTaxYear) - 1;

    // Find the previous year's record
    const previousDoc = await UnabsorbedLoss.findOne({
      clientId: new mongoose.Types.ObjectId(clientId),
      taxYear: previousYear,
    });

    if (!previousDoc) {
      return ApiResponse.success(
        res,
        {
          hasPreviousYear: false,
          previousYear,
          carryForwardEntries: [],
        },
        'No previous year record found'
      );
    }

    // Calculate c/f amounts for each entry
    const carryForwardEntries = previousDoc.entries
      .map((entry) => {
        const unabsorbedLossesCf =
          (entry.unabsorbedLossesBf || 0) +
          (entry.currentYearLosses || 0) -
          (entry.accumulatedAmountAbsorbed || 0) -
          (entry.disregardedDuringYear || 0);

        // Only carry forward if there's a balance
        if (unabsorbedLossesCf <= 0) return null;

        const baseYear = entry.yearOfAssessment === '2018 & before' ? 2018 : Number(entry.yearOfAssessment);

        // Check if the loss has expired (10 year limit)
        if (parseInt(currentTaxYear) - baseYear > 10) return null;

        return {
          yearOfAssessment: entry.yearOfAssessment,
          yearLabel: entry.yearLabel,
          unabsorbedLossesBf: unabsorbedLossesCf, // Previous c/f becomes current b/f
          lastYACanBeUtilised: baseYear + 10,
          lossesDisregardedInYA: baseYear + 11,
        };
      })
      .filter(Boolean);

    return ApiResponse.success(
      res,
      {
        hasPreviousYear: true,
        previousYear,
        carryForwardEntries,
        totalCarryForward: carryForwardEntries.reduce((sum, e) => sum + e.unabsorbedLossesBf, 0),
      },
      'Carry forward amounts retrieved'
    );
  } catch (error) {
    console.error('Get carry forward error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

/**
 * Initialize unabsorbed loss record with carry forward from previous year
 * @route POST /api/unabsorbed-loss/initialize
 */
const initialize = async (req, res) => {
  try {
    const { taxFilingId, clientId, companyId, applyCarryForward = true } = req.body;

    if (!taxFilingId) {
      return ApiResponse.validationError(res, [{ msg: 'taxFilingId is required' }]);
    }

    // Check if record already exists
    const existing = await UnabsorbedLoss.findOne({ taxFilingId: new mongoose.Types.ObjectId(taxFilingId) });
    if (existing) {
      return ApiResponse.success(res, existing, 'Record already exists');
    }

    // Get tax year from TaxFiling
    let taxYear;
    let resolvedClientId = clientId;
    try {
      const filing = await TaxFiling.findById(taxFilingId).select('taxYear clientId');
      if (!filing) {
        return ApiResponse.notFound(res, 'TaxFiling not found');
      }
      taxYear = filing.taxYear;
      if (!resolvedClientId) {
        resolvedClientId = filing.clientId;
      }
    } catch (e) {
      console.error('TaxFiling lookup error:', e);
      return ApiResponse.internalError(res, 'Failed to lookup tax filing');
    }

    // Generate default entries
    let entries = generateDefaultEntries(taxYear);

    // Apply carry forward from previous year if requested
    if (applyCarryForward && resolvedClientId) {
      const previousYear = taxYear - 1;
      const previousDoc = await UnabsorbedLoss.findOne({
        clientId: new mongoose.Types.ObjectId(resolvedClientId),
        taxYear: previousYear,
      });

      if (previousDoc) {
        // Map previous year's c/f to current year's b/f
        entries = entries.map((entry) => {
          const prevEntry = previousDoc.entries.find(
            (pe) => String(pe.yearOfAssessment) === String(entry.yearOfAssessment)
          );

          if (prevEntry) {
            const prevCf =
              (prevEntry.unabsorbedLossesBf || 0) +
              (prevEntry.currentYearLosses || 0) -
              (prevEntry.accumulatedAmountAbsorbed || 0) -
              (prevEntry.disregardedDuringYear || 0);

            return {
              ...entry,
              unabsorbedLossesBf: Math.max(0, prevCf),
              // Carry forward accumulated absorbed
              accumulatedAmountAbsorbed: prevEntry.accumulatedAmountAbsorbed || 0,
            };
          }

          return entry;
        });
      }
    }

    // Create the record
    const doc = await UnabsorbedLoss.create({
      taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
      clientId: new mongoose.Types.ObjectId(resolvedClientId),
      companyId: companyId ? new mongoose.Types.ObjectId(companyId) : undefined,
      taxYear,
      entries,
      createdBy: req.user?.id,
    });

    return ApiResponse.created(res, doc, 'Unabsorbed loss record initialized');
  } catch (error) {
    console.error('Initialize UnabsorbedLoss error:', error);
    return ApiResponse.internalError(res, 'Internal server error');
  }
};

module.exports = {
  createOrUpdate,
  getByTaxFiling,
  getByClient,
  updateEntry,
  remove,
  getCarryForward,
  initialize,
};




