const mongoose = require('mongoose');

const TaxFilingManualEntrySchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  // Manual entry data for balance sheet and income statement
  manualEntryData: { type: mongoose.Schema.Types.Mixed },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

TaxFilingManualEntrySchema.index({ taxFilingId: 1 });

module.exports = mongoose.models.TaxFilingManualEntry || mongoose.model('TaxFilingManualEntry', TaxFilingManualEntrySchema);

