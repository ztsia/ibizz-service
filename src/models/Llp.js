const mongoose = require('mongoose');

const llpSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  llpName: {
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
      enum: ['general_partner', 'limited_partner', 'designated_partner'],
      required: true
    },
    contributionAmount: { type: Number, required: true, min: 0 },
    contributionPercentage: { type: Number, required: true, min: 0, max: 100 },
    profitSharingRatio: { type: Number, required: true, min: 0, max: 100 },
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
  designatedPartners: [{
    partnerId: { type: mongoose.Schema.Types.ObjectId },
    appointmentDate: { type: Date, required: true },
    resignationDate: { type: Date },
    isActive: { type: Boolean, default: true }
  }],
  complianceOfficer: {
    name: { type: String },
    icNumber: { type: String },
    appointmentDate: { type: Date },
    resignationDate: { type: Date },
    isActive: { type: Boolean, default: true }
  },
  auditors: [{
    firmName: { type: String, required: true },
    licenseNumber: { type: String },
    appointmentDate: { type: Date, required: true },
    resignationDate: { type: Date },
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
  partnershipAgreement: {
    dateExecuted: { type: Date },
    lastAmended: { type: Date },
    documentPath: { type: String },
    keyTerms: {
      profitSharingMethod: {
        type: String,
        enum: ['equal', 'capital_ratio', 'custom'],
        default: 'capital_ratio'
      },
      managementStructure: {
        type: String,
        enum: ['all_partners', 'designated_partners', 'managing_partner'],
        default: 'designated_partners'
      },
      decisionMaking: {
        type: String,
        enum: ['unanimous', 'majority', 'designated_authority'],
        default: 'majority'
      }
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
llpSchema.index({ clientId: 1 });
llpSchema.index({ registrationNumber: 1 }, { unique: true });
llpSchema.index({ llpName: 1 });
llpSchema.index({ ssmStatus: 1 });
llpSchema.index({ complianceStatus: 1 });
llpSchema.index({ isActive: 1 });
llpSchema.index({ registrationDate: 1 });
llpSchema.index({ taxNumber: 1 });
llpSchema.index({ gstNumber: 1 });
llpSchema.index({ 'partners.icNumber': 1 });
llpSchema.index({ 'partners.partnerType': 1 });

// Virtual for LLP age
llpSchema.virtual('llpAge').get(function() {
  const today = new Date();
  const registrationDate = new Date(this.registrationDate);
  const ageInYears = Math.floor((today - registrationDate) / (365.25 * 24 * 60 * 60 * 1000));
  return ageInYears;
});

// Virtual for formatted capital contribution
llpSchema.virtual('formattedCapitalContribution').get(function() {
  return `RM ${this.capitalContribution.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for active partners count
llpSchema.virtual('activePartnersCount').get(function() {
  return this.partners.filter(partner => partner.isActive).length;
});

// Virtual for designated partners count
llpSchema.virtual('activeDesignatedPartnersCount').get(function() {
  return this.designatedPartners.filter(dp => dp.isActive).length;
});

// Virtual for general partners count
llpSchema.virtual('generalPartnersCount').get(function() {
  return this.partners.filter(partner => partner.isActive && partner.partnerType === 'general_partner').length;
});

// Virtual for limited partners count
llpSchema.virtual('limitedPartnersCount').get(function() {
  return this.partners.filter(partner => partner.isActive && partner.partnerType === 'limited_partner').length;
});

// Virtual for total capital contributions
llpSchema.virtual('totalCapitalContributions').get(function() {
  return this.partners
    .filter(partner => partner.isActive)
    .reduce((sum, partner) => sum + partner.contributionAmount, 0);
});

// Virtual for LLP summary
llpSchema.virtual('llpSummary').get(function() {
  return {
    name: this.llpName,
    registrationNumber: this.registrationNumber,
    status: this.ssmStatus,
    age: this.llpAge,
    partnersCount: this.activePartnersCount,
    designatedPartnersCount: this.activeDesignatedPartnersCount,
    capitalContribution: this.formattedCapitalContribution
  };
});

// Virtual for compliance summary
llpSchema.virtual('complianceSummary').get(function() {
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
  
  // Check designated partners requirement
  if (this.activeDesignatedPartnersCount === 0) {
    summary.issues.push('At least 1 designated partner required');
  }
  
  // Check compliance officer
  if (!this.complianceOfficer.isActive) {
    summary.issues.push('Compliance officer required');
  }
  
  return summary;
});

// Pre-populate client data
llpSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Pre-save middleware to calculate contribution percentages
llpSchema.pre('save', function(next) {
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
llpSchema.methods.addPartner = function(partnerData) {
  const partner = {
    ...partnerData,
    appointmentDate: partnerData.appointmentDate || new Date(),
    isActive: true
  };
  
  this.partners.push(partner);
  return this.save();
};

// Method to remove partner
llpSchema.methods.removePartner = function(icNumber, resignationDate = new Date()) {
  const partner = this.partners.find(p => p.icNumber === icNumber && p.isActive);
  
  if (partner) {
    partner.isActive = false;
    partner.resignationDate = resignationDate;
    
    // Remove from designated partners if applicable
    const designatedPartner = this.designatedPartners.find(dp => 
      dp.partnerId && dp.partnerId.toString() === partner._id.toString() && dp.isActive
    );
    
    if (designatedPartner) {
      designatedPartner.isActive = false;
      designatedPartner.resignationDate = resignationDate;
    }
  }
  
  return this.save();
};

// Method to designate partner
llpSchema.methods.designatePartner = function(partnerId, appointmentDate = new Date()) {
  const partner = this.partners.find(p => p._id.toString() === partnerId.toString() && p.isActive);
  
  if (!partner) {
    throw new Error('Partner not found or inactive');
  }
  
  // Check if already designated
  const existingDesignation = this.designatedPartners.find(dp => 
    dp.partnerId && dp.partnerId.toString() === partnerId.toString() && dp.isActive
  );
  
  if (existingDesignation) {
    throw new Error('Partner is already designated');
  }
  
  this.designatedPartners.push({
    partnerId,
    appointmentDate,
    isActive: true
  });
  
  // Update partner type
  partner.partnerType = 'designated_partner';
  
  return this.save();
};

// Method to remove designation
llpSchema.methods.removeDesignation = function(partnerId, resignationDate = new Date()) {
  const designatedPartner = this.designatedPartners.find(dp => 
    dp.partnerId && dp.partnerId.toString() === partnerId.toString() && dp.isActive
  );
  
  if (designatedPartner) {
    designatedPartner.isActive = false;
    designatedPartner.resignationDate = resignationDate;
    
    // Update partner type back to general or limited
    const partner = this.partners.find(p => p._id.toString() === partnerId.toString());
    if (partner) {
      partner.partnerType = 'general_partner'; // Default to general partner
    }
  }
  
  return this.save();
};

// Method to update capital contribution
llpSchema.methods.updatePartnerContribution = function(icNumber, newContribution) {
  const partner = this.partners.find(p => p.icNumber === icNumber && p.isActive);
  
  if (!partner) {
    throw new Error('Partner not found or inactive');
  }
  
  partner.contributionAmount = newContribution;
  return this.save();
};

// Method to update profit sharing ratios
llpSchema.methods.updateProfitSharingRatios = function(ratios) {
  // ratios should be an array of { icNumber, ratio }
  const totalRatio = ratios.reduce((sum, r) => sum + r.ratio, 0);
  
  if (Math.abs(totalRatio - 100) > 0.01) {
    throw new Error('Profit sharing ratios must total 100%');
  }
  
  ratios.forEach(({ icNumber, ratio }) => {
    const partner = this.partners.find(p => p.icNumber === icNumber && p.isActive);
    if (partner) {
      partner.profitSharingRatio = ratio;
    }
  });
  
  return this.save();
};

// Method to update compliance status
llpSchema.methods.updateComplianceStatus = function() {
  const issues = this.complianceSummary.issues;
  
  if (issues.length === 0) {
    this.complianceStatus = 'compliant';
  } else {
    this.complianceStatus = 'non_compliant';
  }
  
  return this.save();
};

// Method to file annual return
llpSchema.methods.fileAnnualReturn = function(yearEnd, filingDate = new Date()) {
  this.lastAnnualReturn = {
    filingDate,
    yearEnd,
    status: 'filed'
  };
  
  return this.save();
};

// Method to file audited accounts
llpSchema.methods.fileAuditedAccounts = function(yearEnd, auditorOpinion, filingDate = new Date()) {
  this.lastAuditedAccounts = {
    filingDate,
    yearEnd,
    auditorOpinion,
    status: 'filed'
  };
  
  return this.save();
};

// Method to validate LLP data
llpSchema.methods.validateLlpData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.llpName) errors.push('LLP name is required');
  if (!this.registrationNumber) errors.push('Registration number is required');
  if (!this.registrationDate) errors.push('Registration date is required');
  if (!this.businessNature) errors.push('Business nature is required');
  
  // Business logic validation
  if (this.registrationDate > new Date()) {
    errors.push('Registration date cannot be in the future');
  }
  
  if (this.activePartnersCount < 2) {
    errors.push('LLP must have at least 2 partners');
  }
  
  if (this.activeDesignatedPartnersCount === 0) {
    errors.push('LLP must have at least 1 designated partner');
  }
  
  // Contribution validation
  const totalContributions = this.totalCapitalContributions;
  if (totalContributions !== this.capitalContribution) {
    errors.push('Total partner contributions must equal capital contribution');
  }
  
  // Profit sharing validation
  const totalProfitSharing = this.partners
    .filter(p => p.isActive)
    .reduce((sum, p) => sum + p.profitSharingRatio, 0);
  
  if (Math.abs(totalProfitSharing - 100) > 0.01) {
    errors.push('Total profit sharing ratios must equal 100%');
  }
  
  // Warning validations
  if (this.llpAge > 1 && this.capitalContribution === 0) {
    warnings.push('LLP has no capital contribution');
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
  
  if (!this.complianceOfficer.isActive) {
    warnings.push('Compliance officer should be appointed');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get LLPs by client
llpSchema.statics.getByClient = function(clientId, options = {}) {
  const { ssmStatus, isActive = true } = options;
  const query = { clientId, isActive };
  
  if (ssmStatus) query.ssmStatus = ssmStatus;
  
  return this.find(query).sort({ llpName: 1 });
};

// Static method to search LLPs
llpSchema.statics.searchLlps = function(searchTerm, options = {}) {
  const { limit = 20, skip = 0 } = options;
  
  const searchRegex = new RegExp(searchTerm, 'i');
  
  return this.find({
    $or: [
      { llpName: searchRegex },
      { registrationNumber: searchRegex },
      { businessNature: searchRegex }
    ],
    isActive: true
  })
  .sort({ llpName: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get LLPs by partner
llpSchema.statics.getLlpsByPartner = function(icNumber) {
  return this.find({
    'partners.icNumber': icNumber,
    'partners.isActive': true,
    isActive: true
  }).sort({ llpName: 1 });
};

// Static method to get compliance statistics
llpSchema.statics.getComplianceStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $group: {
        _id: '$complianceStatus',
        count: { $sum: 1 },
        llps: { $push: '$llpName' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to get LLPs requiring attention
llpSchema.statics.getLlpsRequiringAttention = function(options = {}) {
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
  .sort({ llpName: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get partner statistics
llpSchema.statics.getPartnerStats = function(clientId) {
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
        avgProfitSharing: { $avg: '$partners.profitSharingRatio' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

module.exports = mongoose.model('Llp', llpSchema);