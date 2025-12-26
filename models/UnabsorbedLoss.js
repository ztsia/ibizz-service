const mongoose = require('mongoose');

/**
 * Unabsorbed Loss Entry Schema
 * Tracks business losses carried forward under Section 44(5F)
 * Each entry represents losses from a specific year of assessment
 */
const unabsorbedLossEntrySchema = new mongoose.Schema(
  {
    // YA in Which Loss is Incurred (e.g., "2018 & before", 2019, 2020, etc.)
    yearOfAssessment: { type: mongoose.Schema.Types.Mixed, required: true },
    // Display label for the year
    yearLabel: { type: String, required: true },
    // Unabsorbed Losses b/f (RM)
    unabsorbedLossesBf: { type: Number, default: 0, min: 0 },
    // Current Year Losses (RM) - only applicable for current year row
    currentYearLosses: { type: Number, default: 0, min: 0 },
    // Accumulated Amount Absorbed (RM)
    accumulatedAmountAbsorbed: { type: Number, default: 0, min: 0 },
    // Disregarded During The Year (RM)
    disregardedDuringYear: { type: Number, default: 0, min: 0 },
    // Flag to indicate if this is a historical entry (manually entered for past years)
    isHistorical: { type: Boolean, default: false },
  },
  { _id: false }
);

/**
 * Main Unabsorbed Loss Document Schema
 * One document per tax filing, containing all loss entries
 */
const unabsorbedLossSchema = new mongoose.Schema(
  {
    taxFilingId: { type: mongoose.Schema.Types.ObjectId, ref: 'TaxFiling', required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    // Tax year for this record
    taxYear: { type: Number, required: true },
    // Array of loss entries for each year
    entries: [unabsorbedLossEntrySchema],
    // Totals (can be calculated but stored for quick access)
    totals: {
      totalUnabsorbedLossesBf: { type: Number, default: 0 },
      totalCurrentYearLosses: { type: Number, default: 0 },
      totalAccumulatedAbsorbed: { type: Number, default: 0 },
      totalDisregarded: { type: Number, default: 0 },
      totalUnabsorbedLossesCf: { type: Number, default: 0 },
    },
    // Metadata
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
    notes: { type: String },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for query performance
unabsorbedLossSchema.index({ taxFilingId: 1 }, { unique: true });
unabsorbedLossSchema.index({ clientId: 1 });
unabsorbedLossSchema.index({ taxYear: 1 });
unabsorbedLossSchema.index({ clientId: 1, taxYear: 1 });

// Virtual for calculating totals from entries
unabsorbedLossSchema.virtual('calculatedTotals').get(function () {
  if (!this.entries || this.entries.length === 0) {
    return {
      totalUnabsorbedLossesBf: 0,
      totalCurrentYearLosses: 0,
      totalAccumulatedAbsorbed: 0,
      totalDisregarded: 0,
      totalUnabsorbedLossesCf: 0,
    };
  }

  return this.entries.reduce(
    (acc, entry) => {
      const unabsorbedLossesCf =
        (entry.unabsorbedLossesBf || 0) +
        (entry.currentYearLosses || 0) -
        (entry.accumulatedAmountAbsorbed || 0) -
        (entry.disregardedDuringYear || 0);

      return {
        totalUnabsorbedLossesBf: acc.totalUnabsorbedLossesBf + (entry.unabsorbedLossesBf || 0),
        totalCurrentYearLosses: acc.totalCurrentYearLosses + (entry.currentYearLosses || 0),
        totalAccumulatedAbsorbed: acc.totalAccumulatedAbsorbed + (entry.accumulatedAmountAbsorbed || 0),
        totalDisregarded: acc.totalDisregarded + (entry.disregardedDuringYear || 0),
        totalUnabsorbedLossesCf: acc.totalUnabsorbedLossesCf + unabsorbedLossesCf,
      };
    },
    {
      totalUnabsorbedLossesBf: 0,
      totalCurrentYearLosses: 0,
      totalAccumulatedAbsorbed: 0,
      totalDisregarded: 0,
      totalUnabsorbedLossesCf: 0,
    }
  );
});

// Virtual for entries with calculated fields
unabsorbedLossSchema.virtual('entriesWithCalculations').get(function () {
  if (!this.entries) return [];

  return this.entries.map((entry) => {
    const baseYear = entry.yearOfAssessment === '2018 & before' ? 2018 : Number(entry.yearOfAssessment);
    const unabsorbedLossesCf =
      (entry.unabsorbedLossesBf || 0) +
      (entry.currentYearLosses || 0) -
      (entry.accumulatedAmountAbsorbed || 0) -
      (entry.disregardedDuringYear || 0);

    return {
      ...entry.toObject(),
      unabsorbedLossesCf,
      lastYACanBeUtilised: baseYear + 10,
      lossesDisregardedInYA: baseYear + 11,
    };
  });
});

// Pre-save hook to calculate and store totals
unabsorbedLossSchema.pre('save', function (next) {
  if (this.entries && this.entries.length > 0) {
    this.totals = this.entries.reduce(
      (acc, entry) => {
        const unabsorbedLossesCf =
          (entry.unabsorbedLossesBf || 0) +
          (entry.currentYearLosses || 0) -
          (entry.accumulatedAmountAbsorbed || 0) -
          (entry.disregardedDuringYear || 0);

        return {
          totalUnabsorbedLossesBf: acc.totalUnabsorbedLossesBf + (entry.unabsorbedLossesBf || 0),
          totalCurrentYearLosses: acc.totalCurrentYearLosses + (entry.currentYearLosses || 0),
          totalAccumulatedAbsorbed: acc.totalAccumulatedAbsorbed + (entry.accumulatedAmountAbsorbed || 0),
          totalDisregarded: acc.totalDisregarded + (entry.disregardedDuringYear || 0),
          totalUnabsorbedLossesCf: acc.totalUnabsorbedLossesCf + unabsorbedLossesCf,
        };
      },
      {
        totalUnabsorbedLossesBf: 0,
        totalCurrentYearLosses: 0,
        totalAccumulatedAbsorbed: 0,
        totalDisregarded: 0,
        totalUnabsorbedLossesCf: 0,
      }
    );
  }
  next();
});

// Pre-populate related refs on find
unabsorbedLossSchema.pre(/^find/, function (next) {
  this.populate({ path: 'taxFilingId', select: 'taxYear filingType filingStatus' })
    .populate({ path: 'clientId', select: 'name contactEmail companyRegistrationNumber' })
    .populate({ path: 'companyId', select: 'companyName taxNumber registrationNumber' });
  next();
});

module.exports = mongoose.model('UnabsorbedLoss', unabsorbedLossSchema);




