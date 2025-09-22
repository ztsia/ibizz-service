const mongoose = require('mongoose');

const dependentSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  dateOfBirth: {
    type: Date,
    required: true
  },
  relationship: {
    type: String,
    enum: ['spouse', 'child', 'parent', 'other'],
    required: true
  },
  socialSecurityNumber: {
    type: String,
    trim: true
  },
  isStudent: {
    type: Boolean,
    default: false
  },
  livedWithTaxpayer: {
    type: Boolean,
    default: true
  },
  supportAmount: {
    type: Number,
    default: 0,
    min: 0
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
dependentSchema.index({ clientId: 1 });
dependentSchema.index({ relationship: 1 });
dependentSchema.index({ isActive: 1 });
dependentSchema.index({ dateOfBirth: 1 });
dependentSchema.index({ isStudent: 1 });
dependentSchema.index({ firstName: 1, lastName: 1 });

// Virtual for full name
dependentSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for age
dependentSchema.virtual('age').get(function() {
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
});

// Virtual for formatted support amount
dependentSchema.virtual('formattedSupportAmount').get(function() {
  return `RM ${this.supportAmount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for dependent summary
dependentSchema.virtual('dependentSummary').get(function() {
  return {
    name: this.fullName,
    relationship: this.relationship,
    age: this.age,
    isStudent: this.isStudent,
    supportAmount: this.formattedSupportAmount,
    isActive: this.isActive
  };
});

// Virtual for tax relief eligibility
dependentSchema.virtual('taxReliefEligibility').get(function() {
  return this.checkTaxReliefEligibility();
});

// Pre-populate client data
dependentSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Method to check tax relief eligibility
dependentSchema.methods.checkTaxReliefEligibility = function() {
  const eligibility = {
    isEligible: false,
    reliefAmount: 0,
    reasons: []
  };
  
  // Malaysian tax relief rules (simplified)
  switch (this.relationship) {
    case 'spouse':
      if (this.isActive) {
        eligibility.isEligible = true;
        eligibility.reliefAmount = 4000; // RM4,000 for spouse
        eligibility.reasons.push('Spouse relief');
      }
      break;
      
    case 'child':
      if (this.age < 18 || (this.isStudent && this.age < 26)) {
        eligibility.isEligible = true;
        eligibility.reliefAmount = 2000; // RM2,000 per child
        eligibility.reasons.push('Child relief');
        
        if (this.age < 2) {
          eligibility.reliefAmount += 1000; // Additional RM1,000 for child under 2
          eligibility.reasons.push('Additional relief for child under 2');
        }
        
        if (this.isStudent && this.age >= 18) {
          eligibility.reasons.push('Student child relief');
        }
      }
      break;
      
    case 'parent':
      if (this.age >= 60) {
        eligibility.isEligible = true;
        eligibility.reliefAmount = 1500; // RM1,500 for parent over 60
        eligibility.reasons.push('Parent relief (age 60+)');
      }
      break;
      
    case 'other':
      // Other dependents may qualify under specific conditions
      if (this.supportAmount >= 2000) {
        eligibility.isEligible = true;
        eligibility.reliefAmount = 1000; // RM1,000 for other dependents
        eligibility.reasons.push('Other dependent relief');
      }
      break;
  }
  
  // Additional conditions
  if (!this.livedWithTaxpayer && this.relationship !== 'parent') {
    eligibility.isEligible = false;
    eligibility.reliefAmount = 0;
    eligibility.reasons = ['Must live with taxpayer'];
  }
  
  return eligibility;
};

// Method to calculate total support provided
dependentSchema.methods.calculateAnnualSupport = function(additionalExpenses = []) {
  let totalSupport = this.supportAmount;
  
  // Add additional expenses if provided
  additionalExpenses.forEach(expense => {
    totalSupport += expense.amount || 0;
  });
  
  return totalSupport;
};

// Method to check if dependent qualifies as child
dependentSchema.methods.isQualifyingChild = function() {
  return this.relationship === 'child' && 
         (this.age < 18 || (this.isStudent && this.age < 26)) &&
         this.livedWithTaxpayer;
};

// Method to check if dependent qualifies as relative
dependentSchema.methods.isQualifyingRelative = function() {
  const minimumSupport = 2000; // Minimum support amount
  
  return this.supportAmount >= minimumSupport &&
         this.relationship !== 'child' &&
         this.isActive;
};

// Method to update support amount
dependentSchema.methods.updateSupportAmount = async function(newAmount, description = '') {
  const oldAmount = this.supportAmount;
  this.supportAmount = newAmount;
  
  // Log the change if needed
  const changeLog = {
    oldAmount,
    newAmount,
    description,
    updatedAt: new Date()
  };
  
  return await this.save();
};

// Method to deactivate dependent
dependentSchema.methods.deactivate = async function(reason = '') {
  this.isActive = false;
  
  // Could add deactivation reason to a metadata field
  return await this.save();
};

// Method to reactivate dependent
dependentSchema.methods.reactivate = async function() {
  this.isActive = true;
  return await this.save();
};

// Method to validate dependent data
dependentSchema.methods.validateDependentData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.firstName) errors.push('First name is required');
  if (!this.lastName) errors.push('Last name is required');
  if (!this.dateOfBirth) errors.push('Date of birth is required');
  if (!this.relationship) errors.push('Relationship is required');
  
  // Business logic validation
  if (this.dateOfBirth > new Date()) {
    errors.push('Date of birth cannot be in the future');
  }
  
  if (this.age > 150) {
    errors.push('Age seems unrealistic');
  }
  
  if (this.supportAmount < 0) {
    errors.push('Support amount cannot be negative');
  }
  
  // Warning validations
  if (this.relationship === 'child' && this.age > 26) {
    warnings.push('Child over 26 may not qualify for tax relief');
  }
  
  if (this.relationship === 'spouse' && this.age < 18) {
    warnings.push('Spouse age seems unusually young');
  }
  
  if (this.isStudent && this.age > 30) {
    warnings.push('Student status at this age may need verification');
  }
  
  if (!this.livedWithTaxpayer && this.relationship === 'child') {
    warnings.push('Child not living with taxpayer may affect tax relief eligibility');
  }
  
  if (this.supportAmount > 50000) {
    warnings.push('Support amount seems unusually high');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get dependents by client
dependentSchema.statics.getByClient = function(clientId, options = {}) {
  const { relationship, isActive = true, isStudent } = options;
  const query = { clientId, isActive };
  
  if (relationship) query.relationship = relationship;
  if (isStudent !== undefined) query.isStudent = isStudent;
  
  return this.find(query).sort({ relationship: 1, dateOfBirth: 1 });
};

// Static method to get qualifying children
dependentSchema.statics.getQualifyingChildren = function(clientId) {
  const eighteenYearsAgo = new Date();
  eighteenYearsAgo.setFullYear(eighteenYearsAgo.getFullYear() - 18);
  
  const twentySixYearsAgo = new Date();
  twentySixYearsAgo.setFullYear(twentySixYearsAgo.getFullYear() - 26);
  
  return this.find({
    clientId: mongoose.Types.ObjectId(clientId),
    relationship: 'child',
    isActive: true,
    livedWithTaxpayer: true,
    $or: [
      { dateOfBirth: { $gte: eighteenYearsAgo } }, // Under 18
      {
        dateOfBirth: { $gte: twentySixYearsAgo }, // Under 26
        isStudent: true
      }
    ]
  }).sort({ dateOfBirth: -1 });
};

// Static method to calculate total tax relief
dependentSchema.statics.calculateTotalTaxRelief = async function(clientId) {
  const dependents = await this.find({ clientId, isActive: true });
  
  let totalRelief = 0;
  const reliefBreakdown = [];
  
  for (const dependent of dependents) {
    const eligibility = dependent.checkTaxReliefEligibility();
    
    if (eligibility.isEligible) {
      totalRelief += eligibility.reliefAmount;
      reliefBreakdown.push({
        dependent: dependent.fullName,
        relationship: dependent.relationship,
        reliefAmount: eligibility.reliefAmount,
        reasons: eligibility.reasons
      });
    }
  }
  
  return {
    totalRelief,
    reliefBreakdown,
    dependentCount: dependents.length,
    eligibleCount: reliefBreakdown.length
  };
};

// Static method to get dependent statistics
dependentSchema.statics.getDependentStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $group: {
        _id: '$relationship',
        count: { $sum: 1 },
        totalSupport: { $sum: '$supportAmount' },
        avgAge: {
          $avg: {
            $divide: [
              { $subtract: [new Date(), '$dateOfBirth'] },
              1000 * 60 * 60 * 24 * 365.25
            ]
          }
        },
        studentCount: {
          $sum: { $cond: [{ $eq: ['$isStudent', true] }, 1, 0] }
        },
        livingWithTaxpayerCount: {
          $sum: { $cond: [{ $eq: ['$livedWithTaxpayer', true] }, 1, 0] }
        }
      }
    },
    {
      $addFields: {
        avgSupport: {
          $cond: {
            if: { $gt: ['$count', 0] },
            then: { $divide: ['$totalSupport', '$count'] },
            else: 0
          }
        }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Static method to get dependents by age group
dependentSchema.statics.getDependentsByAgeGroup = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $addFields: {
        age: {
          $divide: [
            { $subtract: [new Date(), '$dateOfBirth'] },
            1000 * 60 * 60 * 24 * 365.25
          ]
        }
      }
    },
    {
      $addFields: {
        ageGroup: {
          $switch: {
            branches: [
              { case: { $lt: ['$age', 2] }, then: 'Under 2' },
              { case: { $lt: ['$age', 18] }, then: 'Child (2-17)' },
              { case: { $lt: ['$age', 26] }, then: 'Young Adult (18-25)' },
              { case: { $lt: ['$age', 60] }, then: 'Adult (26-59)' },
              { case: { $gte: ['$age', 60] }, then: 'Senior (60+)' }
            ],
            default: 'Unknown'
          }
        }
      }
    },
    {
      $group: {
        _id: '$ageGroup',
        count: { $sum: 1 },
        totalSupport: { $sum: '$supportAmount' },
        relationships: { $addToSet: '$relationship' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to get dependents requiring review
dependentSchema.statics.getDependentsRequiringReview = function(options = {}) {
  const { limit = 50, skip = 0 } = options;
  
  const eighteenYearsAgo = new Date();
  eighteenYearsAgo.setFullYear(eighteenYearsAgo.getFullYear() - 18);
  
  const twentySixYearsAgo = new Date();
  twentySixYearsAgo.setFullYear(twentySixYearsAgo.getFullYear() - 26);
  
  return this.find({
    isActive: true,
    $or: [
      {
        relationship: 'child',
        dateOfBirth: { $lt: eighteenYearsAgo },
        isStudent: false
      },
      {
        relationship: 'child',
        dateOfBirth: { $lt: twentySixYearsAgo },
        isStudent: true
      },
      {
        supportAmount: 0,
        relationship: { $ne: 'spouse' }
      }
    ]
  })
  .sort({ dateOfBirth: 1 })
  .limit(limit)
  .skip(skip);
};

module.exports = mongoose.model('Dependent', dependentSchema);