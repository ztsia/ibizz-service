const mongoose = require('mongoose');

const incomeSchema = new mongoose.Schema({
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
  incomeType: {
    type: String,
    enum: ['salary', 'business', 'investment', 'rental', 'other'],
    required: true
  },
  incomeSource: {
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
  incomeDate: {
    type: Date,
    required: true
  },
  description: {
    type: String,
    trim: true
  },
  additionalData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
incomeSchema.index({ taxFilingId: 1, incomeType: 1 });
incomeSchema.index({ clientId: 1 });
incomeSchema.index({ incomeType: 1 });
incomeSchema.index({ incomeDate: -1 });
incomeSchema.index({ amount: -1 });
incomeSchema.index({ incomeSource: 1 });

// Virtual for formatted amount
incomeSchema.virtual('formattedAmount').get(function() {
  return `${this.currency} ${this.amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for income month/year
incomeSchema.virtual('incomeMonth').get(function() {
  return this.incomeDate.toLocaleDateString('en-MY', { year: 'numeric', month: 'long' });
});

// Virtual for income summary
incomeSchema.virtual('incomeSummary').get(function() {
  return {
    type: this.incomeType,
    source: this.incomeSource,
    amount: this.formattedAmount,
    date: this.incomeDate,
    description: this.description
  };
});

// Virtual for tax year
incomeSchema.virtual('taxYear').get(function() {
  return this.incomeDate.getFullYear();
});

// Pre-populate related data
incomeSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'taxFilingId',
    select: 'taxYear filingType filingStatus'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Method to convert to MYR
incomeSchema.methods.convertToMYR = async function(exchangeRate) {
  if (this.currency === 'MYR') {
    return this.amount;
  }
  
  if (!exchangeRate) {
    throw new Error('Exchange rate is required for currency conversion');
  }
  
  return this.amount * exchangeRate;
};

// Method to check if income is taxable
incomeSchema.methods.isTaxable = function() {
  // Basic taxability rules - can be enhanced with more complex logic
  const exemptTypes = this.additionalData.exemptTypes || [];
  
  if (exemptTypes.includes(this.incomeType)) {
    return false;
  }
  
  // Check for minimum taxable amount
  const minTaxableAmount = this.additionalData.minTaxableAmount || 0;
  if (this.amount < minTaxableAmount) {
    return false;
  }
  
  return true;
};

// Method to calculate withholding tax
incomeSchema.methods.calculateWithholdingTax = function() {
  const withholdingRates = {
    salary: 0, // Usually no withholding for salary in Malaysia
    business: 0.01, // 1% for business income
    investment: 0.1, // 10% for investment income
    rental: 0.1, // 10% for rental income
    other: 0.1 // 10% for other income
  };
  
  const rate = this.additionalData.withholdingRate || withholdingRates[this.incomeType] || 0;
  return this.amount * rate;
};

// Method to get income category for tax purposes
incomeSchema.methods.getTaxCategory = function() {
  const categoryMapping = {
    salary: 'employment_income',
    business: 'business_income',
    investment: 'investment_income',
    rental: 'rental_income',
    other: 'other_income'
  };
  
  return categoryMapping[this.incomeType] || 'other_income';
};

// Method to add additional data
incomeSchema.methods.addAdditionalData = async function(key, value) {
  if (!this.additionalData) {
    this.additionalData = {};
  }
  
  this.additionalData[key] = value;
  return await this.save();
};

// Method to check if income is from Malaysia
incomeSchema.methods.isMalaysianSource = function() {
  const malaysianSources = this.additionalData.malaysianSources || [];
  const sourceLocation = this.additionalData.sourceLocation;
  
  if (sourceLocation) {
    return sourceLocation.toLowerCase().includes('malaysia');
  }
  
  return malaysianSources.includes(this.incomeSource.toLowerCase());
};

// Method to get quarterly breakdown
incomeSchema.methods.getQuarter = function() {
  const month = this.incomeDate.getMonth() + 1; // getMonth() returns 0-11
  
  if (month <= 3) return 'Q1';
  if (month <= 6) return 'Q2';
  if (month <= 9) return 'Q3';
  return 'Q4';
};

// Method to validate income data
incomeSchema.methods.validateIncomeData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.incomeSource) errors.push('Income source is required');
  if (!this.amount || this.amount <= 0) errors.push('Amount must be greater than 0');
  if (!this.incomeDate) errors.push('Income date is required');
  
  // Business logic validation
  if (this.incomeDate > new Date()) {
    warnings.push('Income date is in the future');
  }
  
  // Amount validation based on type
  if (this.incomeType === 'salary' && this.amount > 1000000) {
    warnings.push('Salary amount seems unusually high');
  }
  
  if (this.incomeType === 'investment' && this.amount < 0) {
    errors.push('Investment income cannot be negative (use losses separately)');
  }
  
  // Currency validation
  if (this.currency !== 'MYR' && !this.additionalData.exchangeRate) {
    warnings.push('Exchange rate should be provided for foreign currency');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get income by tax filing
incomeSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
  const { incomeType, startDate, endDate } = options;
  const query = { taxFilingId };
  
  if (incomeType) query.incomeType = incomeType;
  
  if (startDate || endDate) {
    query.incomeDate = {};
    if (startDate) query.incomeDate.$gte = new Date(startDate);
    if (endDate) query.incomeDate.$lte = new Date(endDate);
  }
  
  return this.find(query).sort({ incomeDate: -1 });
};

// Static method to get income by client
incomeSchema.statics.getByClient = function(clientId, options = {}) {
  const { limit = 50, skip = 0, incomeType, taxYear } = options;
  const query = { clientId };
  
  if (incomeType) query.incomeType = incomeType;
  
  if (taxYear) {
    const startDate = new Date(taxYear, 0, 1);
    const endDate = new Date(taxYear, 11, 31);
    query.incomeDate = { $gte: startDate, $lte: endDate };
  }
  
  return this.find(query)
    .sort({ incomeDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get income summary
incomeSchema.statics.getIncomeSummary = function(taxFilingId) {
  return this.aggregate([
    { $match: { taxFilingId: mongoose.Types.ObjectId(taxFilingId) } },
    {
      $group: {
        _id: '$incomeType',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
        avgAmount: { $avg: '$amount' },
        maxAmount: { $max: '$amount' },
        minAmount: { $min: '$amount' },
        sources: { $addToSet: '$incomeSource' }
      }
    },
    {
      $addFields: {
        sourceCount: { $size: '$sources' }
      }
    },
    { $sort: { totalAmount: -1 } }
  ]);
};

// Static method to get monthly income breakdown
incomeSchema.statics.getMonthlyBreakdown = function(clientId, year) {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);
  
  return this.aggregate([
    {
      $match: {
        clientId: mongoose.Types.ObjectId(clientId),
        incomeDate: { $gte: startDate, $lte: endDate }
      }
    },
    {
      $group: {
        _id: {
          month: { $month: '$incomeDate' },
          incomeType: '$incomeType'
        },
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: '$_id.month',
        incomeTypes: {
          $push: {
            type: '$_id.incomeType',
            amount: '$totalAmount',
            count: '$count'
          }
        },
        monthlyTotal: { $sum: '$totalAmount' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to get top income sources
incomeSchema.statics.getTopIncomeSources = function(clientId, options = {}) {
  const { limit = 10, taxYear } = options;
  const matchQuery = { clientId: mongoose.Types.ObjectId(clientId) };
  
  if (taxYear) {
    const startDate = new Date(taxYear, 0, 1);
    const endDate = new Date(taxYear, 11, 31);
    matchQuery.incomeDate = { $gte: startDate, $lte: endDate };
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$incomeSource',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
        incomeTypes: { $addToSet: '$incomeType' },
        avgAmount: { $avg: '$amount' },
        lastIncomeDate: { $max: '$incomeDate' }
      }
    },
    { $sort: { totalAmount: -1 } },
    { $limit: limit }
  ]);
};

// Static method to calculate total taxable income
incomeSchema.statics.calculateTotalTaxableIncome = async function(taxFilingId) {
  const incomes = await this.find({ taxFilingId });
  
  let totalTaxable = 0;
  let totalNonTaxable = 0;
  
  for (const income of incomes) {
    if (income.isTaxable()) {
      totalTaxable += income.amount;
    } else {
      totalNonTaxable += income.amount;
    }
  }
  
  return {
    totalTaxable,
    totalNonTaxable,
    totalIncome: totalTaxable + totalNonTaxable
  };
};

// Static method to get income statistics
incomeSchema.statics.getIncomeStats = function(clientId, startDate, endDate) {
  const matchQuery = { clientId: mongoose.Types.ObjectId(clientId) };
  
  if (startDate || endDate) {
    matchQuery.incomeDate = {};
    if (startDate) matchQuery.incomeDate.$gte = new Date(startDate);
    if (endDate) matchQuery.incomeDate.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: null,
        totalIncome: { $sum: '$amount' },
        avgIncome: { $avg: '$amount' },
        maxIncome: { $max: '$amount' },
        minIncome: { $min: '$amount' },
        incomeCount: { $sum: 1 },
        uniqueSources: { $addToSet: '$incomeSource' },
        incomeTypes: { $addToSet: '$incomeType' }
      }
    },
    {
      $addFields: {
        uniqueSourceCount: { $size: '$uniqueSources' },
        incomeTypeCount: { $size: '$incomeTypes' }
      }
    }
  ]);
};

module.exports = mongoose.model('Income', incomeSchema);