const mongoose = require('mongoose');

const taxCalculationSchema = new mongoose.Schema({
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
  calculationType: {
    type: String,
    enum: ['income', 'deduction', 'liability', 'refund'],
    required: true
  },
  inputData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  calculationSteps: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  resultAmount: {
    type: Number,
    required: true,
    default: 0
  },
  breakdown: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  calculationDate: {
    type: Date,
    default: Date.now
  },
  isFinal: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
taxCalculationSchema.index({ taxFilingId: 1, calculationType: 1 });
taxCalculationSchema.index({ clientId: 1 });
taxCalculationSchema.index({ calculationType: 1 });
taxCalculationSchema.index({ calculationDate: -1 });
taxCalculationSchema.index({ isFinal: 1 });

// Virtual for calculation summary
taxCalculationSchema.virtual('calculationSummary').get(function() {
  return {
    type: this.calculationType,
    amount: this.resultAmount,
    date: this.calculationDate,
    isFinal: this.isFinal,
    hasBreakdown: Object.keys(this.breakdown || {}).length > 0
  };
});

// Virtual for formatted amount
taxCalculationSchema.virtual('formattedAmount').get(function() {
  return `RM ${this.resultAmount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for calculation age
taxCalculationSchema.virtual('calculationAge').get(function() {
  const now = new Date();
  const diffMs = now - this.calculationDate;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
});

// Pre-populate related data
taxCalculationSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'taxFilingId',
    select: 'taxYear filingType filingStatus'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Method to add calculation step
taxCalculationSchema.methods.addCalculationStep = async function(stepName, stepData) {
  if (!this.calculationSteps) {
    this.calculationSteps = {};
  }
  
  this.calculationSteps[stepName] = {
    ...stepData,
    timestamp: new Date()
  };
  
  return await this.save();
};

// Method to update breakdown
taxCalculationSchema.methods.updateBreakdown = async function(breakdownData) {
  this.breakdown = { ...this.breakdown, ...breakdownData };
  return await this.save();
};

// Method to finalize calculation
taxCalculationSchema.methods.finalize = async function() {
  this.isFinal = true;
  this.calculationDate = new Date();
  
  return await this.save();
};

// Method to recalculate based on input data
taxCalculationSchema.methods.recalculate = async function() {
  let newAmount = 0;
  const steps = {};
  const breakdown = {};
  
  switch (this.calculationType) {
    case 'income':
      newAmount = this.calculateIncome(steps, breakdown);
      break;
    case 'deduction':
      newAmount = this.calculateDeductions(steps, breakdown);
      break;
    case 'liability':
      newAmount = this.calculateTaxLiability(steps, breakdown);
      break;
    case 'refund':
      newAmount = this.calculateRefund(steps, breakdown);
      break;
  }
  
  this.resultAmount = newAmount;
  this.calculationSteps = steps;
  this.breakdown = breakdown;
  this.calculationDate = new Date();
  
  return await this.save();
};

// Method to calculate income
taxCalculationSchema.methods.calculateIncome = function(steps, breakdown) {
  const inputData = this.inputData || {};
  let totalIncome = 0;
  
  // Business income
  const businessIncome = (inputData.businessIncomeMalaysia || 0) + 
                        (inputData.businessIncomeOutside || 0);
  totalIncome += businessIncome;
  breakdown.businessIncome = businessIncome;
  steps.businessIncome = {
    description: 'Calculate total business income',
    calculation: `${inputData.businessIncomeMalaysia || 0} + ${inputData.businessIncomeOutside || 0}`,
    result: businessIncome
  };
  
  // Other income
  const otherIncome = (inputData.otherIncomeMalaysia || 0) + 
                     (inputData.otherIncomeOutside || 0);
  totalIncome += otherIncome;
  breakdown.otherIncome = otherIncome;
  steps.otherIncome = {
    description: 'Calculate total other income',
    calculation: `${inputData.otherIncomeMalaysia || 0} + ${inputData.otherIncomeOutside || 0}`,
    result: otherIncome
  };
  
  // Investment income
  if (inputData.investmentIncome) {
    totalIncome += inputData.investmentIncome;
    breakdown.investmentIncome = inputData.investmentIncome;
    steps.investmentIncome = {
      description: 'Add investment income',
      calculation: inputData.investmentIncome.toString(),
      result: inputData.investmentIncome
    };
  }
  
  steps.totalIncome = {
    description: 'Calculate total income',
    calculation: `${businessIncome} + ${otherIncome} + ${inputData.investmentIncome || 0}`,
    result: totalIncome
  };
  
  return Math.round(totalIncome * 100) / 100;
};

// Method to calculate deductions
taxCalculationSchema.methods.calculateDeductions = function(steps, breakdown) {
  const inputData = this.inputData || {};
  let totalDeductions = 0;
  
  // Business expenses
  if (inputData.businessExpenses) {
    totalDeductions += inputData.businessExpenses;
    breakdown.businessExpenses = inputData.businessExpenses;
    steps.businessExpenses = {
      description: 'Business expenses deduction',
      calculation: inputData.businessExpenses.toString(),
      result: inputData.businessExpenses
    };
  }
  
  // Depreciation
  if (inputData.depreciation) {
    totalDeductions += inputData.depreciation;
    breakdown.depreciation = inputData.depreciation;
    steps.depreciation = {
      description: 'Depreciation deduction',
      calculation: inputData.depreciation.toString(),
      result: inputData.depreciation
    };
  }
  
  // Charitable donations
  if (inputData.charitableDonations) {
    const donationLimit = (inputData.totalIncome || 0) * 0.1; // 10% limit
    const allowableDeduction = Math.min(inputData.charitableDonations, donationLimit);
    totalDeductions += allowableDeduction;
    breakdown.charitableDonations = allowableDeduction;
    steps.charitableDonations = {
      description: 'Charitable donations (limited to 10% of income)',
      calculation: `min(${inputData.charitableDonations}, ${donationLimit})`,
      result: allowableDeduction
    };
  }
  
  // Personal reliefs (for individual)
  if (inputData.personalReliefs) {
    totalDeductions += inputData.personalReliefs;
    breakdown.personalReliefs = inputData.personalReliefs;
    steps.personalReliefs = {
      description: 'Personal reliefs',
      calculation: inputData.personalReliefs.toString(),
      result: inputData.personalReliefs
    };
  }
  
  steps.totalDeductions = {
    description: 'Calculate total deductions',
    calculation: Object.values(breakdown).join(' + '),
    result: totalDeductions
  };
  
  return Math.round(totalDeductions * 100) / 100;
};

// Method to calculate tax liability
taxCalculationSchema.methods.calculateTaxLiability = function(steps, breakdown) {
  const inputData = this.inputData || {};
  const chargeableIncome = inputData.chargeableIncome || 0;
  const filingType = inputData.filingType || 'corporate';
  
  let taxLiability = 0;
  
  if (filingType === 'corporate') {
    // Malaysian corporate tax rates
    if (chargeableIncome <= 600000) {
      // Small and medium companies - 17%
      taxLiability = chargeableIncome * 0.17;
      breakdown.taxRate = '17%';
      breakdown.applicableIncome = chargeableIncome;
      steps.corporateTax = {
        description: 'Corporate tax calculation (SME rate)',
        calculation: `${chargeableIncome} × 17%`,
        result: taxLiability
      };
    } else {
      // Standard rate - 17% for first RM600,000, 24% for excess
      const firstTier = 600000 * 0.17;
      const secondTier = (chargeableIncome - 600000) * 0.24;
      taxLiability = firstTier + secondTier;
      
      breakdown.firstTierTax = firstTier;
      breakdown.secondTierTax = secondTier;
      breakdown.firstTierRate = '17%';
      breakdown.secondTierRate = '24%';
      
      steps.corporateTax = {
        description: 'Corporate tax calculation (standard rates)',
        calculation: `(600,000 × 17%) + (${chargeableIncome - 600000} × 24%)`,
        result: taxLiability
      };
    }
  } else if (filingType === 'individual') {
    // Malaysian individual tax rates (simplified)
    if (chargeableIncome <= 5000) {
      taxLiability = 0;
    } else if (chargeableIncome <= 20000) {
      taxLiability = (chargeableIncome - 5000) * 0.01;
    } else if (chargeableIncome <= 35000) {
      taxLiability = 150 + (chargeableIncome - 20000) * 0.03;
    } else if (chargeableIncome <= 50000) {
      taxLiability = 600 + (chargeableIncome - 35000) * 0.08;
    } else {
      // Progressive rates continue...
      taxLiability = 1800 + (chargeableIncome - 50000) * 0.13;
    }
    
    breakdown.individualTax = taxLiability;
    steps.individualTax = {
      description: 'Individual tax calculation (progressive rates)',
      calculation: `Progressive rate calculation for RM${chargeableIncome}`,
      result: taxLiability
    };
  }
  
  // Apply tax credits if any
  if (inputData.taxCredits) {
    taxLiability -= inputData.taxCredits;
    breakdown.taxCredits = inputData.taxCredits;
    steps.taxCredits = {
      description: 'Apply tax credits',
      calculation: `${taxLiability + inputData.taxCredits} - ${inputData.taxCredits}`,
      result: taxLiability
    };
  }
  
  // Ensure tax liability is not negative
  taxLiability = Math.max(0, taxLiability);
  
  steps.finalTaxLiability = {
    description: 'Final tax liability',
    calculation: 'After applying all rates and credits',
    result: taxLiability
  };
  
  return Math.round(taxLiability * 100) / 100;
};

// Method to calculate refund
taxCalculationSchema.methods.calculateRefund = function(steps, breakdown) {
  const inputData = this.inputData || {};
  const taxLiability = inputData.taxLiability || 0;
  const taxPaid = inputData.taxPaid || 0;
  const withholding = inputData.withholdingTax || 0;
  
  const totalPaid = taxPaid + withholding;
  const refundAmount = Math.max(0, totalPaid - taxLiability);
  
  breakdown.taxLiability = taxLiability;
  breakdown.taxPaid = taxPaid;
  breakdown.withholdingTax = withholding;
  breakdown.totalPaid = totalPaid;
  breakdown.refundAmount = refundAmount;
  
  steps.refundCalculation = {
    description: 'Calculate tax refund',
    calculation: `max(0, ${totalPaid} - ${taxLiability})`,
    result: refundAmount
  };
  
  return Math.round(refundAmount * 100) / 100;
};

// Method to export calculation details
taxCalculationSchema.methods.exportDetails = function() {
  return {
    calculationType: this.calculationType,
    resultAmount: this.resultAmount,
    formattedAmount: this.formattedAmount,
    calculationDate: this.calculationDate,
    isFinal: this.isFinal,
    inputData: this.inputData,
    calculationSteps: this.calculationSteps,
    breakdown: this.breakdown,
    summary: this.calculationSummary
  };
};

// Static method to get calculations by filing
taxCalculationSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
  const { calculationType, isFinal } = options;
  const query = { taxFilingId };
  
  if (calculationType) query.calculationType = calculationType;
  if (isFinal !== undefined) query.isFinal = isFinal;
  
  return this.find(query).sort({ calculationDate: -1 });
};

// Static method to get latest calculation
taxCalculationSchema.statics.getLatestCalculation = function(taxFilingId, calculationType) {
  return this.findOne({ taxFilingId, calculationType })
    .sort({ calculationDate: -1 });
};

// Static method to get calculation summary
taxCalculationSchema.statics.getCalculationSummary = function(taxFilingId) {
  return this.aggregate([
    { $match: { taxFilingId: mongoose.Types.ObjectId(taxFilingId) } },
    {
      $group: {
        _id: '$calculationType',
        latestAmount: { $first: '$resultAmount' },
        latestDate: { $first: '$calculationDate' },
        isFinal: { $first: '$isFinal' },
        calculationCount: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to get client calculation history
taxCalculationSchema.statics.getClientHistory = function(clientId, options = {}) {
  const { limit = 50, skip = 0, calculationType } = options;
  const query = { clientId };
  
  if (calculationType) query.calculationType = calculationType;
  
  return this.find(query)
    .sort({ calculationDate: -1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('TaxCalculation', taxCalculationSchema);