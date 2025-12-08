const mongoose = require('mongoose');

// Schema for review status entry
const ReviewStatusEntrySchema = new mongoose.Schema({
  key: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending', 'reviewed', 'approved', 'rejected'],
    default: 'pending',
  },
  reviewedAt: { type: Date },
  reviewedBy: { type: String },
  notes: { type: String },
}, { _id: false });

const TaxFilingReviewStatusesSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  // Review statuses stored as array of key-value pairs
  statuses: { type: [ReviewStatusEntrySchema], default: [] },
  // Also support Map format for backward compatibility
  statusesMap: { type: Map, of: String, default: {} },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

TaxFilingReviewStatusesSchema.index({ taxFilingId: 1 });

module.exports = mongoose.models.TaxFilingReviewStatuses || mongoose.model('TaxFilingReviewStatuses', TaxFilingReviewStatusesSchema);

