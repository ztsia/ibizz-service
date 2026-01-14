const mongoose = require('mongoose');

/**
 * Income Statement Model
 * 
 * Stores extracted income statement (Profit & Loss) data from document extraction
 * Based on extraction schema from seed-document-types.js
 */
const incomeStatementSchema = new mongoose.Schema({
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
  
  // Profit and Loss Data
  profitAndLoss: {
    revenue: {
      type: Number,
      default: 0,
      description: 'Total revenue amount'
    },
    revenueItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number },
      isReviewed: { type: Boolean, default: false },
      category: { type: String },
      // Tax analysis result
      analysisResult: {
        isDeductible: { type: Boolean },
        section39Compliant: { type: Boolean },
        confidence: { type: Number, min: 0, max: 1 },
        ragAnswer: { type: String },
        legalBasis: { type: String },
        recommendations: [{ type: String }],
        analyzedAt: { type: Date },
        analysisJobId: { type: String }
      }
    }],
    costOfSales: {
      type: Number,
      default: 0,
      description: 'Total cost of sales amount'
    },
    costOfSalesItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number },
      isReviewed: { type: Boolean, default: false },
      category: { type: String },
      // Tax analysis result
      analysisResult: {
        isDeductible: { type: Boolean },
        section39Compliant: { type: Boolean },
        confidence: { type: Number, min: 0, max: 1 },
        ragAnswer: { type: String },
        legalBasis: { type: String },
        recommendations: [{ type: String }],
        analyzedAt: { type: Date },
        analysisJobId: { type: String }
      }
    }],
    grossProfit: {
      type: Number,
      default: 0
    },
    otherIncome: {
      type: Number,
      default: 0,
      description: 'Total other income amount'
    },
    otherIncomeItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number },
      isReviewed: { type: Boolean, default: false },
      category: { type: String },
      // Tax analysis result
      analysisResult: {
        isDeductible: { type: Boolean },
        section39Compliant: { type: Boolean },
        confidence: { type: Number, min: 0, max: 1 },
        ragAnswer: { type: String },
        legalBasis: { type: String },
        recommendations: [{ type: String }],
        analyzedAt: { type: Date },
        analysisJobId: { type: String }
      }
    }],
    operatingExpenses: {
      type: Number,
      default: 0,
      description: 'Total operating expenses amount'
    },
    operatingExpenseItems: [{
      description: { type: String },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number },
      isReviewed: { type: Boolean, default: false },
      category: { type: String },
      // Tax analysis result
      analysisResult: {
        isDeductible: { type: Boolean },
        section39Compliant: { type: Boolean },
        confidence: { type: Number, min: 0, max: 1 },
        ragAnswer: { type: String },
        legalBasis: { type: String },
        recommendations: [{ type: String }],
        analyzedAt: { type: Date },
        analysisJobId: { type: String }
      }
    }],
    netProfit: {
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
      type: String // Changed from ObjectId to String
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
incomeStatementSchema.index({ taxFilingId: 1, yearOfAssessment: 1 });
incomeStatementSchema.index({ taxFilingId: 1, createdAt: -1 });

// Virtual for calculated gross profit
incomeStatementSchema.virtual('calculatedGrossProfit').get(function() {
  const pl = this.profitAndLoss || {};
  return (pl.revenue || 0) - (pl.costOfSales || 0);
});

// Virtual for calculated net profit
incomeStatementSchema.virtual('calculatedNetProfit').get(function() {
  const pl = this.profitAndLoss || {};
  return (pl.grossProfit || 0) + (pl.otherIncome || 0) - (pl.operatingExpenses || 0);
});

// Method to calculate totals
incomeStatementSchema.methods.calculateTotals = function() {
  const pl = this.profitAndLoss || {};
  
  // Calculate revenue from items if not set
  if (pl.revenueItems && pl.revenueItems.length > 0 && !pl.revenue) {
    pl.revenue = pl.revenueItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate cost of sales from items if not set
  if (pl.costOfSalesItems && pl.costOfSalesItems.length > 0 && !pl.costOfSales) {
    pl.costOfSales = pl.costOfSalesItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate other income from items if not set
  if (pl.otherIncomeItems && pl.otherIncomeItems.length > 0 && !pl.otherIncome) {
    pl.otherIncome = pl.otherIncomeItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate operating expenses from items if not set
  if (pl.operatingExpenseItems && pl.operatingExpenseItems.length > 0 && !pl.operatingExpenses) {
    pl.operatingExpenses = pl.operatingExpenseItems.reduce((sum, item) => sum + (item.amount || 0), 0);
  }
  
  // Calculate gross profit
  pl.grossProfit = (pl.revenue || 0) - (pl.costOfSales || 0);
  
  // Calculate net profit
  pl.netProfit = (pl.grossProfit || 0) + (pl.otherIncome || 0) - (pl.operatingExpenses || 0);
  
  this.profitAndLoss = pl;
  return this;
};

// Static method to get by tax filing
incomeStatementSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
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
incomeStatementSchema.statics.getLatestByTaxFiling = function(taxFilingId) {
  return this.findOne({ taxFilingId })
    .sort({ createdAt: -1 });
};

const IncomeStatement = mongoose.models.IncomeStatement || mongoose.model('IncomeStatement', incomeStatementSchema);

module.exports = IncomeStatement;

