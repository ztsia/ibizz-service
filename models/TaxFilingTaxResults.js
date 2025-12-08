const mongoose = require('mongoose');

const TaxFilingTaxResultsSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  // Tax calculation results
  taxResults: { type: mongoose.Schema.Types.Mixed },
  // Additional tax computation data
  computationData: { type: mongoose.Schema.Types.Mixed },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

TaxFilingTaxResultsSchema.index({ taxFilingId: 1 });

module.exports = mongoose.models.TaxFilingTaxResults || mongoose.model('TaxFilingTaxResults', TaxFilingTaxResultsSchema);

