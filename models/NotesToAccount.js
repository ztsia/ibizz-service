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

const NotesToAccountSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      index: true,
    },
    itemIdOrKey: {
      type: String,
      required: true,
      index: true,
    },
    // Note details
    date: { type: String },
    payee: { type: String },
    s390: { type: Boolean, default: false },
    s60f: { type: Boolean, default: false },
    absorb: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    description: { type: String },
    deductionItems: { type: [DeductionItemSchema], default: [] },
    linkedItem: {
      id: { type: String },
      description: { type: String },
      amount: { type: Number },
      type: { type: String },
    },
    // Sequence for ordering
    sequence: { type: Number, default: 0 },
    // Metadata
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for query performance
NotesToAccountSchema.index({ taxFilingId: 1, itemIdOrKey: 1 });
NotesToAccountSchema.index({ taxFilingId: 1, sequence: 1 });
NotesToAccountSchema.index({ taxFilingId: 1, createdAt: -1 });
// Text search indexes
NotesToAccountSchema.index({ payee: 'text', description: 'text' });

module.exports = mongoose.models.NotesToAccount || mongoose.model('NotesToAccount', NotesToAccountSchema);

