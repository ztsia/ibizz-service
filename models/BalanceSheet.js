const mongoose = require('mongoose');

/**
 * Balance Sheet Model
 * 
 * Stores extracted balance sheet data from document extraction
 * Based on extraction schema from seed-document-types.js
 */
const balanceSheetSchema = new mongoose.Schema({
  // Link to TaxFiling (contains clientId and userId)
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    index: true
  },
  
  // Link to DocumentExtraction if available
  documentExtractionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DocumentExtraction',
    index: true
  },
  
  // Company Information
  companyName: {
    type: String
  },
  
  taxFileNumber: {
    type: String
  },
  
  basisPeriod: {
    type: String
  },
  
  yearOfAssessment: {
    type: String
  },
  
  // Balance Sheet Data
  balanceSheet: {
    fixedAssets: {
      type: Number,
      default: 0,
      description: 'Total fixed assets amount'
    },
    fixedAssetItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      isReviewed: { type: Boolean, default: false }
    }],
    currentAssets: {
      type: Number,
      default: 0,
      description: 'Total current assets amount'
    },
    currentAssetItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      isReviewed: { type: Boolean, default: false }
    }],
    investment: {
      type: Number,
      default: 0,
      description: 'Total investment amount'
    },
    investmentItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      isReviewed: { type: Boolean, default: false }
    }],
    currentLiabilities: {
      type: Number,
      default: 0,
      description: 'Total current liabilities amount'
    },
    currentLiabilityItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      isReviewed: { type: Boolean, default: false }
    }],
    longTermLiabilities: {
      type: Number,
      default: 0,
      description: 'Total long-term liabilities amount'
    },
    longTermLiabilityItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      isReviewed: { type: Boolean, default: false }
    }],
    shareCapital: {
      type: Number,
      default: 0
    },
    retainedEarnings: {
      type: Number,
      default: 0
    }
  },
  
  // Source Document Information
  sourceFileName: {
    type: String
  },
  
  sourceFileType: {
    type: String
  },
  
  // Extraction Metadata
  extractionMetadata: {
    extractedAt: {
      type: Date,
      default: Date.now
    },
    extractionJobId: {
      type: String
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    }
  },
  
  // Status
  status: {
    type: String,
    enum: ['draft', 'reviewed', 'approved', 'rejected'],
    default: 'draft'
  },
  
  // Notes/Comments
  notes: {
    type: String
  },
  
  // Raw extraction data - stores complete raw data from extraction for dynamic UI rendering
  rawData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
balanceSheetSchema.index({ taxFilingId: 1, yearOfAssessment: 1 });
balanceSheetSchema.index({ taxFilingId: 1, createdAt: -1 });

// Virtual for total assets
balanceSheetSchema.virtual('totalAssets').get(function() {
  const bs = this.balanceSheet || {};
  return (bs.fixedAssets || 0) + (bs.currentAssets || 0) + (bs.investment || 0);
});

// Virtual for total liabilities
balanceSheetSchema.virtual('totalLiabilities').get(function() {
  const bs = this.balanceSheet || {};
  return (bs.currentLiabilities || 0) + (bs.longTermLiabilities || 0);
});

// Virtual for total equity
balanceSheetSchema.virtual('totalEquity').get(function() {
  const bs = this.balanceSheet || {};
  return (bs.shareCapital || 0) + (bs.retainedEarnings || 0);
});

// Virtual for balance check (Assets = Liabilities + Equity)
balanceSheetSchema.virtual('isBalanced').get(function() {
  const assets = this.totalAssets;
  const liabilities = this.totalLiabilities;
  const equity = this.totalEquity;
  const difference = Math.abs(assets - (liabilities + equity));
  return difference < 0.01; // Allow small rounding differences
});

// Method to calculate totals
balanceSheetSchema.methods.calculateTotals = function() {
  const bs = this.balanceSheet || {};
  
  // Calculate fixed assets from items if not set
  if (bs.fixedAssetItems && bs.fixedAssetItems.length > 0 && !bs.fixedAssets) {
    bs.fixedAssets = bs.fixedAssetItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate current assets from items if not set
  if (bs.currentAssetItems && bs.currentAssetItems.length > 0 && !bs.currentAssets) {
    bs.currentAssets = bs.currentAssetItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate investment from items if not set
  if (bs.investmentItems && bs.investmentItems.length > 0 && !bs.investment) {
    bs.investment = bs.investmentItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate current liabilities from items if not set
  if (bs.currentLiabilityItems && bs.currentLiabilityItems.length > 0 && !bs.currentLiabilities) {
    bs.currentLiabilities = bs.currentLiabilityItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate long-term liabilities from items if not set
  if (bs.longTermLiabilityItems && bs.longTermLiabilityItems.length > 0 && !bs.longTermLiabilities) {
    bs.longTermLiabilities = bs.longTermLiabilityItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  this.balanceSheet = bs;
  return this;
};

// Static method to get by tax filing
balanceSheetSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
  const query = { taxFilingId };
  
  if (options.yearOfAssessment) {
    query.yearOfAssessment = options.yearOfAssessment;
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(options.limit || 100)
    .skip(options.skip || 0);
};

// Static method to get latest by tax filing
balanceSheetSchema.statics.getLatestByTaxFiling = function(taxFilingId) {
  return this.findOne({ taxFilingId })
    .sort({ createdAt: -1 });
};

const BalanceSheet = mongoose.models.BalanceSheet || mongoose.model('BalanceSheet', balanceSheetSchema);

module.exports = BalanceSheet;

