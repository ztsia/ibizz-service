const mongoose = require('mongoose');

const deductionSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  taxRuleId: {
    type: String,
    ref: 'TaxRules'
  },
  deductionType: {
    type: String,
    enum: ['business', 'personal', 'charitable', 'medical'],
    required: true
  },
  deductionName: {
    type: String,
    required: true,
    trim: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'MYR',
    enum: ['MYR', 'USD', 'SGD', 'EUR', 'GBP', 'JPY', 'CNY']
  },
  description: {
    type: String,
    trim: true
  },
  supportingData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  isVerified: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
deductionSchema.index({ taxFilingId: 1, deductionType: 1 });
deductionSchema.index({ clientId: 1 });
deductionSchema.index({ deductionType: 1 });
deductionSchema.index({ taxRuleId: 1 });
deductionSchema.index({ amount: -1 });
deductionSchema.index({ isVerified: 1 });
deductionSchema.index({ deductionName: 1 });

// Virtual for formatted amount
deductionSchema.virtual('formattedAmount').get(function() {
  return `${this.currency} ${this.amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for deduction summary
deductionSchema.virtual('deductionSummary').get(function() {
  return {
    name: this.deductionName,
    type: this.deductionType,
    amount: this.formattedAmount,
    isVerified: this.isVerified,
    description: this.description
  };
});

// Virtual for verification status
deductionSchema.virtual('verificationStatus').get(function() {
  return this.isVerified ? 'Verified' : 'Pending Verification';
});

// Pre-populate related data
deductionSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'taxFilingId',
    select: 'taxYear filingType filingStatus'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'taxRuleId',
    select: 'ruleId section title'
  });
  next();
});

// Method to verify deduction
deductionSchema.methods.verify = async function(verifiedBy) {
  this.isVerified = true;
  
  if (!this.supportingData) {
    this.supportingData = {};
  }
  
  this.supportingData.verifiedBy = verifiedBy;
  this.supportingData.verifiedAt = new Date();
  
  return await this.save();
};

// Method to unverify deduction
deductionSchema.methods.unverify = async function(reason = '') {
  this.isVerified = false;
  
  if (!this.supportingData) {
    this.supportingData = {};
  }
  
  this.supportingData.unverifiedAt = new Date();
  this.supportingData.unverificationReason = reason;
  
  return await this.save();
};

// Method to check if deduction is allowable
deductionSchema.methods.isAllowable = function(totalIncome = 0) {
  // Basic allowability rules - can be enhanced with more complex logic
  const deductionLimits = {
    charitable: totalIncome * 0.1, // 10% of total income for charitable donations
    medical: 8000, // RM8,000 for medical expenses
    personal: 9000, // RM9,000 for personal relief
    business: totalIncome // Business expenses can be up to total business income
  };
  
  const limit = this.supportingData.customLimit || deductionLimits[this.deductionType];
  
  if (limit && this.amount > limit) {
    return {
      allowable: false,
      allowableAmount: limit,
      excessAmount: this.amount - limit,
      reason: `Exceeds maximum allowable limit of ${this.currency} ${limit.toLocaleString('en-MY')}`
    };
  }
  
  return {
    allowable: true,
    allowableAmount: this.amount,
    excessAmount: 0
  };
};

// Method to calculate allowable deduction
deductionSchema.methods.calculateAllowableAmount = function(totalIncome = 0) {
  const allowabilityCheck = this.isAllowable(totalIncome);
  return allowabilityCheck.allowableAmount;
};

// Method to add supporting document
deductionSchema.methods.addSupportingDocument = async function(documentInfo) {
  if (!this.supportingData) {
    this.supportingData = {};
  }
  
  if (!this.supportingData.documents) {
    this.supportingData.documents = [];
  }
  
  this.supportingData.documents.push({
    ...documentInfo,
    uploadedAt: new Date()
  });
  
  return await this.save();
};

// Method to get applicable tax rule
deductionSchema.methods.getApplicableTaxRule = async function() {
  if (this.taxRuleId) {
    const TaxRules = require('./TaxRules');
    return await TaxRules.findOne({ ruleId: this.taxRuleId });
  }
  
  return null;
};

// Method to validate deduction
deductionSchema.methods.validateDeduction = function(totalIncome = 0) {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.deductionName) errors.push('Deduction name is required');
  if (!this.amount || this.amount <= 0) errors.push('Amount must be greater than 0');
  if (!this.deductionType) errors.push('Deduction type is required');
  
  // Business logic validation
  const allowabilityCheck = this.isAllowable(totalIncome);
  if (!allowabilityCheck.allowable) {
    warnings.push(allowabilityCheck.reason);
  }
  
  // Verification warnings
  if (!this.isVerified && this.amount > 1000) {
    warnings.push('Large deduction amount should be verified');
  }
  
  // Supporting document warnings
  if (!this.supportingData.documents || this.supportingData.documents.length === 0) {
    if (this.deductionType === 'medical' || this.deductionType === 'charitable') {
      warnings.push('Supporting documents recommended for this deduction type');
    }
  }
  
  // Currency validation
  if (this.currency !== 'MYR' && !this.supportingData.exchangeRate) {
    warnings.push('Exchange rate should be provided for foreign currency');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Method to convert to MYR
deductionSchema.methods.convertToMYR = async function(exchangeRate) {
  if (this.currency === 'MYR') {
    return this.amount;
  }
  
  if (!exchangeRate) {
    throw new Error('Exchange rate is required for currency conversion');
  }
  
  return this.amount * exchangeRate;
};

// Method to get deduction category for tax purposes
deductionSchema.methods.getTaxCategory = function() {
  const categoryMapping = {
    business: 'business_expenses',
    personal: 'personal_reliefs',
    charitable: 'charitable_donations',
    medical: 'medical_expenses'
  };
  
  return categoryMapping[this.deductionType] || 'other_deductions';
};

// Static method to get deductions by tax filing
deductionSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
  const { deductionType, isVerified } = options;
  const query = { taxFilingId };
  
  if (deductionType) query.deductionType = deductionType;
  if (isVerified !== undefined) query.isVerified = isVerified;
  
  return this.find(query).sort({ amount: -1 });
};

// Static method to get deductions by client
deductionSchema.statics.getByClient = function(clientId, options = {}) {
  const { limit = 50, skip = 0, deductionType, taxYear } = options;
  const query = { clientId };
  
  if (deductionType) query.deductionType = deductionType;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get deduction summary
deductionSchema.statics.getDeductionSummary = function(taxFilingId) {
  return this.aggregate([
    { $match: { taxFilingId: mongoose.Types.ObjectId(taxFilingId) } },
    {
      $group: {
        _id: '$deductionType',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
        verifiedAmount: {
          $sum: {
            $cond: [{ $eq: ['$isVerified', true] }, '$amount', 0]
          }
        },
        verifiedCount: {
          $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] }
        },
        avgAmount: { $avg: '$amount' },
        maxAmount: { $max: '$amount' }
      }
    },
    {
      $addFields: {
        verificationRate: {
          $cond: {
            if: { $gt: ['$count', 0] },
            then: { $divide: ['$verifiedCount', '$count'] },
            else: 0
          }
        }
      }
    },
    { $sort: { totalAmount: -1 } }
  ]);
};

// Static method to calculate total allowable deductions
deductionSchema.statics.calculateTotalAllowableDeductions = async function(taxFilingId, totalIncome = 0) {
  const deductions = await this.find({ taxFilingId });
  
  let totalAllowable = 0;
  let totalClaimed = 0;
  let totalExcess = 0;
  const breakdown = {};
  
  for (const deduction of deductions) {
    const allowabilityCheck = deduction.isAllowable(totalIncome);
    
    totalClaimed += deduction.amount;
    totalAllowable += allowabilityCheck.allowableAmount;
    totalExcess += allowabilityCheck.excessAmount;
    
    if (!breakdown[deduction.deductionType]) {
      breakdown[deduction.deductionType] = {
        claimed: 0,
        allowable: 0,
        excess: 0,
        count: 0
      };
    }
    
    breakdown[deduction.deductionType].claimed += deduction.amount;
    breakdown[deduction.deductionType].allowable += allowabilityCheck.allowableAmount;
    breakdown[deduction.deductionType].excess += allowabilityCheck.excessAmount;
    breakdown[deduction.deductionType].count += 1;
  }
  
  return {
    totalClaimed,
    totalAllowable,
    totalExcess,
    breakdown
  };
};

// Static method to get unverified deductions
deductionSchema.statics.getUnverifiedDeductions = function(options = {}) {
  const { limit = 50, skip = 0, clientId, minAmount = 0 } = options;
  const query = {
    isVerified: false,
    amount: { $gte: minAmount }
  };
  
  if (clientId) query.clientId = clientId;
  
  return this.find(query)
    .sort({ amount: -1, createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get deductions by tax rule
deductionSchema.statics.getByTaxRule = function(taxRuleId, options = {}) {
  const { limit = 50, skip = 0 } = options;
  
  return this.find({ taxRuleId })
    .sort({ amount: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get top deduction categories
deductionSchema.statics.getTopDeductionCategories = function(clientId, options = {}) {
  const { limit = 10, taxYear } = options;
  const matchQuery = { clientId: mongoose.Types.ObjectId(clientId) };
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$deductionName',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
        deductionType: { $first: '$deductionType' },
        avgAmount: { $avg: '$amount' },
        verifiedCount: {
          $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] }
        }
      }
    },
    {
      $addFields: {
        verificationRate: {
          $cond: {
            if: { $gt: ['$count', 0] },
            then: { $divide: ['$verifiedCount', '$count'] },
            else: 0
          }
        }
      }
    },
    { $sort: { totalAmount: -1 } },
    { $limit: limit }
  ]);
};

// Static method to get deduction statistics
deductionSchema.statics.getDeductionStats = function(clientId, startDate, endDate) {
  const matchQuery = { clientId: mongoose.Types.ObjectId(clientId) };
  
  if (startDate || endDate) {
    matchQuery.createdAt = {};
    if (startDate) matchQuery.createdAt.$gte = new Date(startDate);
    if (endDate) matchQuery.createdAt.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: null,
        totalDeductions: { $sum: '$amount' },
        avgDeduction: { $avg: '$amount' },
        maxDeduction: { $max: '$amount' },
        minDeduction: { $min: '$amount' },
        deductionCount: { $sum: 1 },
        verifiedDeductions: {
          $sum: {
            $cond: [{ $eq: ['$isVerified', true] }, '$amount', 0]
          }
        },
        verifiedCount: {
          $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] }
        },
        deductionTypes: { $addToSet: '$deductionType' }
      }
    },
    {
      $addFields: {
        verificationRate: {
          $cond: {
            if: { $gt: ['$deductionCount', 0] },
            then: { $divide: ['$verifiedCount', '$deductionCount'] },
            else: 0
          }
        },
        deductionTypeCount: { $size: '$deductionTypes' }
      }
    }
  ]);
};

module.exports = mongoose.model('Deduction', deductionSchema);