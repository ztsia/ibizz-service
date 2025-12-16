const mongoose = require('mongoose');

/**
 * DocumentExtraction Model
 * 
 * Flexible schema to store extracted data from various document types
 * (income_statement, balance_sheet, manufacturing_account, etc.)
 * 
 * This model is designed to be dynamic and handle all document structures
 * defined in the document types seed file.
 */
const documentExtractionSchema = new mongoose.Schema({
  // Link to TaxFiling (contains clientId and userId)
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    index: true
  },
  
  // Link to DocumentExtractionJob if available
  // Note: AI service uses string jobIds (e.g., "job_xxx"), not ObjectIds
  // So we store it as String to support both formats
  extractionJobId: {
    type: String, // Changed from ObjectId to String to support AI service jobIds
    index: true
  },
  
  // Document Information
  fileName: {
    type: String,
    required: true
  },
  
  fileType: {
    type: String, // 'pdf', 'xlsx', 'xls', 'docx', etc.
    required: true
  },
  
  fileFormat: {
    type: String, // 'pdf', 'excel', 'word', etc.
    required: true
  },
  
  fileSize: {
    type: Number
  },
  
  mimeType: {
    type: String
  },
  
  // Document Type Classification
  documentType: {
    type: String,
    required: true,
    index: true,
    // Document types from seed-document-types.js:
    // 'income_statement', 'balance_sheet', 'manufacturing_account', 
    // 'trial_balance', 'dividend_warrant', 'dividend_list', 'hp_agreement',
    // 'fa_ca_hp_template', 'tenancy_agreement', 'wht_forms', 'cp204',
    // 'secretarial_doc', 'fixed_asset_listing', 'audit_report', 
    // 'general_ledger', 'general_financial_documents'
  },
  
  documentTypeName: {
    type: String // Human-readable name like "Income statement"
  },
  
  // Classification Results
  classification: {
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    subcategory: {
      type: String
    },
    keyInformation: [{
      type: String
    }],
    suggestedUse: {
      type: String
    },
    reasoning: {
      type: String
    },
    // Page-by-page or sheet-by-sheet classification
    pageByPageTypes: [{
      pageNumber: { type: Number },
      sheetName: { type: String },
      sheetIndex: { type: Number },
      documentType: { type: String },
      confidence: { type: Number },
      indicators: [{ type: String }]
    }],
    // All document types found in the document
    documentTypes: [{
      type: String
    }],
    totalPages: {
      type: Number
    },
    totalSheets: {
      type: Number
    }
  },
  
  // Extraction Metadata
  extractionMetadata: {
    extractionType: {
      type: String, // 'structured', 'unstructured', etc.
      default: 'structured'
    },
    promptKey: {
      type: String // e.g., 'extraction.manufacturing_account'
    },
    extractionSchema: {
      type: mongoose.Schema.Types.Mixed // JSON Schema used for extraction
    },
    timestamp: {
      type: Date
    },
    processingTime: {
      type: Number // milliseconds
    },
    extractionMethod: {
      type: String, // 'parallel', 'sequential', etc.
      default: 'parallel'
    },
    pagesProcessed: {
      type: Number
    },
    pagesFailed: {
      type: Number,
      default: 0
    },
    sheetsProcessed: {
      type: Number
    },
    sheetsFailed: {
      type: Number,
      default: 0
    }
  },
  
  // Extracted Data - Flexible structure to handle all document types
  // This uses Mixed type to allow any structure based on document type
  extractedData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
    // Structure varies by document type:
    // - For multi-section documents (like Management Accounts):
    //   { sections: { manufacturing_account: {...}, income_statement: {...}, balance_sheet: {...} } }
    // - For single-section documents:
    //   { companyName, taxFileNumber, basisPeriod, yearOfAssessment, [documentType]: {...} }
    // - Common fields across all types:
    //   companyName, taxFileNumber, basisPeriod, yearOfAssessment, companyNumber
  },
  
  // Company Information (extracted from document)
  companyInformation: {
    name: { type: String },
    taxFileNumber: { type: String },
    companyNumber: { type: String },
    basisPeriod: { type: String },
    yearOfAssessment: { type: String }
  },
  
  // Sections Data (for documents with multiple sections)
  // Each section corresponds to a document type found in the document
  sections: {
    type: Map,
    of: {
      documentType: { type: String },
      pages: [{
        pageNumber: { type: Number },
        typeIdentification: {
          primaryType: { type: String },
          confidence: { type: Number },
          indicators: [{ type: String }],
          reasoning: { type: String }
        }
      }],
      sheets: [{
        sheetName: { type: String },
        sheetIndex: { type: Number },
        typeIdentification: {
          primaryType: { type: String },
          confidence: { type: Number },
          indicators: [{ type: String }],
          reasoning: { type: String }
        }
      }],
      data: {
        type: mongoose.Schema.Types.Mixed
        // Structure varies by section type
      }
    },
    default: {}
  },
  
  // Processing Status
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'partial'],
    default: 'pending',
    index: true
  },
  
  // Error Information
  error: {
    message: { type: String },
    code: { type: String },
    details: { type: mongoose.Schema.Types.Mixed },
    stack: { type: String }
  },
  
  // Processing Timestamps
  startedAt: {
    type: Date
  },
  
  completedAt: {
    type: Date
  },
  
  // Version tracking for schema changes
  schemaVersion: {
    type: String,
    default: '1.0.0'
  },
  
  // Additional metadata
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
documentExtractionSchema.index({ taxFilingId: 1, documentType: 1 });
documentExtractionSchema.index({ status: 1, createdAt: -1 });
documentExtractionSchema.index({ 'companyInformation.name': 1 });
documentExtractionSchema.index({ 'companyInformation.taxFileNumber': 1 });
documentExtractionSchema.index({ 'companyInformation.yearOfAssessment': 1 });

