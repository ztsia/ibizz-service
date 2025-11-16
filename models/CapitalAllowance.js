import mongoose from 'mongoose';

const CapitalAllowanceAssetSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    description: { type: String, required: true },
    assetType: { type: String, required: true },
    yearAcquired: { type: Number, required: true },
    dateAcquired: { type: String },
    cost: { type: Number, required: true, default: 0 },
    allowanceRate: { type: Number, required: true, default: 20 },
    allowanceAmount: { type: Number, required: true, default: 0 },
    writtenDownValue: { type: Number, required: true, default: 0 },
    remarks: { type: String },
  },
  { _id: false },
);

const CapitalAllowanceSchema = new mongoose.Schema(
  {
    taxFilingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    assets: { type: [CapitalAllowanceAssetSchema], default: [] },
    totals: {
      totalCost: { type: Number, default: 0 },
      totalAllowance: { type: Number, default: 0 },
      totalWDV: { type: Number, default: 0 },
      totalAssets: { type: Number, default: 0 },
    },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const CapitalAllowance =
  mongoose.models.CapitalAllowance ||
  mongoose.model('CapitalAllowance', CapitalAllowanceSchema);

