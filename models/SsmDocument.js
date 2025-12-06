const mongoose = require('mongoose');

const ssmDocumentSchema = new mongoose.Schema({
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
  documentType: {
    type: String,
    enum: [
      'incorporation_certificate',
      'memorandum_articles',
      'annual_return',
      'change_of_directors',
      'change_of_secretary',
      'change_of_address',
      'change_of_share_capital',
      'allotment_of_shares',
      'transfer_of_shares',
      'charge_registration',
      'charge_satisfaction',
      'winding_up_petition',
      'striking_off_application',
      'restoration_application',
      'name_change',
      'conversion',
      'amalgamation',
      'other_filing'
    ],
    required: true
  },
  documentSubType: {
    type: String,
    trim: true
  },
  formNumber: {
    type: String,
    required: true,
    trim: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  filingDate: {
    type: Date,
    required: true
  },
  effectiveDate: {
    type: Date
  },
  expiryDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['active', 'superseded', 'cancelled', 'expired', 'pending'],
    default: 'active'
  },
  ssmReferenceNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  registrationNumber: {
    type: String,
    required: true,
    trim: true
  },
  // Document Content
  documentContent: {
    // For Annual Returns
    annualReturn: {
      yearEnd: { type: Date },
      totalAssets: { type: Number },
      totalLiabilities: { type: Number },
      totalEquity: { type: Number },
      revenue: { type: Number },
      netProfit: { type: Number },
      dividendsPaid: { type: Number },
      numberOfEmployees: { type: Number },
      principalActivities: { type: String }
    },
    
    // For Director Changes
    directorChanges: [{
      changeType: {
        type: String,
        enum: ['appointment', 'resignation', 'change_of_particulars']
      },
      directorName: { type: String },
      icNumber: { type: String },
      nationality: { type: String },
      address: {
        street: { type: String },
        city: { type: String },
        state: { type: String },
        postcode: { type: String },
        country: { type: String }
      },
      appointmentDate: { type: Date },
      resignationDate: { type: Date },
      position: { type: String },
      previousParticulars: { type: mongoose.Schema.Types.Mixed },
      newParticulars: { type: mongoose.Schema.Types.Mixed }
    }],
    
    // For Secretary Changes
    secretaryChanges: [{
      changeType: {
        type: String,
        enum: ['appointment', 'resignation', 'change_of_particulars']
      },
      secretaryName: { type: String },
      licenseNumber: { type: String },
      address: {
        street: { type: String },
        city: { type: String },
        state: { type: String },
        postcode: { type: String },
        country: { type: String }
      },
      appointmentDate: { type: Date },
      resignationDate: { type: Date },
      previousParticulars: { type: mongoose.Schema.Types.Mixed },
      newParticulars: { type: mongoose.Schema.Types.Mixed }
    }],
    
    // For Address Changes
    addressChanges: [{
      addressType: {
        type: String,
        enum: ['registered_office', 'business_office']
      },
      previousAddress: {
        street: { type: String },
        city: { type: String },
        state: { type: String },
        postcode: { type: String },
        country: { type: String }
      },
      newAddress: {
        street: { type: String },
        city: { type: String },
        state: { type: String },
        postcode: { type: String },
        country: { type: String }
      },
      changeDate: { type: Date }
    }],
    
    // For Share Capital Changes
    shareCapitalChanges: {
      previousAuthorizedCapital: { type: Number },
      newAuthorizedCapital: { type: Number },
      previousPaidUpCapital: { type: Number },
      newPaidUpCapital: { type: Number },
      previousNumberOfShares: { type: Number },
      newNumberOfShares: { type: Number },
      shareClass: { type: String },
      parValue: { type: Number },
      changeReason: { type: String }
    },
    
    // For Share Allotments
    shareAllotments: [{
      allottee: {
        name: { type: String },
        icNumber: { type: String },
        address: {
          street: { type: String },
          city: { type: String },
          state: { type: String },
          postcode: { type: String },
          country: { type: String }
        }
      },
      numberOfShares: { type: Number },
      shareClass: { type: String },
      parValue: { type: Number },
      totalConsideration: { type: Number },
      allotmentDate: { type: Date },
      paymentMethod: {
        type: String,
        enum: ['cash', 'property', 'services', 'other']
      }
    }],
    
    // For Share Transfers
    shareTransfers: [{
      transferor: {
        name: { type: String },
        icNumber: { type: String }
      },
      transferee: {
        name: { type: String },
        icNumber: { type: String },
        address: {
          street: { type: String },
          city: { type: String },
          state: { type: String },
          postcode: { type: String },
          country: { type: String }
        }
      },
      numberOfShares: { type: Number },
      shareClass: { type: String },
      transferPrice: { type: Number },
      transferDate: { type: Date },
      stampDuty: { type: Number }
    }],
    
    // For Charges
    charges: [{
      chargeType: {
        type: String,
        enum: ['fixed_charge', 'floating_charge', 'debenture', 'mortgage']
      },
      chargee: {
        name: { type: String },
        address: {
          street: { type: String },
          city: { type: String },
          state: { type: String },
          postcode: { type: String },
          country: { type: String }
        }
      },
      chargeAmount: { type: Number },
      chargeDate: { type: Date },
      satisfactionDate: { type: Date },
      propertyCharged: { type: String },
      chargeDescription: { type: String }
    }],
    
    // For Name Changes
    nameChange: {
      previousName: { type: String },
      newName: { type: String },
      changeReason: { type: String },
      changeDate: { type: Date }
    },
    
    // Generic content for other document types
    genericContent: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  
  // Filing Information
  filingDetails: {
    filedBy: {
      name: { type: String },
      designation: { type: String },
      icNumber: { type: String },
      licenseNumber: { type: String }
    },
    filingMethod: {
      type: String,
      enum: ['online', 'physical', 'agent'],
      default: 'online'
    },
    filingFee: { type: Number },
    lateFee: { type: Number },
    totalFee: { type: Number },
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'bank_transfer', 'cheque', 'cash']
    },
    paymentReference: { type: String },
    receiptNumber: { type: String }
  },
  
  // Compliance Information
  compliance: {
    isOverdue: { type: Boolean, default: false },
    dueDate: { type: Date },
    daysOverdue: { type: Number, default: 0 },
    penaltyAmount: { type: Number, default: 0 },
    compoundAmount: { type: Number, default: 0 },
    isCompounded: { type: Boolean, default: false },
    compoundDate: { type: Date }
  },
  
  // Document Attachments
  attachments: [{
    fileName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number },
    mimeType: { type: String },
    uploadDate: { type: Date, default: Date.now },
    description: { type: String },
    isOriginal: { type: Boolean, default: false },
    isCertified: { type: Boolean, default: false }
  }],
  
  // Related Documents
  relatedDocuments: [{
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SsmDocument'
    },
    relationship: {
      type: String,
      enum: ['supersedes', 'superseded_by', 'amends', 'amended_by', 'related_to']
    },
    description: { type: String }
  }],
  
  // Approval and Verification
  approvals: [{
    approverName: { type: String },
    approverDesignation: { type: String },
    approvalDate: { type: Date },
    approvalType: {
      type: String,
      enum: ['director', 'secretary', 'member', 'court', 'ssm']
    },
    signature: { type: String }, // Base64 encoded signature or path
    comments: { type: String }
  }],
  
  // SSM Processing Information
  ssmProcessing: {
    submissionDate: { type: Date },
    acknowledgmentDate: { type: Date },
    processingDate: { type: Date },
    approvalDate: { type: Date },
    rejectionDate: { type: Date },
    rejectionReason: { type: String },
    processingOfficer: { type: String },
    processingNotes: { type: String }
  },
  
  // Metadata
  metadata: {
    preparedBy: {
      name: { type: String },
      designation: { type: String },
      company: { type: String },
      licenseNumber: { type: String }
    },
    reviewedBy: {
      name: { type: String },
      designation: { type: String },
      reviewDate: { type: Date }
    },
    softwareUsed: { type: String },
    dataSource: {
      type: String,
      enum: ['manual_entry', 'imported', 'api_integration'],
      default: 'manual_entry'
    },
    tags: [{ type: String }],
    notes: { type: String }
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
ssmDocumentSchema.index({ clientId: 1 });
ssmDocumentSchema.index({ entityId: 1, entityType: 1 });
ssmDocumentSchema.index({ documentType: 1 });
ssmDocumentSchema.index({ ssmReferenceNumber: 1 }, { unique: true });
ssmDocumentSchema.index({ registrationNumber: 1 });
ssmDocumentSchema.index({ filingDate: 1 });
ssmDocumentSchema.index({ status: 1 });
ssmDocumentSchema.index({ isActive: 1 });
ssmDocumentSchema.index({ 'compliance.isOverdue': 1 });
ssmDocumentSchema.index({ 'compliance.dueDate': 1 });
ssmDocumentSchema.index({ formNumber: 1 });

// Virtual for document identifier
ssmDocumentSchema.virtual('documentIdentifier').get(function() {
  return `${this.formNumber}-${this.ssmReferenceNumber}`;
});

// Virtual for filing year
ssmDocumentSchema.virtual('filingYear').get(function() {
  return this.filingDate.getFullYear();
});

// Virtual for formatted filing fee
ssmDocumentSchema.virtual('formattedFilingFee').get(function() {
  const totalFee = this.filingDetails?.totalFee || 0;
  return `RM ${totalFee.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for compliance status
ssmDocumentSchema.virtual('complianceStatus').get(function() {
  if (this.compliance?.isOverdue) {
    return 'overdue';
  }
  if (this.status === 'pending') {
    return 'pending';
  }
  if (this.status === 'active') {
    return 'compliant';
  }
  return this.status;
});

// Virtual for document summary
ssmDocumentSchema.virtual('documentSummary').get(function() {
  return {
    identifier: this.documentIdentifier,
    type: this.documentType,
    title: this.title,
    filingDate: this.filingDate,
    status: this.status,
    complianceStatus: this.complianceStatus,
    totalFee: this.formattedFilingFee,
    isOverdue: this.compliance?.isOverdue || false
  };
});

// Virtual for processing duration
ssmDocumentSchema.virtual('processingDuration').get(function() {
  if (!this.ssmProcessing?.submissionDate || !this.ssmProcessing?.approvalDate) {
    return null;
  }
  
  const diffTime = this.ssmProcessing.approvalDate - this.ssmProcessing.submissionDate;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
});

// Pre-populate entity and client data
ssmDocumentSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'entityId',
    select: 'companyName llpName partnershipName registrationNumber'
  });
  next();
});

// Pre-save middleware to calculate compliance status
ssmDocumentSchema.pre('save', function(next) {
  if (this.compliance?.dueDate && this.filingDate) {
    const dueDate = new Date(this.compliance.dueDate);
    const filingDate = new Date(this.filingDate);
    
    if (filingDate > dueDate) {
      this.compliance.isOverdue = true;
      this.compliance.daysOverdue = Math.ceil((filingDate - dueDate) / (1000 * 60 * 60 * 24));
    } else {
      this.compliance.isOverdue = false;
      this.compliance.daysOverdue = 0;
    }
  }
  
  // Calculate total fee
  if (this.filingDetails) {
    this.filingDetails.totalFee = (this.filingDetails.filingFee || 0) + (this.filingDetails.lateFee || 0);
  }
  
  next();
});

// Method to add approval
ssmDocumentSchema.methods.addApproval = function(approvalData) {
  this.approvals.push({
    ...approvalData,
    approvalDate: approvalData.approvalDate || new Date()
  });
  
  return this.save();
};

// Method to supersede document
ssmDocumentSchema.methods.supersede = function(newDocumentId) {
  this.status = 'superseded';
  
  this.relatedDocuments.push({
    documentId: newDocumentId,
    relationship: 'superseded_by',
    description: 'This document has been superseded'
  });
  
  return this.save();
};

// Method to add attachment
ssmDocumentSchema.methods.addAttachment = function(attachmentData) {
  this.attachments.push({
    ...attachmentData,
    uploadDate: new Date()
  });
  
  return this.save();
};

// Method to update SSM processing status
ssmDocumentSchema.methods.updateProcessingStatus = function(statusData) {
  Object.assign(this.ssmProcessing, statusData);
  
  if (statusData.approvalDate) {
    this.status = 'active';
  } else if (statusData.rejectionDate) {
    this.status = 'cancelled';
  }
  
  return this.save();
};

// Method to calculate penalty
ssmDocumentSchema.methods.calculatePenalty = function() {
  if (!this.compliance?.isOverdue || !this.compliance?.daysOverdue) {
    return 0;
  }
  
  const daysOverdue = this.compliance.daysOverdue;
  let penalty = 0;
  
  // Malaysian SSM penalty structure (simplified)
  switch (this.documentType) {
    case 'annual_return':
      if (daysOverdue <= 30) {
        penalty = 100;
      } else if (daysOverdue <= 60) {
        penalty = 300;
      } else {
        penalty = 500;
      }
      break;
      
    case 'change_of_directors':
    case 'change_of_secretary':
      penalty = Math.min(50 + (daysOverdue * 5), 500);
      break;
      
    case 'change_of_address':
      penalty = Math.min(25 + (daysOverdue * 2), 200);
      break;
      
    default:
      penalty = Math.min(100 + (daysOverdue * 10), 1000);
  }
  
  this.compliance.penaltyAmount = penalty;
  return penalty;
};

// Method to compound penalty
ssmDocumentSchema.methods.compoundPenalty = function(compoundAmount) {
  this.compliance.isCompounded = true;
  this.compliance.compoundAmount = compoundAmount;
  this.compliance.compoundDate = new Date();
  
  return this.save();
};

// Method to validate document
ssmDocumentSchema.methods.validateDocument = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.clientId) errors.push('Client ID is required');
  if (!this.entityId) errors.push('Entity ID is required');
  if (!this.documentType) errors.push('Document type is required');
  if (!this.formNumber) errors.push('Form number is required');
  if (!this.title) errors.push('Document title is required');
  if (!this.filingDate) errors.push('Filing date is required');
  if (!this.ssmReferenceNumber) errors.push('SSM reference number is required');
  if (!this.registrationNumber) errors.push('Registration number is required');
  
  // Date validation
  if (this.filingDate > new Date()) {
    errors.push('Filing date cannot be in the future');
  }
  
  if (this.effectiveDate && this.effectiveDate < this.filingDate) {
    warnings.push('Effective date is before filing date');
  }
  
  if (this.expiryDate && this.expiryDate < new Date()) {
    warnings.push('Document has expired');
  }
  
  // Document type specific validation
  if (this.documentType === 'annual_return' && !this.documentContent?.annualReturn?.yearEnd) {
    errors.push('Annual return must have year end date');
  }
  
  if (this.documentType === 'change_of_directors' && 
      (!this.documentContent?.directorChanges || this.documentContent.directorChanges.length === 0)) {
    errors.push('Director change document must have director changes');
  }
  
  // Warning validations
  if (this.compliance?.isOverdue) {
    warnings.push(`Document is ${this.compliance.daysOverdue} days overdue`);
  }
  
  if (this.status === 'pending' && this.filingDate < new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
    warnings.push('Document has been pending for over 30 days');
  }
  
  if (!this.attachments || this.attachments.length === 0) {
    warnings.push('No attachments found for this document');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get documents by entity
ssmDocumentSchema.statics.getByEntity = function(entityId, entityType, options = {}) {
  const { documentType, status, year, isActive = true } = options;
  const query = { entityId, entityType, isActive };
  
  if (documentType) query.documentType = documentType;
  if (status) query.status = status;
  if (year) {
    query.filingDate = {
      $gte: new Date(year, 0, 1),
      $lt: new Date(year + 1, 0, 1)
    };
  }
  
  return this.find(query).sort({ filingDate: -1 });
};

// Static method to get overdue documents
ssmDocumentSchema.statics.getOverdueDocuments = function(options = {}) {
  const { limit = 50, skip = 0, entityType } = options;
  const query = {
    'compliance.isOverdue': true,
    status: { $in: ['active', 'pending'] },
    isActive: true
  };
  
  if (entityType) query.entityType = entityType;
  
  return this.find(query)
    .sort({ 'compliance.daysOverdue': -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get documents by type
ssmDocumentSchema.statics.getByDocumentType = function(documentType, options = {}) {
  const { status, year, limit = 100, skip = 0 } = options;
  const query = { documentType, isActive: true };
  
  if (status) query.status = status;
  if (year) {
    query.filingDate = {
      $gte: new Date(year, 0, 1),
      $lt: new Date(year + 1, 0, 1)
    };
  }
  
  return this.find(query)
    .sort({ filingDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get compliance statistics
ssmDocumentSchema.statics.getComplianceStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $group: {
        _id: '$documentType',
        totalDocuments: { $sum: 1 },
        overdueDocuments: {
          $sum: { $cond: [{ $eq: ['$compliance.isOverdue', true] }, 1, 0] }
        },
        totalPenalties: { $sum: '$compliance.penaltyAmount' },
        avgProcessingDays: {
          $avg: {
            $cond: [
              { $and: ['$ssmProcessing.submissionDate', '$ssmProcessing.approvalDate'] },
              {
                $divide: [
                  { $subtract: ['$ssmProcessing.approvalDate', '$ssmProcessing.submissionDate'] },
                  1000 * 60 * 60 * 24
                ]
              },
              null
            ]
          }
        }
      }
    },
    { $sort: { totalDocuments: -1 } }
  ]);
};

// Static method to get filing statistics by year
ssmDocumentSchema.statics.getFilingStatsByYear = function(year) {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year + 1, 0, 1);
  
  return this.aggregate([
    {
      $match: {
        filingDate: { $gte: startDate, $lt: endDate },
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          month: { $month: '$filingDate' },
          documentType: '$documentType'
        },
        count: { $sum: 1 },
        totalFees: { $sum: '$filingDetails.totalFee' }
      }
    },
    {
      $group: {
        _id: '$_id.month',
        documentTypes: {
          $push: {
            type: '$_id.documentType',
            count: '$count',
            totalFees: '$totalFees'
          }
        },
        totalFilings: { $sum: '$count' },
        totalFees: { $sum: '$totalFees' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

module.exports = mongoose.model('SsmDocument', ssmDocumentSchema);