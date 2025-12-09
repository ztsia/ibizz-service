const mongoose = require('mongoose');

const DeductionItemSchema = new mongoose.Schema({
  description: { type: String },
  amount: { type: Number },
  type: {
    type: String,
    enum: ['disallowable', 'claimable'],
  },
  section: { type: String },
  editable: { type: Boolean },
}, { _id: false });

const TaxFilingAdjustmentsSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  // Adjustment notes (stored as Map or array)
  adjustmentNotes: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
  // Adjustments and claims data
  adjustmentsClaimsData: { type: mongoose.Schema.Types.Mixed },
  // Group relief items
  groupReliefItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
  // Legacy fields for backward compatibility
  disallowableExpenses: { type: [DeductionItemSchema], default: [] },
  claimOnDeduction: { type: [DeductionItemSchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.TaxFilingAdjustments || mongoose.model('TaxFilingAdjustments', TaxFilingAdjustmentsSchema);

