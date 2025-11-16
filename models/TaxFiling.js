import mongoose, { Schema } from 'mongoose';

const TaxFilingSchema = new Schema(
  {
    clientId: { type: String, required: true, index: true },
    status: {
      type: String,
      required: true,
      index: true,
      default: 'draft',
    },
    year: { type: Number, required: true, index: true },
    version: { type: Number, required: true, default: 1 },
    // Previously encrypted payload; now stored as plain JSON object
    payload: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false },
);

TaxFilingSchema.index({ clientId: 1, year: 1 }, { unique: true });

export const TaxFiling =
  mongoose.models.TaxFiling || mongoose.model('TaxFiling', TaxFilingSchema);


