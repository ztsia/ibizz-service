const mongoose = require('mongoose');

/**
 * Manufacturing Account Model
 * 
 * Stores extracted manufacturing account data from document extraction
 * Based on extraction schema from seed-document-types.js
 */
const manufacturingAccountSchema = new mongoose.Schema({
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
  
  // Manufacturing Account Data
  manufacturingAccount: {
    rawMaterials: {
      openingStock: {
        type: Number,
        default: 0,
        description: 'Total opening stock amount'
      },
      openingStockItems: [{
        description: { type: String },
        amount: { type: Number, default: 0 },
        originalAmount: { type: Number },
        isReviewed: { type: Boolean, default: false }
      }],
      purchases: {
        type: Number,
        default: 0,
        description: 'Total purchases amount'
      },
      purchaseItems: [{
        description: { type: String },
        amount: { type: Number, default: 0 },
        originalAmount: { type: Number },
        isReviewed: { type: Boolean, default: false }
      }],
      closingStock: {
        type: Number,
        default: 0,
        description: 'Total closing stock amount'
      },
      closingStockItems: [{
        description: { type: String },
        amount: { type: Number, default: 0 },
        originalAmount: { type: Number },
        isReviewed: { type: Boolean, default: false }
      }]
    },
    directLabour: {
      type: Number,
      default: 0,
      description: 'Total direct labour amount'
    },
    directLabourItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number },
      isReviewed: { type: Boolean, default: false }
    }],
    factoryOverheads: {
      type: Number,
      default: 0,
      description: 'Total factory overheads amount'
    },
    factoryOverheadItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number },
      isReviewed: { type: Boolean, default: false }
    }],
    totalManufacturingCost: {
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
    // Changed to String to support AI service jobIds (e.g., "job_xxx")
    extractionJobId: {
      type: String, // Changed from ObjectId to String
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
manufacturingAccountSchema.index({ taxFilingId: 1, yearOfAssessment: 1 });
manufacturingAccountSchema.index({ taxFilingId: 1, createdAt: -1 });

// Virtual for raw materials consumed
manufacturingAccountSchema.virtual('rawMaterialsConsumed').get(function() {
  const raw = this.manufacturingAccount?.rawMaterials || {};
  return (raw.openingStock || 0) + (raw.purchases || 0) - (raw.closingStock || 0);
});

// Virtual for calculated total manufacturing cost
manufacturingAccountSchema.virtual('calculatedTotalManufacturingCost').get(function() {
  const ma = this.manufacturingAccount || {};
  const rawMaterialsConsumed = this.rawMaterialsConsumed;
  return rawMaterialsConsumed + (ma.directLabour || 0) + (ma.factoryOverheads || 0);
});

// Method to calculate totals
manufacturingAccountSchema.methods.calculateTotals = function() {
  const ma = this.manufacturingAccount || {};
  const raw = ma.rawMaterials || {};
  
  // Calculate opening stock from items if not set
  if (raw.openingStockItems && raw.openingStockItems.length > 0 && !raw.openingStock) {
    raw.openingStock = raw.openingStockItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate purchases from items if not set
  if (raw.purchaseItems && raw.purchaseItems.length > 0 && !raw.purchases) {
    raw.purchases = raw.purchaseItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate closing stock from items if not set
  if (raw.closingStockItems && raw.closingStockItems.length > 0 && !raw.closingStock) {
    raw.closingStock = raw.closingStockItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate direct labour from items if not set
  if (ma.directLabourItems && ma.directLabourItems.length > 0 && !ma.directLabour) {
    ma.directLabour = ma.directLabourItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate factory overheads from items if not set
  if (ma.factoryOverheadItems && ma.factoryOverheadItems.length > 0 && !ma.factoryOverheads) {
    ma.factoryOverheads = ma.factoryOverheadItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate total manufacturing cost
  const rawMaterialsConsumed = (raw.openingStock || 0) + (raw.purchases || 0) - (raw.closingStock || 0);
  ma.totalManufacturingCost = rawMaterialsConsumed + (ma.directLabour || 0) + (ma.factoryOverheads || 0);
  
  ma.rawMaterials = raw;
  this.manufacturingAccount = ma;
  return this;
};

// Static method to get by tax filing
manufacturingAccountSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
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
manufacturingAccountSchema.statics.getLatestByTaxFiling = function(taxFilingId) {
  return this.findOne({ taxFilingId })
    .sort({ createdAt: -1 });
};

const ManufacturingAccount = mongoose.models.ManufacturingAccount || mongoose.model('ManufacturingAccount', manufacturingAccountSchema);

module.exports = ManufacturingAccount;

