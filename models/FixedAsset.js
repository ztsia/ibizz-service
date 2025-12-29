const mongoose = require('mongoose');

const FixedAssetSchema = new mongoose.Schema({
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
  // Custom ID for frontend compatibility (e.g., fa_1234567890_abc123)
  customId: { type: String, index: true, sparse: true },
  // Basic Information
  description: { type: String, required: false, default: '' },
  assetType: { type: String, required: false, default: 'Plant & Machinery' },
  yearAcquired: { type: Number, required: false, default: () => new Date().getFullYear() },
  dateAcquired: { type: String },
  depreciationRate: { type: Number, default: 20 },
  remarks: { type: String },
  
  // Cost Information
  costBF: { type: Number, default: 0 },
  costAddition: { type: Number, default: 0 },
  costDisposal: { type: Number, default: 0 },
  costCF: { type: Number, default: 0 }, // Calculated
  
  // Depreciation Information
  depreciationBF: { type: Number, default: 0 },
  depreciationCharged: { type: Number, default: 0 },
  depreciationDeleted: { type: Number, default: 0 },
  depreciationCF: { type: Number, default: 0 }, // Calculated
  
  // Net Book Value
  nbvCF: { type: Number, default: 0 }, // Calculated
  
  // HP Link
  isHP: { type: Boolean, default: false },
  hpRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'HirePurchase' },
  
  // CA Link
  claimCA: { type: Boolean, default: false },
  caRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'CapitalAllowance' },
  
  // Disposal
  disposalStatus: { type: String, default: 'not-applicable' },
  disposalPrice: { type: Number, default: 0 },
  disposalProfitLoss: { type: Number, default: 0 },
  controlTransferIn: { type: Boolean, default: false },
  controlTransferOut: { type: Boolean, default: false },
  
  // Source tracking
  source: { type: String, enum: ['manual', 'ai-extraction', 'upload'], default: 'manual' },
  extractionMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Indexes
FixedAssetSchema.index({ taxFilingId: 1, assetType: 1 });
FixedAssetSchema.index({ clientId: 1 });
FixedAssetSchema.index({ isHP: 1 });
FixedAssetSchema.index({ claimCA: 1 });

module.exports = mongoose.models.FixedAsset || mongoose.model('FixedAsset', FixedAssetSchema);

