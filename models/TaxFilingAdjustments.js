import mongoose from 'mongoose';

const DeductionItemSchema = new mongoose.Schema(
  {
    description: { type: String },
    amount: { type: Number },
    type: {
      type: String,
      enum: ['disallowable', 'claimable'],
    },
    section: { type: String },
    editable: { type: Boolean },
  },
  { _id: false },
);

const TaxFilingAdjustmentsSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    disallowableExpenses: { type: [DeductionItemSchema], default: [] },
    claimOnDeduction: { type: [DeductionItemSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const TaxFilingAdjustments = mongoose.model(
  'TaxFilingAdjustments',
  TaxFilingAdjustmentsSchema,
);


