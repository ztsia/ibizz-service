const mongoose = require('mongoose');

const lhdnSubmissionSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'entityType'
  },
  entityType: {
    type: String,
    enum: ['Company', 'Llp', 'Partnership'],
    required: true
  },
  submissionType: {
    type: String,
    enum: [
      'e_invoice',
      'tax_return',
      'gst_return',
      'sst_return',
      'monthly_tax_deduction',
      'cp204',
      'cp204a',
      'cp8d',
      'cp39',
      'cp58',
      'stamp_duty',
      'real_property_gains_tax',
      'withholding_tax',
      'other_submission'
    ],
    required: true
  },
  submissionCategory: {
    type: String,
    enum: [
      'income_tax',
      'sales_service_tax',
      'goods_service_tax',
      'withholding_tax',
      'stamp_duty',
      'real_property_gains',
      'e_invoicing',
      'monthly_deduction',
      'other'
    ],
    required: true
  },
  // Submission Identification
  submissionNumber: {
    type: String,
    required: true,
    unique: true
  },
  lhdnReferenceNumber: {
    type: String,
    unique: true,
    sparse: true
  },
  acknowledgmentNumber: {
    type: String,
    unique: true,
    sparse: true
  },
  // Period Information
  taxPeriod: {
    year: { type: Number, required: true },
    month: { type: Number }, // For monthly submissions
    quarter: { type: Number }, // For quarterly submissions
    startDate: { type: Date },
    endDate: { type: Date }
  },
  // Submission Dates
  submissionDate: {
    type: Date,
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  acknowledgmentDate: {
    type: Date
  },
  processingDate: {
    type: Date
  },
  // Status Information
  status: {
    type: String,
    enum: [
      'draft',
      'submitted',
      'acknowledged',
      'processing',
      'accepted',
      'rejected',
      'amended',
      'cancelled'
    ],
    default: 'draft'
  },
  submissionStatus: {
    type: String,
    enum: ['on_time', 'late', 'very_late'],
    default: 'on_time'
  },
  // Financial Data
  financialData: {
    // Income Tax Related
    totalIncome: { type: Number, default: 0 },
    taxableIncome: { type: Number, default: 0 },
    totalDeductions: { type: Number, default: 0 },
    taxPayable: { type: Number, default: 0 },
    taxPaid: { type: Number, default: 0 },
    taxRefund: { type: Number, default: 0 },
    balanceTaxDue: { type: Number, default: 0 },
    
    // SST/GST Related
    totalSales: { type: Number, default: 0 },
    taxableSales: { type: Number, default: 0 },
    exemptSales: { type: Number, default: 0 },
    zeroRatedSales: { type: Number, default: 0 },
    outputTax: { type: Number, default: 0 },
    inputTax: { type: Number, default: 0 },
    netTax: { type: Number, default: 0 },
    
    // Withholding Tax Related
    totalPayments: { type: Number, default: 0 },
    withholdingTaxDeducted: { type: Number, default: 0 },
    
    // Other amounts
    penalties: { type: Number, default: 0 },
    interest: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 }
  },
  // Detailed Breakdown
  breakdown: {
    // Income breakdown
    incomeBreakdown: [{
      incomeType: { type: String },
      description: { type: String },
      amount: { type: Number, required: true },
      taxRate: { type: Number, default: 0 },
      taxAmount: { type: Number, default: 0 }
    }],
    
    // Deduction breakdown
    deductionBreakdown: [{
      deductionType: { type: String },
      description: { type: String },
      amount: { type: Number, required: true },
      allowableAmount: { type: Number },
      rejectedAmount: { type: Number, default: 0 }
    }],
    
    // Tax breakdown
    taxBreakdown: [{
      taxType: { type: String },
      taxableAmount: { type: Number, required: true },
      taxRate: { type: Number, required: true },
      taxAmount: { type: Number, required: true }
    }],
    
    // Payment breakdown
    paymentBreakdown: [{
      paymentType: {
        type: String,
        enum: ['monthly_deduction', 'instalment_payment', 'advance_payment', 'withholding_tax', 'other']
      },
      paymentDate: { type: Date },
      amount: { type: Number, required: true },
      reference: { type: String }
    }]
  },
  // Supporting Documents
  supportingDocuments: [{
    documentType: {
      type: String,
      enum: [
        'financial_statements',
        'trial_balance',
        'bank_statements',
        'receipts',
        'invoices',
        'contracts',
        'audit_report',
        'tax_computation',
        'other'
      ]
    },
    documentName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number },
    uploadDate: { type: Date, default: Date.now },
    isRequired: { type: Boolean, default: false },
    isSubmitted: { type: Boolean, default: false }
  }],
  // LHDN Response
  lhdnResponse: {
    responseCode: { type: String },
    responseMessage: { type: String },
    validationErrors: [{
      errorCode: { type: String },
      errorMessage: { type: String },
      fieldName: { type: String },
      severity: {
        type: String,
        enum: ['error', 'warning', 'info']
      }
    }],
    assessmentNotice: {
      noticeNumber: { type: String },
      noticeDate: { type: Date },
      assessedAmount: { type: Number },
      dueDate: { type: Date }
    },
    refundNotice: {
      refundAmount: { type: Number },
      refundDate: { type: Date },
      refundMethod: { type: String }
    }
  },
  // Amendment Information
  amendmentDetails: {
    isAmendment: { type: Boolean, default: false },
    originalSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LhdnSubmission'
    },
    amendmentReason: { type: String },
    amendmentDate: { type: Date },
    changesDescription: { type: String },
    previousValues: { type: mongoose.Schema.Types.Mixed }
  },
  // Related Submissions
  relatedSubmissions: [{
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LhdnSubmission'
    },
    relationship: {
      type: String,
      enum: ['amended_by', 'amends', 'related_to', 'supersedes', 'superseded_by']
    },
    description: { type: String }
  }],
  // Workflow Information
  workflow: {
    preparedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    preparationDate: { type: Date, default: Date.now },
    reviewDate: { type: Date },
    approvalDate: { type: Date },
    workflowStatus: {
      type: String,
      enum: ['draft', 'under_review', 'approved', 'submitted', 'completed'],
      default: 'draft'
    },
    comments: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      comment: { type: String },
      commentDate: { type: Date, default: Date.now },
      commentType: {
        type: String,
        enum: ['review', 'approval', 'rejection', 'general']
      }
    }]
  },
  // Compliance Information
  compliance: {
    isOverdue: { type: Boolean, default: false },
    daysOverdue: { type: Number, default: 0 },
    penaltyAmount: { type: Number, default: 0 },
    interestAmount: { type: Number, default: 0 },
    compoundAmount: { type: Number, default: 0 },
    isCompounded: { type: Boolean, default: false },
    compoundDate: { type: Date },
    extensionRequested: { type: Boolean, default: false },
    extensionGranted: { type: Boolean, default: false },
    extendedDueDate: { type: Date }
  },
  // Payment Information
  paymentInformation: {
    paymentRequired: { type: Boolean, default: false },
    paymentAmount: { type: Number, default: 0 },
    paymentDueDate: { type: Date },
    paymentStatus: {
      type: String,
      enum: ['not_required', 'pending', 'partial', 'paid', 'overdue'],
      default: 'not_required'
    },
    paymentMethod: {
      type: String,
      enum: ['online_banking', 'jompay', 'fpx', 'credit_card', 'cheque', 'cash']
    },
    paymentReference: { type: String },
    paymentDate: { type: Date },
    paidAmount: { type: Number, default: 0 }
  },
  // API Integration Details
  apiDetails: {
    submissionMethod: {
      type: String,
      enum: ['manual', 'api', 'bulk_upload', 'system_generated'],
      default: 'manual'
    },
    apiEndpoint: { type: String },
    requestId: { type: String },
    responseId: { type: String },
    requestPayload: { type: mongoose.Schema.Types.Mixed },
    responsePayload: { type: mongoose.Schema.Types.Mixed },
    apiVersion: { type: String },
    retryCount: { type: Number, default: 0 },
    lastRetryDate: { type: Date }
  },
  // Metadata
  metadata: {
    source: {
      type: String,
      enum: ['manual_entry', 'imported', 'system_generated', 'api_integration'],
      default: 'manual_entry'
    },
    dataSource: { type: String },
    preparationSoftware: { type: String },
    submissionSoftware: { type: String },
    tags: [{ type: String }],
    notes: { type: String },
    customFields: { type: mongoose.Schema.Types.Mixed }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
lhdnSubmissionSchema.index({ clientId: 1 });
lhdnSubmissionSchema.index({ entityId: 1, entityType: 1 });
lhdnSubmissionSchema.index({ submissionType: 1 });
lhdnSubmissionSchema.index({ submissionCategory: 1 });
lhdnSubmissionSchema.index({ submissionNumber: 1 }, { unique: true });
lhdnSubmissionSchema.index({ lhdnReferenceNumber: 1 }, { unique: true, sparse: true });
lhdnSubmissionSchema.index({ status: 1 });
lhdnSubmissionSchema.index({ submissionDate: 1 });
lhdnSubmissionSchema.index({ dueDate: 1 });
lhdnSubmissionSchema.index({ 'taxPeriod.year': 1, 'taxPeriod.month': 1 });
lhdnSubmissionSchema.index({ 'workflow.workflowStatus': 1 });
lhdnSubmissionSchema.index({ 'compliance.isOverdue': 1 });
lhdnSubmissionSchema.index({ isActive: 1 });

// Virtual for submission identifier
lhdnSubmissionSchema.virtual('submissionIdentifier').get(function() {
  return `${this.submissionType.toUpperCase()}-${this.taxPeriod.year}-${this.submissionNumber}`;
});

// Virtual for formatted tax period
lhdnSubmissionSchema.virtual('formattedTaxPeriod').get(function() {
  const period = this.taxPeriod;
  if (period.month) {
    return `${period.month}/${period.year}`;
  } else if (period.quarter) {
    return `Q${period.quarter}/${period.year}`;
  } else {
    return period.year.toString();
  }
});

// Virtual for formatted total amount
lhdnSubmissionSchema.virtual('formattedTotalAmount').get(function() {
  return `RM ${this.financialData.totalAmount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for days until due
lhdnSubmissionSchema.virtual('daysUntilDue').get(function() {
  const today = new Date();
  const dueDate = new Date(this.dueDate);
  const daysUntilDue = Math.floor((dueDate - today) / (1000 * 60 * 60 * 24));
  return daysUntilDue;
});

// Virtual for submission summary
lhdnSubmissionSchema.virtual('submissionSummary').get(function() {
  return {
    identifier: this.submissionIdentifier,
    type: this.submissionType,
    category: this.submissionCategory,
    taxPeriod: this.formattedTaxPeriod,
    status: this.status,
    workflowStatus: this.workflow.workflowStatus,
    totalAmount: this.formattedTotalAmount,
    dueDate: this.dueDate,
    isOverdue: this.compliance.isOverdue
  };
});

// Virtual for compliance summary
lhdnSubmissionSchema.virtual('complianceSummary').get(function() {
  return {
    status: this.compliance.isOverdue ? 'overdue' : 'compliant',
    daysOverdue: this.compliance.daysOverdue,
    penaltyAmount: this.compliance.penaltyAmount,
    interestAmount: this.compliance.interestAmount,
    totalPenalty: this.compliance.penaltyAmount + this.compliance.interestAmount,
    isCompounded: this.compliance.isCompounded
  };
});

// Pre-populate related data
lhdnSubmissionSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'entityId',
    select: 'companyName llpName partnershipName registrationNumber'
  }).populate({
    path: 'workflow.preparedBy workflow.reviewedBy workflow.approvedBy workflow.submittedBy',
    select: 'name email'
  });
  next();
});

// Pre-save middleware to calculate compliance status
lhdnSubmissionSchema.pre('save', function(next) {
  // Calculate compliance status
  if (this.submissionDate && this.dueDate) {
    const submissionDate = new Date(this.submissionDate);
    const dueDate = new Date(this.dueDate);
    
    if (submissionDate > dueDate) {
      this.compliance.isOverdue = true;
      this.compliance.daysOverdue = Math.ceil((submissionDate - dueDate) / (1000 * 60 * 60 * 24));
      
      if (this.compliance.daysOverdue <= 30) {
        this.submissionStatus = 'late';
      } else {
        this.submissionStatus = 'very_late';
      }
    } else {
      this.compliance.isOverdue = false;
      this.compliance.daysOverdue = 0;
      this.submissionStatus = 'on_time';
    }
  }
  
  // Calculate financial totals
  if (this.breakdown) {
    // Calculate total income
    if (this.breakdown.incomeBreakdown) {
      this.financialData.totalIncome = this.breakdown.incomeBreakdown
        .reduce((sum, item) => sum + item.amount, 0);
    }
    
    // Calculate total deductions
    if (this.breakdown.deductionBreakdown) {
      this.financialData.totalDeductions = this.breakdown.deductionBreakdown
        .reduce((sum, item) => sum + (item.allowableAmount || item.amount), 0);
    }
    
    // Calculate taxable income
    this.financialData.taxableIncome = this.financialData.totalIncome - this.financialData.totalDeductions;
    
    // Calculate total tax
    if (this.breakdown.taxBreakdown) {
      this.financialData.taxPayable = this.breakdown.taxBreakdown
        .reduce((sum, item) => sum + item.taxAmount, 0);
    }
    
    // Calculate balance due
    this.financialData.balanceTaxDue = this.financialData.taxPayable - this.financialData.taxPaid;
    
    // Calculate total amount including penalties
    this.financialData.totalAmount = this.financialData.balanceTaxDue + 
                                     this.compliance.penaltyAmount + 
                                     this.compliance.interestAmount;
  }
  
  next();
});

// Method to submit to LHDN
lhdnSubmissionSchema.methods.submitToLHDN = function(submittedBy) {
  this.status = 'submitted';
  this.submissionDate = new Date();
  this.workflow.submittedBy = submittedBy;
  this.workflow.workflowStatus = 'submitted';
  
  return this.save();
};

// Method to acknowledge submission
lhdnSubmissionSchema.methods.acknowledge = function(acknowledgmentData) {
  this.status = 'acknowledged';
  this.acknowledgmentDate = new Date();
  this.acknowledgmentNumber = acknowledgmentData.acknowledgmentNumber;
  this.lhdnReferenceNumber = acknowledgmentData.referenceNumber;
  
  if (acknowledgmentData.response) {
    this.lhdnResponse = {
      ...this.lhdnResponse,
      ...acknowledgmentData.response
    };
  }
  
  return this.save();
};

// Method to accept submission
lhdnSubmissionSchema.methods.accept = function(acceptanceData) {
  this.status = 'accepted';
  this.processingDate = new Date();
  this.workflow.workflowStatus = 'completed';
  
  if (acceptanceData.assessmentNotice) {
    this.lhdnResponse.assessmentNotice = acceptanceData.assessmentNotice;
  }
  
  if (acceptanceData.refundNotice) {
    this.lhdnResponse.refundNotice = acceptanceData.refundNotice;
  }
  
  return this.save();
};

// Method to reject submission
lhdnSubmissionSchema.methods.reject = function(rejectionData) {
  this.status = 'rejected';
  this.processingDate = new Date();
  
  this.lhdnResponse = {
    ...this.lhdnResponse,
    responseCode: rejectionData.responseCode,
    responseMessage: rejectionData.responseMessage,
    validationErrors: rejectionData.validationErrors || []
  };
  
  return this.save();
};

// Method to create amendment
lhdnSubmissionSchema.methods.createAmendment = function(amendmentData) {
  const amendment = new this.constructor({
    ...this.toObject(),
    _id: new mongoose.Types.ObjectId(),
    submissionNumber: amendmentData.submissionNumber,
    status: 'draft',
    submissionDate: undefined,
    acknowledgmentDate: undefined,
    processingDate: undefined,
    lhdnReferenceNumber: undefined,
    acknowledgmentNumber: undefined,
    amendmentDetails: {
      isAmendment: true,
      originalSubmissionId: this._id,
      amendmentReason: amendmentData.reason,
      amendmentDate: new Date(),
      changesDescription: amendmentData.changesDescription,
      previousValues: amendmentData.previousValues
    },
    workflow: {
      preparedBy: amendmentData.preparedBy,
      workflowStatus: 'draft',
      preparationDate: new Date()
    }
  });
  
  amendment.isNew = true;
  return amendment;
};

// Method to add comment
lhdnSubmissionSchema.methods.addComment = function(commentData) {
  this.workflow.comments.push({
    userId: commentData.userId,
    comment: commentData.comment,
    commentType: commentData.type || 'general',
    commentDate: new Date()
  });
  
  return this.save();
};

// Method to approve submission
lhdnSubmissionSchema.methods.approve = function(approverUserId, comments) {
  this.workflow.approvedBy = approverUserId;
  this.workflow.approvalDate = new Date();
  this.workflow.workflowStatus = 'approved';
  
  if (comments) {
    this.addComment({
      userId: approverUserId,
      comment: comments,
      type: 'approval'
    });
  }
  
  return this.save();
};

// Method to calculate penalty
lhdnSubmissionSchema.methods.calculatePenalty = function() {
  if (!this.compliance.isOverdue) {
    return { penalty: 0, interest: 0 };
  }
  
  const daysOverdue = this.compliance.daysOverdue;
  const taxAmount = this.financialData.balanceTaxDue;
  let penalty = 0;
  let interest = 0;
  
  // Malaysian LHDN penalty structure (simplified)
  switch (this.submissionType) {
    case 'tax_return':
      // Late filing penalty
      if (daysOverdue <= 60) {
        penalty = Math.min(taxAmount * 0.1, 1000); // 10% or RM1,000, whichever is lower
      } else {
        penalty = Math.min(taxAmount * 0.2, 2000); // 20% or RM2,000, whichever is lower
      }
      
      // Interest on unpaid tax
      if (taxAmount > 0) {
        const annualRate = 0.05; // 5% per annum
        interest = taxAmount * annualRate * (daysOverdue / 365);
      }
      break;
      
    case 'gst_return':
    case 'sst_return':
      // Fixed penalty for late filing
      penalty = Math.min(200 + (daysOverdue * 10), 2000);
      
      // Interest on unpaid tax
      if (taxAmount > 0) {
        const annualRate = 0.06; // 6% per annum
        interest = taxAmount * annualRate * (daysOverdue / 365);
      }
      break;
      
    case 'monthly_tax_deduction':
      penalty = Math.min(100 + (daysOverdue * 5), 1000);
      break;
      
    default:
      penalty = Math.min(50 + (daysOverdue * 5), 500);
  }
  
  this.compliance.penaltyAmount = penalty;
  this.compliance.interestAmount = interest;
  
  return { penalty, interest };
};

// Method to validate submission
lhdnSubmissionSchema.methods.validateSubmission = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.clientId) errors.push('Client ID is required');
  if (!this.entityId) errors.push('Entity ID is required');
  if (!this.submissionType) errors.push('Submission type is required');
  if (!this.submissionNumber) errors.push('Submission number is required');
  if (!this.taxPeriod.year) errors.push('Tax period year is required');
  if (!this.dueDate) errors.push('Due date is required');
  
  // Date validation
  if (this.submissionDate && this.submissionDate > new Date()) {
    errors.push('Submission date cannot be in the future');
  }
  
  // Financial data validation
  if (this.financialData.taxableIncome < 0) {
    warnings.push('Taxable income is negative');
  }
  
  if (this.financialData.balanceTaxDue < 0) {
    warnings.push('Balance tax due is negative (refund due)');
  }
  
  // Supporting documents validation
  const requiredDocs = this.supportingDocuments.filter(doc => doc.isRequired);
  const submittedRequiredDocs = requiredDocs.filter(doc => doc.isSubmitted);
  
  if (requiredDocs.length > submittedRequiredDocs.length) {
    errors.push('Not all required supporting documents have been submitted');
  }
  
  // Warning validations
  if (this.compliance.isOverdue) {
    warnings.push(`Submission is ${this.compliance.daysOverdue} days overdue`);
  }
  
  if (this.status === 'draft' && this.daysUntilDue < 7) {
    warnings.push('Submission due date is approaching');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get submissions by entity
lhdnSubmissionSchema.statics.getByEntity = function(entityId, entityType, options = {}) {
  const { submissionType, status, year, limit = 50, skip = 0 } = options;
  const query = { entityId, entityType, isActive: true };
  
  if (submissionType) query.submissionType = submissionType;
  if (status) query.status = status;
  if (year) query['taxPeriod.year'] = year;
  
  return this.find(query)
    .sort({ 'taxPeriod.year': -1, 'taxPeriod.month': -1, submissionDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get overdue submissions
lhdnSubmissionSchema.statics.getOverdueSubmissions = function(options = {}) {
  const { limit = 50, skip = 0, submissionType } = options;
  const query = {
    'compliance.isOverdue': true,
    status: { $in: ['draft', 'submitted', 'acknowledged'] },
    isActive: true
  };
  
  if (submissionType) query.submissionType = submissionType;
  
  return this.find(query)
    .sort({ 'compliance.daysOverdue': -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get submission statistics
lhdnSubmissionSchema.statics.getSubmissionStats = function(clientId, year) {
  const query = { clientId, isActive: true };
  if (year) query['taxPeriod.year'] = year;
  
  return this.aggregate([
    { $match: query },
    {
      $group: {
        _id: {
          type: '$submissionType',
          status: '$status'
        },
        count: { $sum: 1 },
        totalAmount: { $sum: '$financialData.totalAmount' },
        totalPenalties: { $sum: '$compliance.penaltyAmount' }
      }
    },
    {
      $group: {
        _id: '$_id.type',
        statuses: {
          $push: {
            status: '$_id.status',
            count: '$count',
            totalAmount: '$totalAmount',
            totalPenalties: '$totalPenalties'
          }
        },
        totalSubmissions: { $sum: '$count' },
        grandTotalAmount: { $sum: '$totalAmount' },
        grandTotalPenalties: { $sum: '$totalPenalties' }
      }
    },
    { $sort: { totalSubmissions: -1 } }
  ]);
};

module.exports = mongoose.model('LhdnSubmission', lhdnSubmissionSchema);