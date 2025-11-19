import mongoose from 'mongoose';

const MonthlyAmountSchema = new mongoose.Schema(
  {
    month: { type: String, required: true },
    amount: { type: Number, required: true, default: 0 },
    totalAssetsBorrowing: { type: Number },
    totalLiabilities: { type: Number },
    totalInterestExpenses: { type: Number },
  },
  { _id: false },
);

const InterestEntrySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, required: true },
    subType: { type: String },
    assetDescription: { type: String },
    description: { type: String, required: true },
    amount: { type: Number },
    monthlyAmounts: { type: [MonthlyAmountSchema], default: [] },
    computationMethod: { type: String },
    entryType: {
      type: String,
      enum: ['Interest Expense', 'Monthly Interest', 'Yearly Interest'],
      required: true,
    },
    dateAdded: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const InterestRestrictionSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    entries: { type: [InterestEntrySchema], default: [] },
    computeMonthlyInterestRestriction: { type: Boolean, default: false },
    interestLossSetOff: { type: Boolean, default: false },
    selectedActivityType: { type: String, enum: ['monthly', 'yearly', ''], default: '' },
    totals: {
      totalGrossExpenses: { type: Number, default: 0 },
      totalInvestments: { type: Number, default: 0 },
      interestDisallowed: { type: Number, default: 0 },
      totalInterestAllowable: { type: Number, default: 0 },
    },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const InterestRestriction =
  mongoose.models.InterestRestriction ||
  mongoose.model('InterestRestriction', InterestRestrictionSchema);