// Compound index for common queries
documentExtractionSchema.index({ 
  taxFilingId: 1, 
  documentType: 1, 
  status: 1 
});

// Virtual for document type display
documentExtractionSchema.virtual('documentTypeDisplay').get(function() {
  return this.documentTypeName || this.documentType;
});

// Virtual for status display
documentExtractionSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    'pending': 'Pending',
    'processing': 'Processing',
    'completed': 'Completed',
    'failed': 'Failed',
    'partial': 'Partially Processed'
  };
  return statusMap[this.status] || this.status;
});

// Virtual to check if extraction has multiple sections
documentExtractionSchema.virtual('hasMultipleSections').get(function() {
  return this.sections && this.sections.size > 0;
});

// Virtual to get all section types
documentExtractionSchema.virtual('sectionTypes').get(function() {
  if (!this.sections || this.sections.size === 0) {
    return [this.documentType];
  }
  return Array.from(this.sections.keys());
});

// Pre-populate related data
documentExtractionSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'taxFilingId',
    select: 'taxYear filingType filingStatus clientId userId'
  });
  next();
});

// Method to get section data by type
documentExtractionSchema.methods.getSectionData = function(sectionType) {
  if (!this.sections || this.sections.size === 0) {
    // If no sections, return main extractedData
    return this.extractedData;
  }
  
  const section = this.sections.get(sectionType);
  return section ? section.data : null;
};

// Method to get all section types
documentExtractionSchema.methods.getSectionTypes = function() {
  if (!this.sections || this.sections.size === 0) {
    return [this.documentType];
  }
  return Array.from(this.sections.keys());
};

// Method to check if section exists
documentExtractionSchema.methods.hasSection = function(sectionType) {
  if (!this.sections || this.sections.size === 0) {
    return sectionType === this.documentType;
  }
  return this.sections.has(sectionType);
};

// Method to update section data
documentExtractionSchema.methods.updateSectionData = function(sectionType, data) {
  if (!this.sections) {
    this.sections = new Map();
  }
  
  const section = this.sections.get(sectionType) || {
    documentType: sectionType,
    pages: [],
    sheets: [],
    data: {}
  };
  
  section.data = data;
  this.sections.set(sectionType, section);
  
  return this.save();
};

// Method to mark as completed
documentExtractionSchema.methods.markCompleted = function() {
  this.status = 'completed';
  this.completedAt = new Date();
  return this.save();
};

// Method to mark as failed
documentExtractionSchema.methods.markFailed = function(error) {
  this.status = 'failed';
  this.completedAt = new Date();
  this.error = {
    message: error.message || error,
    code: error.code,
    details: error.details,
    stack: error.stack
  };
  return this.save();
};

// Static method to get extractions by tax filing
documentExtractionSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
  const { documentType, status } = options;
  const query = { taxFilingId };
  
  if (documentType) query.documentType = documentType;
  if (status) query.status = status;
  
  return this.find(query)
    .sort({ createdAt: -1 });
};

// Static method to get extractions by document type
documentExtractionSchema.statics.getByDocumentType = function(documentType, options = {}) {
  const { taxFilingId, status } = options;
  const query = { documentType };
  
  if (taxFilingId) query.taxFilingId = taxFilingId;
  if (status) query.status = status;
  
  return this.find(query)
    .sort({ createdAt: -1 });
};

// Static method to get extractions by client
// Uses aggregation to join with TaxFiling since clientId is no longer stored
documentExtractionSchema.statics.getByClient = function(clientId, options = {}) {
  const { documentType, status, yearOfAssessment } = options;
  
  // Build match conditions
  const matchStage = {
    'taxFiling.clientId': mongoose.Types.ObjectId.isValid(clientId) 
      ? mongoose.Types.ObjectId(clientId) 
      : clientId
  };
  
  if (documentType) matchStage.documentType = documentType;
  if (status) matchStage.status = status;
  if (yearOfAssessment) {
    matchStage['companyInformation.yearOfAssessment'] = yearOfAssessment;
  }
  
  return this.aggregate([
    {
      $lookup: {
        from: 'taxfilings',
        localField: 'taxFilingId',
        foreignField: '_id',
        as: 'taxFiling'
      }
    },
    { $unwind: '$taxFiling' },
    { $match: matchStage },
    { $sort: { createdAt: -1 } }
  ]);
};

// Static method to find by company information
documentExtractionSchema.statics.findByCompany = function(companyInfo) {
  const { name, taxFileNumber, companyNumber } = companyInfo;
  const query = {};
  
  if (name) query['companyInformation.name'] = new RegExp(name, 'i');
  if (taxFileNumber) query['companyInformation.taxFileNumber'] = taxFileNumber;
  if (companyNumber) query['companyInformation.companyNumber'] = companyNumber;
  
  return this.find(query)
    .sort({ createdAt: -1 });
};

module.exports = mongoose.models.DocumentExtraction || 
  mongoose.model('DocumentExtraction', documentExtractionSchema);

