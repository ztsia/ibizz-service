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
  
  // Basic Particulars (Items 1-20)
  basicParticulars: {
    companyName: { type: String, default: '' },
    registrationNo: { type: String, default: '' },
    taxIdentificationNumber: { type: String, default: '' },
    incorporatedInMalaysia: { type: Boolean, default: true },
    labuanTIN: { type: String, default: '' },
    countryOfResidence: { type: String, default: 'Malaysia' },
    employerTIN: { type: String, default: '' },
    statusOfBusiness: { type: String, default: '' },
    dateOfCommencement: { type: String, default: '' },
    accountingPeriod: { type: String, default: '' },
    basisPeriod: { type: String, default: '' },
    smeStatus: { type: Boolean, default: false }
  },

  // Section A - Statutory Income, Total Income, Chargeable Income (100% matching Excel)
  sectionA: {
    // A1 (Attachment) - PART I: Business Income, PART II: Partnership Income
    a1: {
      partI: {
        business1: { type: Number, default: 0 },
        business2: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      partII: {
        partnership1: { type: Number, default: 0 },
        partnership2: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      total: { type: Number, default: 0 }
    },
    a2: { type: Number, default: 0 },
    a3: { type: Number, default: 0 },
    a4: { type: Number, default: 0 },
    a5: { type: Number, default: 0 },
    // A6 (Attachment) - Other Statutory Income
    a6: {
      i: { type: Number, default: 0 }, // Dividend Income
      ii: { type: Number, default: 0 }, // Interest Income
      iii: { type: Number, default: 0 }, // Discounts
      iv: { type: Number, default: 0 }, // Rental Income
      v: { type: Number, default: 0 }, // Royalty Income
      vi: { type: Number, default: 0 }, // Premiums
      vii: { type: Number, default: 0 }, // Other Income
      viii: { type: Number, default: 0 }, // Additions pursuant to paragraph 43(1)(c)
      total: { type: Number, default: 0 }
    },
    a7: { type: Number, default: 0 },
    a8: { type: Number, default: 0 },
    a9: { type: Number, default: 0 },
    a10: { type: Number, default: 0 },
    // A11 (Attachment) - Prospecting / Pre-op / S60F / S60H
    a11: {
      i: { type: Number, default: 0 }, // Schedule 4 expenses
      ii: { type: Number, default: 0 }, // Schedule 4B expenses
      iii: { type: Number, default: 0 }, // Section 60F / 60H expenses (iii)
      iv: { type: Number, default: 0 }  // Section 60F / 60H expenses (iv)
    },
    a12: { type: Number, default: 0 },
    a13: { type: Number, default: 0 },
    a14: { type: Number, default: 0 },
    a15: { type: Number, default: 0 },
    a16: { type: Number, default: 0 },
    a17: { type: Number, default: 0 },
    a18: { type: Number, default: 0 },
    a19: { type: Number, default: 0 },
    a20: { type: Number, default: 0 }
  },
  
  // Section B - Tax Payable / Repayable (100% matching Excel)
  sectionB: {
    b1: { type: Number, default: 0 },
    b2: { type: mongoose.Schema.Types.Mixed, default: {} },
    b3: { type: Number, default: 0 },
    b4: { type: Number, default: 0 },
    b5: { type: Number, default: 0 },
    b6: { type: Number, default: 0 },
    b7: { type: Number, default: 0 },
    b8: { type: Number, default: 0 },
    b9: { type: Number, default: 0 },
    b10: { type: Number, default: 0 },
    b11: { type: Number, default: 0 },
    b12a: { type: Number, default: 0 },
    b12b: { type: Number, default: 0 },
    b13: { type: Number, default: 0 }
  },

  // Section G17 (Attachment) - Referenced in Excel
  g17Attachment: {
    item30: { type: Number, default: 0 }, // Net profit as per accounts
    item13: { type: Number, default: 0 }, // Non-taxable gain
    item31: { type: Number, default: 0 }  // Total Disallowable Expenses
  },

  // Legacy fields - kept for backward compatibility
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
  
  // Section B - Tax Computation (Legacy)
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

// Pre-save middleware to calculate aggregates - 100% matching Excel formulas
formCSchema.pre('save', function(next) {
  // Calculate Section A totals
  if (this.sectionA) {
    const a = this.sectionA;
    
    // A1 PART I total
    if (a.a1 && a.a1.partI) {
      a.a1.partI.total = (a.a1.partI.business1 || 0) + (a.a1.partI.business2 || 0);
    }
    
    // A1 PART II total
    if (a.a1 && a.a1.partII) {
      a.a1.partII.total = (a.a1.partII.partnership1 || 0) + (a.a1.partII.partnership2 || 0);
    }
    
    // A1 total = PART I + PART II
    if (a.a1) {
      a.a1.total = (a.a1.partI?.total || 0) + (a.a1.partII?.total || 0);
    }
    
    // A6 total
    if (a.a6) {
      a.a6.total = (a.a6.i || 0) + (a.a6.ii || 0) + (a.a6.iii || 0) + (a.a6.iv || 0) +
                    (a.a6.v || 0) + (a.a6.vi || 0) + (a.a6.vii || 0) + (a.a6.viii || 0);
    }
    
    // A3 = A1 + A2
    a.a3 = (a.a1?.total || 0) + (a.a2 || 0);
    
    // A5 = A3 - A4
    a.a5 = (a.a3 || 0) - (a.a4 || 0);
    
    // A8 = A6 total + A7
    a.a8 = (a.a6?.total || 0) + (a.a7 || 0);
    
    // A9 = A5 + A8
    a.a9 = (a.a5 || 0) + (a.a8 || 0);
    
    // A14 = A9 - (A10 + A11 total + A12 + A13)
    const a11Total = (a.a11?.i || 0) + (a.a11?.ii || 0) + (a.a11?.iii || 0) + (a.a11?.iv || 0);
    a.a14 = (a.a9 || 0) - ((a.a10 || 0) + a11Total + (a.a12 || 0) + (a.a13 || 0));
    
    // A16 = A14 - A15
    a.a16 = (a.a14 || 0) - (a.a15 || 0);
    
    // A18 = A16 + A17
    a.a18 = (a.a16 || 0) + (a.a17 || 0);
  }

  // Calculate Section B totals
  if (this.sectionB) {
    const b = this.sectionB;
    
    // B1 = A18 + A19 + A20
    if (this.sectionA) {
      b.b1 = (this.sectionA.a18 || 0) + (this.sectionA.a19 || 0) + (this.sectionA.a20 || 0);
    }
    
    // B6 = B3 - B4 - B5 (Total Income Tax Charged - Rebates = '0' if value is negative)
    b.b6 = Math.max(0, (b.b3 || 0) - (b.b4 || 0) - (b.b5 || 0));
    
    // B10 / B11 = B6 - B7 - B8 - B9 (Tax Payable / Refundable)
    const taxPayable = (b.b6 || 0) - (b.b7 || 0) - (b.b8 || 0) - (b.b9 || 0);
    if (taxPayable >= 0) {
      b.b10 = taxPayable;
      b.b11 = 0;
    } else {
      b.b10 = 0;
      b.b11 = Math.abs(taxPayable);
    }
    
    // B13 = B10 - B12a - B12b
    b.b13 = (b.b10 || 0) - (b.b12a || 0) - (b.b12b || 0);
  }

  // Legacy field calculations for backward compatibility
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

  // Sync legacy fields with new structure if new structure exists
  if (this.sectionA && this.sectionA.a1) {
    this.a1_businessIncomeMalaysia = this.sectionA.a1;
  }
  if (this.sectionA && this.sectionA.a2) {
    this.a2_businessIncomeOutsideMalaysia = this.sectionA.a2;
  }
  if (this.sectionA && this.sectionA.a16) {
    this.a18_chargeableIncome = this.sectionA.a16;
  }
  if (this.sectionB && this.sectionB.b1) {
    this.b1_totalChargeableIncome = this.sectionB.b1;
  }
  if (this.sectionB && this.sectionB.b3) {
    this.b3_totalIncomeTaxCharged = this.sectionB.b3;
  }
  if (this.sectionB && this.sectionB.b10) {
    this.b10_taxPayable = this.sectionB.b10;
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
    
    // Basic Particulars
    basicParticulars: this.basicParticulars || {},
    
    // Section A - Income (full structure)
    sectionA: this.sectionA || {},
    
    // Section B - Tax Computation (full structure)
    sectionB: this.sectionB || {},

    // Section G17 (Attachment)
    g17Attachment: this.g17Attachment || {},
    
    // Legacy Section A - Income (for backward compatibility)
    legacySectionA: {
      a1_businessIncomeMalaysia: this.a1_businessIncomeMalaysia,
      a2_businessIncomeOutsideMalaysia: this.a2_businessIncomeOutsideMalaysia,
      a3_aggregateBusinessIncome: this.a3_aggregateBusinessIncome,
      a6_otherIncomeMalaysia: this.a6_otherIncomeMalaysia,
      a7_otherIncomeOutsideMalaysia: this.a7_otherIncomeOutsideMalaysia,
      a8_aggregateOtherIncome: this.a8_aggregateOtherIncome,
      a9_aggregateIncome: this.a9_aggregateIncome,
      a18_chargeableIncome: this.a18_chargeableIncome
    },
    
    // Legacy Section B - Tax Computation (for backward compatibility)
    legacySectionB: {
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