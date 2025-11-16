import mongoose from 'mongoose';

const DividendIncomeItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    nameOfCorporation: { type: String },
    warrantNo: { type: String },
    date: { type: String },
    yearEndDate: { type: String },
    gross: { type: Number },
    taxRate: { type: Number },
    taxAtSource: { type: Number },
    net: { type: Number },
    regrossRate: { type: Number },
    reitTaxable: { type: Boolean },
    singleTierDividend: { type: Boolean },
  },
  { _id: false },
);

const TaxFilingDividendsSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    items: { type: [DividendIncomeItemSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const TaxFilingDividends = mongoose.model(
  'TaxFilingDividends',
  TaxFilingDividendsSchema,
);


