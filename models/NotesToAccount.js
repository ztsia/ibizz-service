const mongoose = require('mongoose');

const NotesToAccountSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      index: true,
    },
    // Linked item information (shared across all detail items)
    // For standalone notes, description contains the standalone name
    linkedItem: {
      id: { type: String, required: true, index: true },
      description: { type: String, required: true },
      amount: { type: Number },
      type: { type: String },
    },
    // Summary fields (calculated from detail items)
    totalS390: { type: Number, default: 0 },
    totalS60F: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    notesCount: { type: Number, default: 0 },
    // Sequence for ordering items within tax filing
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

// Unique index to ensure one parent per linkedItem.id per taxFilingId
NotesToAccountSchema.index({ taxFilingId: 1, 'linkedItem.id': 1 }, { unique: true });
NotesToAccountSchema.index({ taxFilingId: 1, sequence: 1 });
NotesToAccountSchema.index({ taxFilingId: 1, createdAt: -1 });

module.exports = mongoose.models.NotesToAccount || mongoose.model('NotesToAccount', NotesToAccountSchema);

