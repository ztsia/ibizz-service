const mongoose = require('mongoose');

const TaxFilingDocumentSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    index: true,
  },
  name: { type: String, required: true },
  size: { type: Number, required: true },
  type: { type: String, required: true },
  url: { type: String },
  uploadedAt: { type: Date, default: Date.now },
  uploadedBy: { type: String },
  metadata: { type: mongoose.Schema.Types.Mixed },
  status: {
    type: String,
    enum: ['uploading', 'uploaded', 'processing', 'processed', 'error'],
    default: 'uploaded',
  },
}, { timestamps: true });

TaxFilingDocumentSchema.index({ taxFilingId: 1, uploadedAt: -1 });

module.exports = mongoose.models.TaxFilingDocument || mongoose.model('TaxFilingDocument', TaxFilingDocumentSchema);

