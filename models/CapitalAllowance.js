const mongoose = require('mongoose');

const CapitalAllowanceAssetSchema = new mongoose.Schema({
  id: { type: String, required: true },
  
  // Basic Information
  description: { type: String },
  assetType: { type: String, required: true },
  yaAcquired: { type: Number },
  yearAcquired: { type: Number, required: true },
  dateAcquired: { type: String },
  usageType: { type: String, enum: ['non-commercial', 'commercial', 'undefined'], default: 'undefined' },
  condition: { type: String, enum: ['new', 'used', 'undefined'], default: 'undefined' },
  acquisitionCost: { type: Number, default: 0 },
  
  // Allowance Rates
  iaPercent: { type: Number, default: 20 },
  aaPercent: { type: Number, default: 14 },
  
  // Qualifying Cost
  qualifyingCost: { type: Number, default: 0 },
  qualifyingCostBf: { type: Number, default: 0 },
  qualifyingCostAddition: { type: Number, default: 0 },
  qualifyingCostCf: { type: Number, default: 0 },
  
  // Calculated Allowances
  ia: { type: Number, default: 0 },
  aa: { type: Number, default: 0 },
  
  // Residue Values
  residueValueBf: { type: Number, default: 0 },
  residueValueCf: { type: Number, default: 0 },
  
  // Balancing Allowance/Charge
  babc: { type: Number, default: 0 },
  
  // Claim Restrictions
  claimRestrictedPercent: { type: Number },
  claimRestrictedAmount: { type: Number },
  
  // Special Claims
  specialClaimType: { type: String, enum: ['rental-iba', 'iba', 'claim-ra', 'claim-ita', null], default: null },
  notionalAllowanceApplied: { type: Boolean, default: false },
  para71Sch3Applied: { type: Boolean, default: false },
  
  // HP Link (conditional)
  isHP: { type: Boolean, default: false },
  linkedFAId: { type: String },
  linkedHPId: { type: String },
  finance: { type: String },
  interestMethod: { type: String, enum: ['undefined', 'straight-line', 'sum-of-digit'], default: 'undefined' },
  purchasePrice: { type: Number, default: 0 },
  downPayment: { type: Number, default: 0 },
  financeCharges: { type: Number, default: 0 },
  loanPeriodMonth: { type: Number, default: 0 },
  monthlyPrincipal: { type: Number, default: 0 },
  monthlyInterest: { type: Number, default: 0 },
  monthlyInstallment: { type: Number, default: 0 },
  principalBalanceBf: { type: Number, default: 0 },
  interestBalanceBf: { type: Number, default: 0 },
  loanPeriodBalanceMonth: { type: Number, default: 0 },
  principalPaid: { type: Number, default: 0 },
  interestPaid: { type: Number, default: 0 },
  installmentPaidMonth: { type: Number, default: 0 },
  interestRebate: { type: Number, default: 0 },
  principalCf: { type: Number, default: 0 },
  interestCf: { type: Number, default: 0 },
  installmentCf: { type: Number, default: 0 },
  
  // Disposal
  disposalStatus: { type: String, enum: ['not-applicable', 'disposal', 'partial-disposal', 'written-off'], default: 'not-applicable' },
  costDisposal: { type: Number, default: 0 },
  disposalPrice: { type: Number, default: 0 },
  depreciationDeleted: { type: Number, default: 0 },
  disposalProfitLoss: { type: Number, default: 0 },
  
  // Control Transfers
  controlTransferIn: { type: Boolean, default: false },
  controlTransferOut: { type: Boolean, default: false },
  
  // Additional
  remarks: { type: String },
  
  // Legacy fields for backward compatibility (mapped from above)
  cost: { type: Number, default: 0 },
  allowanceRate: { type: Number, default: 20 },
  allowanceAmount: { type: Number, default: 0 },
  writtenDownValue: { type: Number, default: 0 },
}, { _id: false, strict: false }); // strict: false allows additional fields

// CA Settings Schema for storing settings with the CA document
const CapitalAllowanceSettingsSchema = new mongoose.Schema({
  unabsorbedCABF: { type: Number, default: 0 },
  aca: { type: Number, default: 0 },
  acaCF: { type: Number, default: 0 },
  manualACA: { type: Boolean, default: false },
  manualCA: { type: Boolean, default: false },
  manualCAEntry: {
    ia: { type: Number, default: 0 },
    aa: { type: Number, default: 0 },
    ba: { type: Number, default: 0 },
    bc: { type: Number, default: 0 },
    e12: { type: Number, default: 0 },
  },
}, { _id: false, strict: false });

const CapitalAllowanceSchema = new mongoose.Schema({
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
  settings: { type: CapitalAllowanceSettingsSchema, default: () => ({}) },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.CapitalAllowance || mongoose.model('CapitalAllowance', CapitalAllowanceSchema);

