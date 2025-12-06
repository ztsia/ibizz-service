const mongoose = require('mongoose');

const formCSchema = new mongoose.Schema({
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
  // Company Information
  companyName: {
    type: String,
    required: true,
    trim: true
  },
  registrationNumber: {
    type: String,
    required: true,
    trim: true
  },
  taxFileNumber: {
    type: String,
    trim: true
  },
  companyType: {
    type: String,
    enum: ['sdn_bhd', 'bhd', 'llp', 'partnership', 'sole_proprietor'],
    required: true
  },
  registeredAddress: {
    type: String,
    required: true
  },
  
  // Section A - Income
  a1_businessIncomeMalaysia: {
    type: Number,
    default: 0
  },
  a2_businessIncomeOutsideMalaysia: {
    type: Number,
    default: 0
  },
  a3_aggregateBusinessIncome: {
    type: Number,
    default: 0
  },
  a6_otherIncomeMalaysia: {
    type: Number,
    default: 0
  },
  a7_otherIncomeOutsideMalaysia: {
    type: Number,
    default: 0
  },
  a8_aggregateOtherIncome: {
    type: Number,
    default: 0
  },
  a9_aggregateIncome: {
    type: Number,
    default: 0
  },
  a18_chargeableIncome: {
    type: Number,
    default: 0
  },
  
  // Section B - Tax Computation
  b1_totalChargeableIncome: {
    type: Number,
    default: 0
  },
  b3_totalIncomeTaxCharged: {
    type: Number,
    default: 0
  },
  b10_taxPayable: {
    type: Number,
    default: 0
  },
  
  // Additional sections and data
  additionalSections: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  
  assessmentYear: {
    type: Date,
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
formCSchema.index({ taxFilingId: 1 });
formCSchema.index({ clientId: 1 });
formCSchema.index({ registrationNumber: 1 });
formCSchema.index({ assessmentYear: 1 });
formCSchema.index({ companyType: 1 });

// Virtual for total income
formCSchema.virtual('totalIncome').get(function() {
  return (this.a1_businessIncomeMalaysia || 0) + 
         (this.a2_businessIncomeOutsideMalaysia || 0) + 
         (this.a6_otherIncomeMalaysia || 0) + 
         (this.a7_otherIncomeOutsideMalaysia || 0);
});

// Virtual for total business income
formCSchema.virtual('totalBusinessIncome').get(function() {
  return (this.a1_businessIncomeMalaysia || 0) + (this.a2_businessIncomeOutsideMalaysia || 0);
});

// Virtual for total other income
formCSchema.virtual('totalOtherIncome').get(function() {
  return (this.a6_otherIncomeMalaysia || 0) + (this.a7_otherIncomeOutsideMalaysia || 0);
});

// Virtual for assessment year display
formCSchema.virtual('assessmentYearDisplay').get(function() {
  return this.assessmentYear ? this.assessmentYear.getFullYear() : '';
});

// Virtual for form summary
formCSchema.virtual('formSummary').get(function() {
  return {
    companyName: this.companyName,
    registrationNumber: this.registrationNumber,
    assessmentYear: this.assessmentYearDisplay,
    totalIncome: this.totalIncome,
    chargeableIncome: this.a18_chargeableIncome,
    taxPayable: this.b10_taxPayable
  };
});

// Pre-populate related data
formCSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'taxFilingId',
    select: 'taxYear filingStatus submissionStatus'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Pre-save middleware to calculate aggregates
formCSchema.pre('save', function(next) {
  // Calculate aggregate business income (A3)
  this.a3_aggregateBusinessIncome = 
    (this.a1_businessIncomeMalaysia || 0) + (this.a2_businessIncomeOutsideMalaysia || 0);
  
  // Calculate aggregate other income (A8)
  this.a8_aggregateOtherIncome = 
    (this.a6_otherIncomeMalaysia || 0) + (this.a7_otherIncomeOutsideMalaysia || 0);
  
  // Calculate aggregate income (A9)
  this.a9_aggregateIncome = this.a3_aggregateBusinessIncome + this.a8_aggregateOtherIncome;
  
  // Set total chargeable income (B1) same as A18 if not set
  if (!this.b1_totalChargeableIncome) {
    this.b1_totalChargeableIncome = this.a18_chargeableIncome || 0;
  }
  
  next();
});

// Method to calculate corporate tax
formCSchema.methods.calculateCorporateTax = function() {
  const chargeableIncome = this.a18_chargeableIncome || 0;
  let taxCharged = 0;
  
  // Malaysian corporate tax rates (simplified)
  if (chargeableIncome <= 600000) {
    // Small and medium companies - 17% for first RM600,000
    taxCharged = chargeableIncome * 0.17;
  } else {
    // Standard rate - 17% for first RM600,000, 24% for excess
    taxCharged = (600000 * 0.17) + ((chargeableIncome - 600000) * 0.24);
  }
  
  this.b3_totalIncomeTaxCharged = Math.round(taxCharged * 100) / 100;
  this.b10_taxPayable = this.b3_totalIncomeTaxCharged;
  
  return this.b10_taxPayable;
};

// Method to validate form data
formCSchema.methods.validateFormData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.companyName) errors.push('Company name is required');
  if (!this.registrationNumber) errors.push('Registration number is required');
  if (!this.registeredAddress) errors.push('Registered address is required');
  if (!this.assessmentYear) errors.push('Assessment year is required');
  
  // Business logic validation
  if (this.a3_aggregateBusinessIncome !== 
      ((this.a1_businessIncomeMalaysia || 0) + (this.a2_businessIncomeOutsideMalaysia || 0))) {
    errors.push('Aggregate business income (A3) calculation is incorrect');
  }
  
  if (this.a8_aggregateOtherIncome !== 
      ((this.a6_otherIncomeMalaysia || 0) + (this.a7_otherIncomeOutsideMalaysia || 0))) {
    errors.push('Aggregate other income (A8) calculation is incorrect');
  }
  
  if (this.a9_aggregateIncome !== (this.a3_aggregateBusinessIncome + this.a8_aggregateOtherIncome)) {
    errors.push('Aggregate income (A9) calculation is incorrect');
  }
  
  // Warning validations
  if (this.a18_chargeableIncome > this.a9_aggregateIncome) {
    warnings.push('Chargeable income (A18) is greater than aggregate income (A9)');
  }
  
  if (this.b1_totalChargeableIncome !== this.a18_chargeableIncome) {
    warnings.push('Total chargeable income (B1) should match chargeable income (A18)');
  }
  
  // Tax calculation validation
  const calculatedTax = this.calculateCorporateTax();
  if (Math.abs(this.b3_totalIncomeTaxCharged - calculatedTax) > 0.01) {
    warnings.push(`Calculated tax (${calculatedTax}) differs from entered tax (${this.b3_totalIncomeTaxCharged})`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Method to get completion percentage
formCSchema.methods.getCompletionPercentage = function() {
  const requiredFields = [
    'companyName', 'registrationNumber', 'registeredAddress', 'assessmentYear',
    'a1_businessIncomeMalaysia', 'a18_chargeableIncome'
  ];
  
  const completedFields = requiredFields.filter(field => {
    const value = this[field];
    return value !== null && value !== undefined && value !== '';
  });
  
  return Math.round((completedFields.length / requiredFields.length) * 100);
};

// Method to export form data
formCSchema.methods.exportFormData = function() {
  return {
    // Company Information
    companyName: this.companyName,
    registrationNumber: this.registrationNumber,
    taxFileNumber: this.taxFileNumber,
    companyType: this.companyType,
    registeredAddress: this.registeredAddress,
    assessmentYear: this.assessmentYearDisplay,
    
    // Section A - Income
    sectionA: {
      a1_businessIncomeMalaysia: this.a1_businessIncomeMalaysia,
      a2_businessIncomeOutsideMalaysia: this.a2_businessIncomeOutsideMalaysia,
      a3_aggregateBusinessIncome: this.a3_aggregateBusinessIncome,
      a6_otherIncomeMalaysia: this.a6_otherIncomeMalaysia,
      a7_otherIncomeOutsideMalaysia: this.a7_otherIncomeOutsideMalaysia,
      a8_aggregateOtherIncome: this.a8_aggregateOtherIncome,
      a9_aggregateIncome: this.a9_aggregateIncome,
      a18_chargeableIncome: this.a18_chargeableIncome
    },
    
    // Section B - Tax Computation
    sectionB: {
      b1_totalChargeableIncome: this.b1_totalChargeableIncome,
      b3_totalIncomeTaxCharged: this.b3_totalIncomeTaxCharged,
      b10_taxPayable: this.b10_taxPayable
    },
    
    // Summary
    summary: {
      totalIncome: this.totalIncome,
      totalBusinessIncome: this.totalBusinessIncome,
      totalOtherIncome: this.totalOtherIncome,
      chargeableIncome: this.a18_chargeableIncome,
      taxPayable: this.b10_taxPayable
    },
    
    additionalSections: this.additionalSections
  };
};

// Method to update additional section
formCSchema.methods.updateAdditionalSection = async function(sectionName, sectionData) {
  if (!this.additionalSections) {
    this.additionalSections = {};
  }
  
  this.additionalSections[sectionName] = sectionData;
  
  return await this.save();
};

// Static method to get forms by assessment year
formCSchema.statics.getByAssessmentYear = function(year, options = {}) {
  const { companyType, limit = 50, skip = 0 } = options;
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);
  
  const query = {
    assessmentYear: {
      $gte: startDate,
      $lte: endDate
    }
  };
  
  if (companyType) query.companyType = companyType;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get forms by client
formCSchema.statics.getByClient = function(clientId, options = {}) {
  const { limit = 10, skip = 0 } = options;
  
  return this.find({ clientId })
    .sort({ assessmentYear: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get tax statistics
formCSchema.statics.getTaxStatistics = function(year) {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);
  
  return this.aggregate([
    {
      $match: {
        assessmentYear: {
          $gte: startDate,
          $lte: endDate
        }
      }
    },
    {
      $group: {
        _id: '$companyType',
        totalForms: { $sum: 1 },
        totalIncome: { $sum: '$a9_aggregateIncome' },
        totalChargeableIncome: { $sum: '$a18_chargeableIncome' },
        totalTaxPayable: { $sum: '$b10_taxPayable' },
        avgIncome: { $avg: '$a9_aggregateIncome' },
        avgTaxPayable: { $avg: '$b10_taxPayable' }
      }
    },
    {
      $addFields: {
        avgTaxRate: {
          $cond: {
            if: { $gt: ['$totalChargeableIncome', 0] },
            then: { $divide: ['$totalTaxPayable', '$totalChargeableIncome'] },
            else: 0
          }
        }
      }
    },
    { $sort: { totalForms: -1 } }
  ]);
};

// Static method to find forms requiring review
formCSchema.statics.getFormsRequiringReview = function(options = {}) {
  const { limit = 20, skip = 0 } = options;
  
  return this.aggregate([
    {
      $addFields: {
        validation: {
          $function: {
            body: function(doc) {
              // Basic validation logic
              const errors = [];
              
              if (doc.a18_chargeableIncome > doc.a9_aggregateIncome) {
                errors.push('Chargeable income exceeds aggregate income');
              }
              
              if (doc.b1_totalChargeableIncome !== doc.a18_chargeableIncome) {
                errors.push('Inconsistent chargeable income values');
              }
              
              return errors;
            },
            args: ['$$ROOT'],
            lang: 'js'
          }
        }
      }
    },
    {
      $match: {
        'validation.0': { $exists: true }
      }
    },
    { $sort: { createdAt: -1 } },
    { $skip: skip },
    { $limit: limit }
  ]);
};

module.exports = mongoose.model('FormC', formCSchema);