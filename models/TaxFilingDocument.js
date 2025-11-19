import mongoose, { Schema } from 'mongoose';

const TaxFilingDocumentSchema = new Schema(
  {
    taxFilingId: {
      type: Schema.Types.ObjectId,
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
    metadata: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: ['uploading', 'uploaded', 'processing', 'processed', 'error'],
      default: 'uploaded',
    },
  },
  { timestamps: true },
);

TaxFilingDocumentSchema.index({ taxFilingId: 1, uploadedAt: -1 });

export const TaxFilingDocument =
  mongoose.models.TaxFilingDocument ||
  mongoose.model('TaxFilingDocument', TaxFilingDocumentSchema);

