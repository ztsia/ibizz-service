import mongoose from 'mongoose';

const FinancialItemSchema = new mongoose.Schema(
  {
    itemId: { type: String },
    description: { type: String },
    amount: { type: Number },
    sheetSource: { type: String },
    type: { type: String },
    statementType: {
      type: String,
      enum: ['balance-sheet', 'profit-loss'],
      required: true,
    },
    editable: { type: Boolean },
  },
  { _id: false },
);

const TaxFillingFinancialItemSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    items: { type: [FinancialItemSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const TaxFillingFinancialItem = mongoose.model(
  'TaxFillingFinancialItem',
  TaxFillingFinancialItemSchema,
);



