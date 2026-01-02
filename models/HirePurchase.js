const mongoose = require('mongoose');

const HirePurchaseSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    index: true,
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: false, // Made optional to support manual entry without client lookup
    index: true,
  },
  // Custom ID for frontend compatibility (e.g., hp_1234567890_abc123)
  customId: { type: String, index: true, sparse: true },
  // Basic Information
  description: { type: String, required: false, default: '' },
  assetType: { type: String, required: false, default: 'Motor Vehicle' },
  yearAcquired: { type: Number, required: false, default: () => new Date().getFullYear() },
  dateAcquired: { type: String },
  acquisitionCost: { type: Number, default: 0 },
  remarks: { type: String },
  
  // Financing Information
  financingBank: { type: String },
  interestMethod: { type: String, default: 'undefined' },
  purchasePrice: { type: Number, default: 0 },
  downPayment: { type: Number, default: 0 },
  financeCharges: { type: Number, default: 0 },
  loanPeriodMonths: { type: Number, default: 60 },
  
  // Monthly Payments
  monthlyPrincipal: { type: Number, default: 0 },
  monthlyInterest: { type: Number, default: 0 },
  monthlyInstallment: { type: Number, default: 0 }, // Calculated
  
  // Balances B/F
  principalBalanceBF: { type: Number, default: 0 },
  interestBalanceBF: { type: Number, default: 0 },
  loanPeriodBalance: { type: Number, default: 0 },
  
  // Payments This Year
  principalPaid: { type: Number, default: 0 },
  interestPaid: { type: Number, default: 0 },
  installmentPaid: { type: Number, default: 0 },
  interestRebate: { type: Number, default: 0 },
  
  // Calculated Balances C/F
  principalCF: { type: Number, default: 0 }, // Calculated
  interestCF: { type: Number, default: 0 }, // Calculated
  installmentCF: { type: Number, default: 0 }, // Calculated
  
  // CA Link
  claimCA: { type: Boolean, default: false },
  usageType: { type: String, default: 'undefined' },
  condition: { type: String, default: 'undefined' },
  qualifyingCost: { type: Number, default: 0 },
  iaPercentage: { type: Number, default: 20 },
  aaPercentage: { type: Number, default: 20 },
  qualifyingCostBF: { type: Number, default: 0 },
  qualifyingCostAddition: { type: Number, default: 0 },
  residueValueBF: { type: Number, default: 0 },
  claimRestrictedPercentage: { type: Number, default: 0 },
  customRestrictedPercentage: { type: Number, default: 0 },
  claimRestrictedAmount: { type: Number, default: 0 },
  specialClaimType: { type: String, default: 'none' },
  notionalAllowanceApplied: { type: Boolean, default: false },
  para71Sch3Applied: { type: Boolean, default: false },
  caRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'CapitalAllowance' },
  
  // Disposal
  disposalStatus: { type: String, default: 'not-applicable' },
  costDisposal: { type: Number, default: 0 },
  disposalPrice: { type: Number, default: 0 },
  depreciationDeleted: { type: Number, default: 0 },
  controlTransferIn: { type: Boolean, default: false },
  controlTransferOut: { type: Boolean, default: false },
  
  // Link to Fixed Asset (using String to support custom IDs like fa_xxx)
  fixedAssetId: { type: String },
  
  // Source tracking
  source: { type: String, enum: ['manual', 'ai-extraction', 'upload'], default: 'manual' },
  extractionMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Indexes
HirePurchaseSchema.index({ taxFilingId: 1, assetType: 1 });
HirePurchaseSchema.index({ clientId: 1 });
HirePurchaseSchema.index({ financingBank: 1 });
HirePurchaseSchema.index({ claimCA: 1 });

module.exports = mongoose.models.HirePurchase || mongoose.model('HirePurchase', HirePurchaseSchema);

