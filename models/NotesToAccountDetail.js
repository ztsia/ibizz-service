const mongoose = require('mongoose');

const NotesToAccountDetailSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NotesToAccount',
      required: true,
      index: true,
    },
    // Alias for parentId to make aggregation easier for other models
    notesToAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NotesToAccount',
      required: true,
      index: true,
    },
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      index: true,
    },
    // Note detail fields
    date: { type: String },
    payee: { type: String },
    s390: { type: Boolean, default: false },
    s60f: { type: Boolean, default: false },
    absorb: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    description: { type: String },
    // Sequence for ordering within parent
    sequence: { type: Number, default: 0 },
    // Metadata
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for query performance
NotesToAccountDetailSchema.index({ parentId: 1, sequence: 1 });
NotesToAccountDetailSchema.index({ notesToAccountId: 1, sequence: 1 });
NotesToAccountDetailSchema.index({ taxFilingId: 1, sequence: 1 });
NotesToAccountDetailSchema.index({ taxFilingId: 1, notesToAccountId: 1 });
NotesToAccountDetailSchema.index({ taxFilingId: 1, createdAt: -1 });
// Text search indexes
NotesToAccountDetailSchema.index({ payee: 'text', description: 'text' });

// Pre-save hook to ensure notesToAccountId is always set to parentId
NotesToAccountDetailSchema.pre('save', function (next) {
  if (this.parentId) {
    this.notesToAccountId = this.parentId;
  }
  next();
});

module.exports = mongoose.models.NotesToAccountDetail || mongoose.model('NotesToAccountDetail', NotesToAccountDetailSchema);

