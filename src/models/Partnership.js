const mongoose = require('mongoose');

const partnershipSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  partnershipName: {
    type: String,
    required: true,
    trim: true
  },
  registrationNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  registrationDate: {
    type: Date,
    required: true
  },
  partnershipType: {
    type: String,
    enum: ['general_partnership', 'limited_partnership', 'conventional_partnership'],
    required: true
  },
  businessNature: {
    type: String,
    required: true,
    trim: true
  },
  registeredAddress: {
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postcode: { type: String, required: true },
    country: { type: String, default: 'Malaysia' }
  },
  businessAddress: {
    street: { type: String },
    city: { type: String },
    state: { type: String },
    postcode: { type: String },
    country: { type: String, default: 'Malaysia' }
  },
  capitalContribution: {
    type: Number,
    required: true,
    min: 0
  },
  financialYearEnd: {
    type: String,
    required: true,
    match: /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/
  },
  taxNumber: {
    type: String,
    trim: true
  },
  gstNumber: {
    type: String,
    trim: true
  },
  ssmStatus: {
    type: String,
    enum: ['active', 'dormant', 'struck_off', 'wound_up', 'under_liquidation'],
    default: 'active'
  },
  complianceStatus: {
    type: String,
    enum: ['compliant', 'non_compliant', 'pending_review'],
    default: 'pending_review'
  },
  partners: [{
    name: { type: String, required: true },
    icNumber: { type: String, required: true },
    nationality: { type: String, required: true },
    partnerType: {
      type: String,
      enum: ['general_partner', 'limited_partner', 'managing_partner', 'sleeping_partner'],
      required: true
    },
    contributionAmount: { type: Number, required: true, min: 0 },
    contributionType: {
      type: String,
      enum: ['cash', 'property', 'services', 'mixed'],
      default: 'cash'
    },
    contributionPercentage: { type: Number, required: true, min: 0, max: 100 },
    profitSharingRatio: { type: Number, required: true, min: 0, max: 100 },
    lossSharingRatio: { type: Number, required: true, min: 0, max: 100 },
    managementRights: {
      canMakeDecisions: { type: Boolean, default: true },
      canBindPartnership: { type: Boolean, default: true },
      canAccessBooks: { type: Boolean, default: true },
      votingPower: { type: Number, default: 0, min: 0, max: 100 }
    },
    liability: {
      type: String,
      enum: ['unlimited', 'limited', 'joint_several'],
      default: 'unlimited'
    },
    appointmentDate: { type: Date, required: true },
    resignationDate: { type: Date },
    isActive: { type: Boolean, default: true },
    address: {
      street: { type: String },
      city: { type: String },
      state: { type: String },
      postcode: { type: String },
      country: { type: String, default: 'Malaysia' }
    },
    contactDetails: {
      phone: { type: String },
      email: { type: String }
    }
  }],
  managingPartners: [{
    partnerId: { type: mongoose.Schema.Types.ObjectId },
    appointmentDate: { type: Date, required: true },
    resignationDate: { type: Date },
    managementScope: {
      type: String,
      enum: ['full_management', 'financial_only', 'operational_only', 'limited_scope'],
      default: 'full_management'
    },
    isActive: { type: Boolean, default: true }
  }],
  partnershipAgreement: {
    dateExecuted: { type: Date },
    lastAmended: { type: Date },
    documentPath: { type: String },
    keyTerms: {
      profitSharingMethod: {
        type: String,
        enum: ['equal', 'capital_ratio', 'custom', 'performance_based'],
        default: 'capital_ratio'
      },
      lossSharingMethod: {
        type: String,
        enum: ['equal', 'capital_ratio', 'custom', 'profit_ratio'],
        default: 'capital_ratio'
      },
      managementStructure: {
        type: String,
        enum: ['all_partners', 'managing_partners', 'designated_manager', 'committee'],
        default: 'all_partners'
      },
      decisionMaking: {
        type: String,
        enum: ['unanimous', 'majority', 'weighted_voting', 'managing_partner_authority'],
        default: 'majority'
      },
      capitalWithdrawal: {
        type: String,
        enum: ['unrestricted', 'consent_required', 'notice_period', 'prohibited'],
        default: 'consent_required'
      },
      newPartnerAdmission: {
        type: String,
        enum: ['unanimous_consent', 'majority_consent', 'managing_partner_authority'],
        default: 'unanimous_consent'
      }
    }
  },
  bankAccounts: [{
    bankName: { type: String, required: true },
    accountNumber: { type: String, required: true },
    accountType: {
      type: String,
      enum: ['current', 'savings', 'fixed_deposit', 'loan'],
      default: 'current'
    },
    signatories: [{
      partnerId: { type: mongoose.Schema.Types.ObjectId },
      signingAuthority: {
        type: String,
        enum: ['single', 'joint', 'either_or'],
        default: 'joint'
      }
    }],
    isActive: { type: Boolean, default: true }
  }],
  lastAnnualReturn: {
    filingDate: { type: Date },
    yearEnd: { type: Date },
    status: {
      type: String,
      enum: ['filed', 'overdue', 'pending'],
      default: 'pending'
    }
  },
  lastAuditedAccounts: {
    filingDate: { type: Date },
    yearEnd: { type: Date },
    auditorOpinion: {
      type: String,
      enum: ['unqualified', 'qualified', 'adverse', 'disclaimer']
    },
    status: {
      type: String,
      enum: ['filed', 'overdue', 'pending'],
      default: 'pending'
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
partnershipSchema.index({ clientId: 1 });
partnershipSchema.index({ registrationNumber: 1 }, { unique: true });
partnershipSchema.index({ partnershipName: 1 });
partnershipSchema.index({ partnershipType: 1 });
partnershipSchema.index({ ssmStatus: 1 });
partnershipSchema.index({ complianceStatus: 1 });
partnershipSchema.index({ isActive: 1 });
partnershipSchema.index({ registrationDate: 1 });
partnershipSchema.index({ taxNumber: 1 });
partnershipSchema.index({ gstNumber: 1 });
partnershipSchema.index({ 'partners.icNumber': 1 });
partnershipSchema.index({ 'partners.partnerType': 1 });

// Virtual for partnership age
partnershipSchema.virtual('partnershipAge').get(function() {
  const today = new Date();
  const registrationDate = new Date(this.registrationDate);
  const ageInYears = Math.floor((today - registrationDate) / (365.25 * 24 * 60 * 60 * 1000));
  return ageInYears;
});

// Virtual for formatted capital contribution
partnershipSchema.virtual('formattedCapitalContribution').get(function() {
  return `RM ${this.capitalContribution.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for active partners count
partnershipSchema.virtual('activePartnersCount').get(function() {
  return this.partners.filter(partner => partner.isActive).length;
});

// Virtual for managing partners count
partnershipSchema.virtual('activeManagingPartnersCount').get(function() {
  return this.managingPartners.filter(mp => mp.isActive).length;
});

// Virtual for general partners count
partnershipSchema.virtual('generalPartnersCount').get(function() {
  return this.partners.filter(partner => partner.isActive && partner.partnerType === 'general_partner').length;
});

// Virtual for limited partners count
partnershipSchema.virtual('limitedPartnersCount').get(function() {
  return this.partners.filter(partner => partner.isActive && partner.partnerType === 'limited_partner').length;
});

// Virtual for total capital contributions
partnershipSchema.virtual('totalCapitalContributions').get(function() {
  return this.partners
    .filter(partner => partner.isActive)
    .reduce((sum, partner) => sum + partner.contributionAmount, 0);
});

// Virtual for partnership summary
partnershipSchema.virtual('partnershipSummary').get(function() {
  return {
    name: this.partnershipName,
    registrationNumber: this.registrationNumber,
    type: this.partnershipType,
    status: this.ssmStatus,
    age: this.partnershipAge,
    partnersCount: this.activePartnersCount,
    managingPartnersCount: this.activeManagingPartnersCount,
    capitalContribution: this.formattedCapitalContribution
  };
});

// Virtual for compliance summary
partnershipSchema.virtual('complianceSummary').get(function() {
  const summary = {
    status: this.complianceStatus,
    issues: []
  };
  
  // Check annual return compliance
  if (this.lastAnnualReturn.status === 'overdue') {
    summary.issues.push('Annual return overdue');
  }
  
  // Check audited accounts compliance
  if (this.lastAuditedAccounts.status === 'overdue') {
    summary.issues.push('Audited accounts overdue');
  }
  
  // Check minimum partners requirement
  if (this.activePartnersCount < 2) {
    summary.issues.push('Minimum 2 partners required');
  }
  
  // Check managing partner requirement for certain types
  if (this.partnershipType === 'limited_partnership' && this.generalPartnersCount === 0) {
    summary.issues.push('Limited partnership requires at least 1 general partner');
  }
  
  return summary;
});

// Pre-populate client data
partnershipSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Pre-save middleware to calculate contribution percentages
partnershipSchema.pre('save', function(next) {
  if (this.isModified('partners')) {
    const totalContributions = this.partners
      .filter(partner => partner.isActive)
      .reduce((sum, partner) => sum + partner.contributionAmount, 0);
    
    this.partners.forEach(partner => {
      if (partner.isActive && totalContributions > 0) {
        partner.contributionPercentage = ((partner.contributionAmount / totalContributions) * 100).toFixed(2);
      } else {
        partner.contributionPercentage = 0;
      }
    });
    
    // Update total capital contribution
    this.capitalContribution = totalContributions;
  }
  next();
});

// Method to add partner
partnershipSchema.methods.addPartner = function(partnerData) {
  const partner = {
    ...partnerData,
    appointmentDate: partnerData.appointmentDate || new Date(),
    isActive: true
  };
  
  this.partners.push(partner);
  return this.save();
};

// Method to remove partner
partnershipSchema.methods.removePartner = function(icNumber, resignationDate = new Date()) {
  const partner = this.partners.find(p => p.icNumber === icNumber && p.isActive);
  
  if (partner) {
    partner.isActive = false;
    partner.resignationDate = resignationDate;
    
    // Remove from managing partners if applicable
    const managingPartner = this.managingPartners.find(mp => 
      mp.partnerId && mp.partnerId.toString() === partner._id.toString() && mp.isActive
    );
    
    if (managingPartner) {
      managingPartner.isActive = false;
      managingPartner.resignationDate = resignationDate;
    }
  }
  
  return this.save();
};

// Method to appoint managing partner
partnershipSchema.methods.appointManagingPartner = function(partnerId, managementScope = 'full_management', appointmentDate = new Date()) {
  const partner = this.partners.find(p => p._id.toString() === partnerId.toString() && p.isActive);
  
  if (!partner) {
    throw new Error('Partner not found or inactive');
  }
  
  // Check if already a managing partner
  const existingManagement = this.managingPartners.find(mp => 
    mp.partnerId && mp.partnerId.toString() === partnerId.toString() && mp.isActive
  );
  
  if (existingManagement) {
    throw new Error('Partner is already a managing partner');
  }
  
  this.managingPartners.push({
    partnerId,
    appointmentDate,
    managementScope,
    isActive: true
  });
  
  // Update partner type
  partner.partnerType = 'managing_partner';
  
  return this.save();
};

// Method to remove managing partner
partnershipSchema.methods.removeManagingPartner = function(partnerId, resignationDate = new Date()) {
  const managingPartner = this.managingPartners.find(mp => 
    mp.partnerId && mp.partnerId.toString() === partnerId.toString() && mp.isActive
  );
  
  if (managingPartner) {
    managingPartner.isActive = false;
    managingPartner.resignationDate = resignationDate;
    
    // Update partner type back to general or limited
    const partner = this.partners.find(p => p._id.toString() === partnerId.toString());
    if (partner) {
      partner.partnerType = 'general_partner'; // Default to general partner
    }
  }
  
  return this.save();
};

// Method to update capital contribution
partnershipSchema.methods.updatePartnerContribution = function(icNumber, newContribution, contributionType = 'cash') {
  const partner = this.partners.find(p => p.icNumber === icNumber && p.isActive);
  
  if (!partner) {
    throw new Error('Partner not found or inactive');
  }
  
  partner.contributionAmount = newContribution;
  partner.contributionType = contributionType;
  return this.save();
};

// Method to update profit/loss sharing ratios
partnershipSchema.methods.updateSharingRatios = function(ratios) {
  // ratios should be an array of { icNumber, profitRatio, lossRatio }
  const totalProfitRatio = ratios.reduce((sum, r) => sum + r.profitRatio, 0);
  const totalLossRatio = ratios.reduce((sum, r) => sum + r.lossRatio, 0);
  
  if (Math.abs(totalProfitRatio - 100) > 0.01) {
    throw new Error('Profit sharing ratios must total 100%');
  }
  
  if (Math.abs(totalLossRatio - 100) > 0.01) {
    throw new Error('Loss sharing ratios must total 100%');
  }
  
  ratios.forEach(({ icNumber, profitRatio, lossRatio }) => {
    const partner = this.partners.find(p => p.icNumber === icNumber && p.isActive);
    if (partner) {
      partner.profitSharingRatio = profitRatio;
      partner.lossSharingRatio = lossRatio;
    }
  });
  
  return this.save();
};

// Method to add bank account
partnershipSchema.methods.addBankAccount = function(accountData) {
  this.bankAccounts.push({
    ...accountData,
    isActive: true
  });
  
  return this.save();
};

// Method to update compliance status
partnershipSchema.methods.updateComplianceStatus = function() {
  const issues = this.complianceSummary.issues;
  
  if (issues.length === 0) {
    this.complianceStatus = 'compliant';
  } else {
    this.complianceStatus = 'non_compliant';
  }
  
  return this.save();
};

// Method to file annual return
partnershipSchema.methods.fileAnnualReturn = function(yearEnd, filingDate = new Date()) {
  this.lastAnnualReturn = {
    filingDate,
    yearEnd,
    status: 'filed'
  };
  
  return this.save();
};

// Method to file audited accounts
partnershipSchema.methods.fileAuditedAccounts = function(yearEnd, auditorOpinion, filingDate = new Date()) {
  this.lastAuditedAccounts = {
    filingDate,
    yearEnd,
    auditorOpinion,
    status: 'filed'
  };
  
  return this.save();
};

// Method to validate partnership data
partnershipSchema.methods.validatePartnershipData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.partnershipName) errors.push('Partnership name is required');
  if (!this.registrationNumber) errors.push('Registration number is required');
  if (!this.registrationDate) errors.push('Registration date is required');
  if (!this.partnershipType) errors.push('Partnership type is required');
  if (!this.businessNature) errors.push('Business nature is required');
  
  // Business logic validation
  if (this.registrationDate > new Date()) {
    errors.push('Registration date cannot be in the future');
  }
  
  if (this.activePartnersCount < 2) {
    errors.push('Partnership must have at least 2 partners');
  }
  
  // Partnership type specific validation
  if (this.partnershipType === 'limited_partnership' && this.generalPartnersCount === 0) {
    errors.push('Limited partnership must have at least 1 general partner');
  }
  
  // Contribution validation
  const totalContributions = this.totalCapitalContributions;
  if (totalContributions !== this.capitalContribution) {
    errors.push('Total partner contributions must equal capital contribution');
  }
  
  // Profit/Loss sharing validation
  const totalProfitSharing = this.partners
    .filter(p => p.isActive)
    .reduce((sum, p) => sum + p.profitSharingRatio, 0);
  
  const totalLossSharing = this.partners
    .filter(p => p.isActive)
    .reduce((sum, p) => sum + p.lossSharingRatio, 0);
  
  if (Math.abs(totalProfitSharing - 100) > 0.01) {
    errors.push('Total profit sharing ratios must equal 100%');
  }
  
  if (Math.abs(totalLossSharing - 100) > 0.01) {
    errors.push('Total loss sharing ratios must equal 100%');
  }
  
  // Warning validations
  if (this.partnershipAge > 1 && this.capitalContribution === 0) {
    warnings.push('Partnership has no capital contribution');
  }
  
  if (this.lastAnnualReturn.status === 'overdue') {
    warnings.push('Annual return is overdue');
  }
  
  if (this.lastAuditedAccounts.status === 'overdue') {
    warnings.push('Audited accounts are overdue');
  }
  
  if (this.activePartnersCount > 20) {
    warnings.push('Large number of partners may require management review');
  }
  
  if (!this.partnershipAgreement.dateExecuted) {
    warnings.push('Partnership agreement should be executed');
  }
  
  if (this.bankAccounts.filter(ba => ba.isActive).length === 0) {
    warnings.push('Partnership should have at least one active bank account');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get partnerships by client
partnershipSchema.statics.getByClient = function(clientId, options = {}) {
  const { partnershipType, ssmStatus, isActive = true } = options;
  const query = { clientId, isActive };
  
  if (partnershipType) query.partnershipType = partnershipType;
  if (ssmStatus) query.ssmStatus = ssmStatus;
  
  return this.find(query).sort({ partnershipName: 1 });
};

// Static method to search partnerships
partnershipSchema.statics.searchPartnerships = function(searchTerm, options = {}) {
  const { limit = 20, skip = 0 } = options;
  
  const searchRegex = new RegExp(searchTerm, 'i');
  
  return this.find({
    $or: [
      { partnershipName: searchRegex },
      { registrationNumber: searchRegex },
      { businessNature: searchRegex }
    ],
    isActive: true
  })
  .sort({ partnershipName: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get partnerships by partner
partnershipSchema.statics.getPartnershipsByPartner = function(icNumber) {
  return this.find({
    'partners.icNumber': icNumber,
    'partners.isActive': true,
    isActive: true
  }).sort({ partnershipName: 1 });
};

// Static method to get compliance statistics
partnershipSchema.statics.getComplianceStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $group: {
        _id: '$complianceStatus',
        count: { $sum: 1 },
        partnerships: { $push: '$partnershipName' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to get partnerships requiring attention
partnershipSchema.statics.getPartnershipsRequiringAttention = function(options = {}) {
  const { limit = 50, skip = 0 } = options;
  
  return this.find({
    $or: [
      { complianceStatus: 'non_compliant' },
      { 'lastAnnualReturn.status': 'overdue' },
      { 'lastAuditedAccounts.status': 'overdue' },
      { ssmStatus: { $in: ['dormant', 'under_liquidation'] } }
    ],
    isActive: true
  })
  .sort({ partnershipName: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get partner statistics
partnershipSchema.statics.getPartnerStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    { $unwind: '$partners' },
    { $match: { 'partners.isActive': true } },
    {
      $group: {
        _id: '$partners.partnerType',
        count: { $sum: 1 },
        totalContribution: { $sum: '$partners.contributionAmount' },
        avgContribution: { $avg: '$partners.contributionAmount' },
        avgProfitSharing: { $avg: '$partners.profitSharingRatio' },
        avgLossSharing: { $avg: '$partners.lossSharingRatio' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Static method to get partnership type distribution
partnershipSchema.statics.getPartnershipTypeStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $group: {
        _id: '$partnershipType',
        count: { $sum: 1 },
        totalCapital: { $sum: '$capitalContribution' },
        avgCapital: { $avg: '$capitalContribution' },
        avgPartnersCount: { $avg: { $size: '$partners' } }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

module.exports = mongoose.model('Partnership', partnershipSchema);