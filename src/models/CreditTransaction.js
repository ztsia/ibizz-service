const mongoose = require('mongoose');

const creditTransactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client'
  },
  transactionType: {
    type: String,
    enum: [
      'purchase',
      'refund',
      'bonus',
      'penalty',
      'adjustment',
      'transfer',
      'expiry',
      'promotion',
      'subscription',
      'usage_deduction'
    ],
    required: true
  },
  transactionCategory: {
    type: String,
    enum: [
      'service_usage',
      'subscription_fee',
      'document_processing',
      'ai_assistance',
      'premium_features',
      'storage',
      'api_calls',
      'consultation',
      'training',
      'support'
    ],
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'MYR'
  },
  creditsBefore: {
    type: Number,
    required: true,
    min: 0
  },
  creditsAfter: {
    type: Number,
    required: true,
    min: 0
  },
  creditsChanged: {
    type: Number,
    required: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled', 'refunded'],
    default: 'pending'
  },
  // Payment Information
  paymentDetails: {
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'debit_card', 'bank_transfer', 'e_wallet', 'paypal', 'stripe', 'manual']
    },
    paymentProvider: {
      type: String,
      enum: ['stripe', 'paypal', 'razorpay', 'molpay', 'ipay88', 'manual']
    },
    paymentReference: { type: String },
    paymentId: { type: String },
    paymentStatus: {
      type: String,
      enum: ['pending', 'processing', 'succeeded', 'failed', 'cancelled', 'refunded']
    },
    paymentDate: { type: Date },
    paymentAmount: { type: Number },
    paymentCurrency: { type: String, default: 'MYR' },
    exchangeRate: { type: Number, default: 1 },
    fees: {
      processingFee: { type: Number, default: 0 },
      platformFee: { type: Number, default: 0 },
      totalFees: { type: Number, default: 0 }
    }
  },
  // Service Usage Details
  serviceDetails: {
    serviceType: {
      type: String,
      enum: [
        'tax_filing',
        'document_generation',
        'ai_consultation',
        'workflow_automation',
        'data_analysis',
        'compliance_check',
        'report_generation',
        'api_usage',
        'storage_usage',
        'premium_support'
      ]
    },
    serviceId: { type: mongoose.Schema.Types.ObjectId },
    serviceName: { type: String },
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number },
    totalPrice: { type: Number },
    usageMetrics: {
      documentsProcessed: { type: Number, default: 0 },
      aiQueriesUsed: { type: Number, default: 0 },
      storageUsed: { type: Number, default: 0 }, // in MB
      apiCallsUsed: { type: Number, default: 0 },
      workflowsExecuted: { type: Number, default: 0 }
    }
  },
  // Package/Subscription Information
  packageDetails: {
    packageId: { type: mongoose.Schema.Types.ObjectId },
    packageName: { type: String },
    packageType: {
      type: String,
      enum: ['basic', 'professional', 'enterprise', 'custom', 'trial']
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'quarterly', 'annually', 'one_time']
    },
    validFrom: { type: Date },
    validUntil: { type: Date },
    autoRenewal: { type: Boolean, default: false },
    features: [{
      featureName: { type: String },
      featureLimit: { type: Number },
      featureUsed: { type: Number, default: 0 }
    }]
  },
  // Promotion/Discount Information
  promotionDetails: {
    promotionCode: { type: String },
    promotionId: { type: mongoose.Schema.Types.ObjectId },
    discountType: {
      type: String,
      enum: ['percentage', 'fixed_amount', 'bonus_credits']
    },
    discountValue: { type: Number },
    discountAmount: { type: Number },
    promotionDescription: { type: String }
  },
  // Refund Information
  refundDetails: {
    refundReason: { type: String },
    refundDate: { type: Date },
    refundAmount: { type: Number },
    refundReference: { type: String },
    refundStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed']
    },
    refundMethod: {
      type: String,
      enum: ['original_payment_method', 'bank_transfer', 'credit_adjustment']
    }
  },
  // Related Transactions
  relatedTransactions: [{
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CreditTransaction'
    },
    relationship: {
      type: String,
      enum: ['refund_of', 'refunded_by', 'adjustment_for', 'bonus_for', 'transfer_to', 'transfer_from']
    },
    description: { type: String }
  }],
  // Invoice Information
  invoiceDetails: {
    invoiceNumber: { type: String },
    invoiceDate: { type: Date },
    dueDate: { type: Date },
    taxAmount: { type: Number, default: 0 },
    taxRate: { type: Number, default: 0 },
    subtotal: { type: Number },
    total: { type: Number },
    billingAddress: {
      name: { type: String },
      company: { type: String },
      street: { type: String },
      city: { type: String },
      state: { type: String },
      postcode: { type: String },
      country: { type: String, default: 'Malaysia' }
    }
  },
  // Approval and Authorization
  approvals: [{
    approverUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approverName: { type: String },
    approvalDate: { type: Date },
    approvalType: {
      type: String,
      enum: ['automatic', 'manual', 'system', 'admin']
    },
    comments: { type: String }
  }],
  // Processing Information
  processing: {
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    processedAt: { type: Date },
    processingNotes: { type: String },
    batchId: { type: String },
    reconciliationStatus: {
      type: String,
      enum: ['pending', 'reconciled', 'discrepancy', 'manual_review']
    },
    reconciliationDate: { type: Date }
  },
  // Metadata
  metadata: {
    ipAddress: { type: String },
    userAgent: { type: String },
    sessionId: { type: String },
    source: {
      type: String,
      enum: ['web_app', 'mobile_app', 'api', 'admin_panel', 'system'],
      default: 'web_app'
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
creditTransactionSchema.index({ userId: 1 });
creditTransactionSchema.index({ clientId: 1 });
creditTransactionSchema.index({ transactionType: 1 });
creditTransactionSchema.index({ transactionCategory: 1 });
creditTransactionSchema.index({ status: 1 });
creditTransactionSchema.index({ createdAt: 1 });
creditTransactionSchema.index({ isActive: 1 });
creditTransactionSchema.index({ 'paymentDetails.paymentReference': 1 });
creditTransactionSchema.index({ 'paymentDetails.paymentId': 1 });
creditTransactionSchema.index({ 'invoiceDetails.invoiceNumber': 1 });
creditTransactionSchema.index({ 'packageDetails.packageId': 1 });
creditTransactionSchema.index({ 'serviceDetails.serviceId': 1 });
creditTransactionSchema.index({ 'processing.batchId': 1 });

// Virtual for formatted amount
creditTransactionSchema.virtual('formattedAmount').get(function() {
  return `${this.currency} ${Math.abs(this.amount).toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for transaction direction
creditTransactionSchema.virtual('transactionDirection').get(function() {
  return this.creditsChanged >= 0 ? 'credit' : 'debit';
});

// Virtual for transaction summary
creditTransactionSchema.virtual('transactionSummary').get(function() {
  return {
    id: this._id,
    type: this.transactionType,
    category: this.transactionCategory,
    direction: this.transactionDirection,
    amount: this.formattedAmount,
    creditsChanged: this.creditsChanged,
    status: this.status,
    date: this.createdAt,
    description: this.description
  };
});

// Virtual for payment summary
creditTransactionSchema.virtual('paymentSummary').get(function() {
  if (!this.paymentDetails) return null;
  
  return {
    method: this.paymentDetails.paymentMethod,
    provider: this.paymentDetails.paymentProvider,
    reference: this.paymentDetails.paymentReference,
    status: this.paymentDetails.paymentStatus,
    amount: this.paymentDetails.paymentAmount,
    date: this.paymentDetails.paymentDate
  };
});

// Virtual for service usage summary
creditTransactionSchema.virtual('serviceUsageSummary').get(function() {
  if (!this.serviceDetails) return null;
  
  return {
    serviceType: this.serviceDetails.serviceType,
    serviceName: this.serviceDetails.serviceName,
    quantity: this.serviceDetails.quantity,
    unitPrice: this.serviceDetails.unitPrice,
    totalPrice: this.serviceDetails.totalPrice,
    metrics: this.serviceDetails.usageMetrics
  };
});

// Pre-populate user and client data
creditTransactionSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'userId',
    select: 'name email role'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Pre-save middleware to calculate credits changed
creditTransactionSchema.pre('save', function(next) {
  if (this.isNew || this.isModified('creditsAfter') || this.isModified('creditsBefore')) {
    this.creditsChanged = this.creditsAfter - this.creditsBefore;
  }
  
  // Calculate invoice totals
  if (this.invoiceDetails) {
    const subtotal = this.invoiceDetails.subtotal || this.amount;
    const taxAmount = subtotal * (this.invoiceDetails.taxRate || 0) / 100;
    this.invoiceDetails.taxAmount = taxAmount;
    this.invoiceDetails.total = subtotal + taxAmount;
  }
  
  // Calculate payment fees
  if (this.paymentDetails && this.paymentDetails.fees) {
    const fees = this.paymentDetails.fees;
    fees.totalFees = (fees.processingFee || 0) + (fees.platformFee || 0);
  }
  
  next();
});

// Method to complete transaction
creditTransactionSchema.methods.complete = function(processingDetails = {}) {
  this.status = 'completed';
  
  if (this.paymentDetails) {
    this.paymentDetails.paymentStatus = 'succeeded';
    this.paymentDetails.paymentDate = new Date();
  }
  
  if (processingDetails.processedBy) {
    this.processing = {
      ...this.processing,
      processedBy: processingDetails.processedBy,
      processedAt: new Date(),
      processingNotes: processingDetails.notes
    };
  }
  
  return this.save();
};

// Method to fail transaction
creditTransactionSchema.methods.fail = function(reason) {
  this.status = 'failed';
  
  if (this.paymentDetails) {
    this.paymentDetails.paymentStatus = 'failed';
  }
  
  if (this.processing) {
    this.processing.processingNotes = reason;
    this.processing.processedAt = new Date();
  }
  
  return this.save();
};

// Method to refund transaction
creditTransactionSchema.methods.refund = function(refundData) {
  this.status = 'refunded';
  
  this.refundDetails = {
    ...refundData,
    refundDate: new Date(),
    refundStatus: 'pending'
  };
  
  if (this.paymentDetails) {
    this.paymentDetails.paymentStatus = 'refunded';
  }
  
  return this.save();
};

// Method to add approval
creditTransactionSchema.methods.addApproval = function(approvalData) {
  this.approvals.push({
    ...approvalData,
    approvalDate: new Date()
  });
  
  return this.save();
};

// Method to link related transaction
creditTransactionSchema.methods.linkTransaction = function(transactionId, relationship, description) {
  this.relatedTransactions.push({
    transactionId,
    relationship,
    description
  });
  
  return this.save();
};

// Method to update service usage
creditTransactionSchema.methods.updateServiceUsage = function(usageData) {
  if (!this.serviceDetails) {
    this.serviceDetails = {};
  }
  
  Object.assign(this.serviceDetails, usageData);
  
  return this.save();
};

// Method to validate transaction
creditTransactionSchema.methods.validateTransaction = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.userId) errors.push('User ID is required');
  if (!this.transactionType) errors.push('Transaction type is required');
  if (!this.transactionCategory) errors.push('Transaction category is required');
  if (this.amount === undefined || this.amount === null) errors.push('Amount is required');
  if (!this.description) errors.push('Description is required');
  
  // Business logic validation
  if (this.creditsAfter < 0 && this.transactionType !== 'penalty') {
    errors.push('Credits after transaction cannot be negative');
  }
  
  if (this.amount === 0 && this.transactionType !== 'adjustment') {
    warnings.push('Transaction amount is zero');
  }
  
  // Payment validation
  if (this.transactionType === 'purchase' && !this.paymentDetails) {
    errors.push('Payment details required for purchase transactions');
  }
  
  if (this.paymentDetails && this.paymentDetails.paymentAmount) {
    if (Math.abs(this.paymentDetails.paymentAmount - Math.abs(this.amount)) > 0.01) {
      warnings.push('Payment amount does not match transaction amount');
    }
  }
  
  // Service validation
  if (this.transactionCategory === 'service_usage' && !this.serviceDetails) {
    warnings.push('Service details recommended for service usage transactions');
  }
  
  // Date validation
  if (this.packageDetails && this.packageDetails.validUntil < new Date()) {
    warnings.push('Package has expired');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get transactions by user
creditTransactionSchema.statics.getByUser = function(userId, options = {}) {
  const { transactionType, status, startDate, endDate, limit = 50, skip = 0 } = options;
  const query = { userId, isActive: true };
  
  if (transactionType) query.transactionType = transactionType;
  if (status) query.status = status;
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get user credit balance
creditTransactionSchema.statics.getUserCreditBalance = function(userId) {
  return this.findOne(
    { userId, isActive: true },
    {},
    { sort: { createdAt: -1 } }
  ).then(transaction => {
    return transaction ? transaction.creditsAfter : 0;
  });
};

// Static method to get transaction statistics
creditTransactionSchema.statics.getTransactionStats = function(userId, period = 'month') {
  const now = new Date();
  let startDate;
  
  switch (period) {
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  
  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        createdAt: { $gte: startDate },
        isActive: true
      }
    },
    {
      $group: {
        _id: '$transactionType',
        count: { $sum: 1 },
        totalAmount: { $sum: '$amount' },
        totalCreditsChanged: { $sum: '$creditsChanged' },
        avgAmount: { $avg: '$amount' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Static method to get revenue statistics
creditTransactionSchema.statics.getRevenueStats = function(period = 'month') {
  const now = new Date();
  let startDate;
  
  switch (period) {
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  
  return this.aggregate([
    {
      $match: {
        transactionType: 'purchase',
        status: 'completed',
        createdAt: { $gte: startDate },
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        },
        totalRevenue: { $sum: '$amount' },
        transactionCount: { $sum: 1 },
        avgTransactionValue: { $avg: '$amount' }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
  ]);
};

// Static method to get pending transactions
creditTransactionSchema.statics.getPendingTransactions = function(options = {}) {
  const { limit = 100, skip = 0, olderThan } = options;
  const query = {
    status: 'pending',
    isActive: true
  };
  
  if (olderThan) {
    query.createdAt = { $lt: new Date(Date.now() - olderThan * 60 * 1000) };
  }
  
  return this.find(query)
    .sort({ createdAt: 1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('CreditTransaction', creditTransactionSchema);