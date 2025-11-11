import mongoose, { Schema, Document, Model } from 'mongoose';

type EncryptedPayloadLocal = {
  iv: string;
  tag: string;
  ciphertext: string;
};

export interface TaxFilingPayload {
  clientName: string;
  clientId: string;
  year: number;
  financials: Record<string, any>;
  notes?: string;
}

export interface TaxFilingDoc extends Document {
  clientId: string;
  year: number;
  version: number;
  payload: EncryptedPayloadLocal;
  createdAt: Date;
  updatedAt: Date;
}

const TaxFilingSchema = new Schema<TaxFilingDoc>(
  {
    clientId: { type: String, required: true, index: true },
    year: { type: Number, required: true, index: true },
    version: { type: Number, required: true, default: 1 },
    payload: {
      iv: { type: String, required: true },
      tag: { type: String, required: true },
      ciphertext: { type: String, required: true },
    },
  },
  { timestamps: true, versionKey: false },
);

TaxFilingSchema.index({ clientId: 1, year: 1 }, { unique: true });

export const TaxFiling: Model<TaxFilingDoc> =
  mongoose.models.TaxFiling ||
  mongoose.model<TaxFilingDoc>('TaxFiling', TaxFilingSchema);
