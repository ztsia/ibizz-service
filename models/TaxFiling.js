const mongoose = require('mongoose');

const taxFilingSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SystemUser',
    required: true
  },
  taxFormId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxForm'
  },
  workflowInstanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowInstance'
  },
  taxYear: {
    type: Number,
    required: true,
    index: true
  },
  filingType: {
    type: String,
    enum: ['Form C', 'CP204', 'individual', 'partnership', 'corporate'],
    required: true
  },
  filingStatus: {
    type: String,
    enum: ['draft', 'in_progress', 'review', 'approved', 'rejected', 'submitted'],
    default: 'draft'
  },
  submissionStatus: {
    type: String,
    enum: ['pending', 'submitted', 'acknowledged', 'rejected'],
    default: 'pending'
  },
  reviewStage: {
    type: String,
    enum: ['internal', 'client', null],
    default: null
  },
  isAmendment: {
    type: Boolean,
    default: false
  },
  amendmentOf: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling'
  },
  currentWorkflowStep: {
    type: String
  },
  grossIncome: {
    type: Number,
    default: 0
  },
  taxableIncome: {
    type: Number,
    default: 0
  },
  totalDeductions: {
    type: Number,
    default: 0
  },
  taxLiability: {
    type: Number,
    default: 0
  },
  refundAmount: {
    type: Number,
    default: 0
  },
  formData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  extractedData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  validationResults: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  workflowData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Income selections - stored directly on TaxFiling model (not in workflowData)
  incomeSelections: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  // Legacy financials field - kept for backward compatibility
  // Note: Data is now stored in separate collections (TaxFilingWorkflow, TaxFilingConversation, etc.)
  // This field may still be used for quick access to summary data
  financials: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  previewGenerated: {
    type: Boolean,
    default: false
  },
  submissionDate: {
    type: Date
  },
  lhdnSubmissionDate: {
    type: Date
  },
  lhdnReferenceNumber: {
    type: String
  },
  isSubmitted: {
    type: Boolean,
    default: false
  },
  isLhdnSubmitted: {
    type: Boolean,
    default: false
  },
  progressPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  stepCompletionStatus: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Reference to document extractions
  // Note: Use DocumentExtraction.getByTaxFiling(taxFilingId) to retrieve
  documentExtractionIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DocumentExtraction'
  }],
  
  // Due Dates - Calculated from Client's financialPeriod
  // Fixed by LHDN regulations, not editable
  dueDates: {
    formC: { type: Date, index: true },
    cp204Original: { type: Date, index: true },
    cp204Revision6: { type: Date, index: true },
    cp204Revision9: { type: Date, index: true },
    cp204Revision11: { type: Date, index: true }
  },
  
  // Basis Period - Copied from Client's financialPeriod for reference
  basisPeriod: {
    start: { type: Date },
    end: { type: Date }
  },
  // AI Analysis Status
  aiAnalysisStatus: {
    isAnalyzing: {
      type: Boolean,
      default: false
    },
    analysisStartedAt: {
      type: Date
    },
    analysisEndsAt: {
      type: Date
    },
    analysisJobId: {
      type: String
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
// Unique index to prevent duplicate tax filings for the same client and year
// Sparse index allows null values to be ignored (multiple nulls won't violate uniqueness)
taxFilingSchema.index({ clientId: 1, taxYear: 1 }, { unique: true, sparse: true });
taxFilingSchema.index({ userId: 1 });
taxFilingSchema.index({ filingStatus: 1 });
taxFilingSchema.index({ submissionStatus: 1 });
taxFilingSchema.index({ reviewStage: 1 });
taxFilingSchema.index({ taxYear: 1 });
taxFilingSchema.index({ filingType: 1 });
taxFilingSchema.index({ createdAt: -1 });
// Indexes for due dates queries
taxFilingSchema.index({ 'dueDates.formC': 1 });
taxFilingSchema.index({ 'dueDates.cp204Original': 1 });
taxFilingSchema.index({ 'dueDates.cp204Revision6': 1 });
taxFilingSchema.index({ 'dueDates.cp204Revision9': 1 });
taxFilingSchema.index({ 'dueDates.cp204Revision11': 1 });

// Virtual for status display
taxFilingSchema.virtual('statusDisplay').get(function () {
  return `${this.filingStatus} (${this.submissionStatus})`;
});

// Virtual for tax year display
taxFilingSchema.virtual('taxYearDisplay').get(function () {
  return `Tax Year ${this.taxYear}`;
});

// Virtual for document extractions
taxFilingSchema.virtual('documentExtractions', {
  ref: 'DocumentExtraction',
  localField: '_id',
  foreignField: 'taxFilingId'
});

// Pre-populate related data
taxFilingSchema.pre(/^find/, function (next) {
  this.populate({
    path: 'clientId',
    select: 'name companyName company taxReferenceNo step1 contactEmail companyRegistrationNumber'
  }).populate({
    path: 'userId',
    select: 'name email'
  }).populate({
    path: 'taxFormId',
    select: 'formName formCode formVersion'
  }).populate({
    path: 'workflowInstanceId',
    select: 'currentStepId status progressPercentage'
  });
  next();
});

// Method to calculate tax liability
taxFilingSchema.methods.calculateTaxLiability = function () {
  // Basic calculation - can be enhanced with complex tax rules
  const taxableIncome = this.taxableIncome || 0;
  let taxLiability = 0;

  if (this.filingType === 'corporate') {
    // Malaysian corporate tax rate (simplified)
    taxLiability = taxableIncome * 0.24; // 24% corporate tax rate
  } else if (this.filingType === 'individual') {
    // Malaysian individual tax rates (simplified progressive)
    if (taxableIncome <= 5000) {
      taxLiability = 0;
    } else if (taxableIncome <= 20000) {
      taxLiability = (taxableIncome - 5000) * 0.01;
    } else if (taxableIncome <= 35000) {
      taxLiability = 150 + (taxableIncome - 20000) * 0.03;
    } else {
      taxLiability = 600 + (taxableIncome - 35000) * 0.08;
    }
  }

  this.taxLiability = Math.round(taxLiability * 100) / 100;
  return this.taxLiability;
};

// Method to update progress
taxFilingSchema.methods.updateProgress = function (stepId, completed = true) {
  if (!this.stepCompletionStatus) {
    this.stepCompletionStatus = {};
  }

  this.stepCompletionStatus[stepId] = {
    completed,
    completedAt: completed ? new Date() : null
  };

  // Calculate overall progress
  const totalSteps = Object.keys(this.stepCompletionStatus).length;
  const completedSteps = Object.values(this.stepCompletionStatus)
    .filter(step => step.completed).length;

  this.progressPercentage = totalSteps > 0 ?
    Math.round((completedSteps / totalSteps) * 100) : 0;

  return this.save();
};

// Method to submit filing
taxFilingSchema.methods.submitFiling = function () {
  this.filingStatus = 'submitted';
  this.submissionStatus = 'submitted';
  this.submissionDate = new Date();
  this.isSubmitted = true;

  return this.save();
};

// Static method to get filings by status
taxFilingSchema.statics.getByStatus = function (status, options = {}) {
  const { limit = 50, skip = 0, taxYear } = options;
  const query = { filingStatus: status };

  if (taxYear) query.taxYear = taxYear;

  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get client filings
taxFilingSchema.statics.getClientFilings = function (clientId, options = {}) {
  const { limit = 50, skip = 0, taxYear, status } = options;
  const query = { clientId };

  if (taxYear) query.taxYear = taxYear;
  if (status) query.filingStatus = status;

  return this.find(query)
    .sort({ taxYear: -1, createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('TaxFiling', taxFilingSchema);