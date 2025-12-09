const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  companyName: {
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
  incorporationDate: {
    type: Date,
    required: true
  },
  companyType: {
    type: String,
    enum: ['private_limited', 'public_limited', 'unlimited', 'foreign_company'],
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
  authorizedCapital: {
    type: Number,
    required: true,
    min: 0
  },
  paidUpCapital: {
    type: Number,
    required: true,
    min: 0
  },
  numberOfShares: {
    type: Number,
    required: true,
    min: 1
  },
  parValuePerShare: {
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
  directors: [{
    name: { type: String, required: true },
    icNumber: { type: String, required: true },
    nationality: { type: String, required: true },
    appointmentDate: { type: Date, required: true },
    resignationDate: { type: Date },
    isActive: { type: Boolean, default: true },
    position: {
      type: String,
      enum: ['director', 'managing_director', 'executive_director', 'independent_director'],
      default: 'director'
    }
  }],
  shareholders: [{
    name: { type: String, required: true },
    icNumber: { type: String },
    entityType: {
      type: String,
      enum: ['individual', 'company'],
      default: 'individual'
    },
    sharesHeld: { type: Number, required: true, min: 0 },
    sharePercentage: { type: Number, required: true, min: 0, max: 100 },
    shareClass: { type: String, default: 'ordinary' }
  }],
  secretaries: [{
    name: { type: String, required: true },
    licenseNumber: { type: String },
    appointmentDate: { type: Date, required: true },
    resignationDate: { type: Date },
    isActive: { type: Boolean, default: true }
  }],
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
companySchema.index({ clientId: 1 });
companySchema.index({ registrationNumber: 1 }, { unique: true });
companySchema.index({ companyName: 1 });
companySchema.index({ companyType: 1 });
companySchema.index({ ssmStatus: 1 });
companySchema.index({ complianceStatus: 1 });
companySchema.index({ isActive: 1 });
companySchema.index({ incorporationDate: 1 });
companySchema.index({ taxNumber: 1 });
companySchema.index({ gstNumber: 1 });
companySchema.index({ 'directors.icNumber': 1 });
companySchema.index({ 'shareholders.icNumber': 1 });

// Virtual for company age
companySchema.virtual('companyAge').get(function() {
  const today = new Date();
  const incorporationDate = new Date(this.incorporationDate);
  const ageInYears = Math.floor((today - incorporationDate) / (365.25 * 24 * 60 * 60 * 1000));
  return ageInYears;
});

// Virtual for formatted authorized capital
companySchema.virtual('formattedAuthorizedCapital').get(function() {
  return `RM ${this.authorizedCapital.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for formatted paid up capital
companySchema.virtual('formattedPaidUpCapital').get(function() {
  return `RM ${this.paidUpCapital.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for capital utilization percentage
companySchema.virtual('capitalUtilization').get(function() {
  if (this.authorizedCapital === 0) return 0;
  return ((this.paidUpCapital / this.authorizedCapital) * 100).toFixed(2);
});

// Virtual for active directors count
companySchema.virtual('activeDirectorsCount').get(function() {
  return this.directors.filter(director => director.isActive).length;
});

// Virtual for active secretaries count
companySchema.virtual('activeSecretariesCount').get(function() {
  return this.secretaries.filter(secretary => secretary.isActive).length;
});

// Virtual for active auditors count
companySchema.virtual('activeAuditorsCount').get(function() {
  return this.auditors.filter(auditor => auditor.isActive).length;
});

// Virtual for company summary
companySchema.virtual('companySummary').get(function() {
  return {
    name: this.companyName,
    registrationNumber: this.registrationNumber,
    type: this.companyType,
    status: this.ssmStatus,
    age: this.companyAge,
    capitalUtilization: `${this.capitalUtilization}%`,
    directorsCount: this.activeDirectorsCount,
    shareholdersCount: this.shareholders.length
  };
});

// Virtual for compliance summary
companySchema.virtual('complianceSummary').get(function() {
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
  
  // Check minimum directors requirement
  if (this.activeDirectorsCount < 2) {
    summary.issues.push('Minimum 2 directors required');
  }
  
  // Check secretary requirement
  if (this.activeSecretariesCount === 0) {
    summary.issues.push('Company secretary required');
  }
  
  return summary;
});

// Pre-populate client data
companySchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Pre-save middleware to calculate share percentages
companySchema.pre('save', function(next) {
  if (this.isModified('shareholders')) {
    const totalShares = this.shareholders.reduce((sum, shareholder) => sum + shareholder.sharesHeld, 0);
    
    this.shareholders.forEach(shareholder => {
      if (totalShares > 0) {
        shareholder.sharePercentage = ((shareholder.sharesHeld / totalShares) * 100).toFixed(2);
      } else {
        shareholder.sharePercentage = 0;
      }
    });
  }
  next();
});

// Method to add director
companySchema.methods.addDirector = function(directorData) {
  const director = {
    ...directorData,
    appointmentDate: directorData.appointmentDate || new Date(),
    isActive: true
  };
  
  this.directors.push(director);
  return this.save();
};

// Method to remove director
companySchema.methods.removeDirector = function(icNumber, resignationDate = new Date()) {
  const director = this.directors.find(d => d.icNumber === icNumber && d.isActive);
  
  if (director) {
    director.isActive = false;
    director.resignationDate = resignationDate;
  }
  
  return this.save();
};

// Method to add shareholder
companySchema.methods.addShareholder = function(shareholderData) {
  this.shareholders.push(shareholderData);
  return this.save();
};

// Method to transfer shares
companySchema.methods.transferShares = function(fromIcNumber, toShareholderData, sharesToTransfer) {
  const fromShareholder = this.shareholders.find(s => s.icNumber === fromIcNumber);
  
  if (!fromShareholder || fromShareholder.sharesHeld < sharesToTransfer) {
    throw new Error('Insufficient shares for transfer');
  }
  
  // Reduce shares from transferor
  fromShareholder.sharesHeld -= sharesToTransfer;
  
  // Find or create transferee
  let toShareholder = this.shareholders.find(s => s.icNumber === toShareholderData.icNumber);
  
  if (toShareholder) {
    toShareholder.sharesHeld += sharesToTransfer;
  } else {
    this.shareholders.push({
      ...toShareholderData,
      sharesHeld: sharesToTransfer
    });
  }
  
  // Remove shareholder if they have no shares left
  if (fromShareholder.sharesHeld === 0) {
    this.shareholders = this.shareholders.filter(s => s.icNumber !== fromIcNumber);
  }
  
  return this.save();
};

// Method to update capital
companySchema.methods.updateCapital = function(newAuthorizedCapital, newPaidUpCapital) {
  if (newPaidUpCapital > newAuthorizedCapital) {
    throw new Error('Paid up capital cannot exceed authorized capital');
  }
  
  this.authorizedCapital = newAuthorizedCapital;
  this.paidUpCapital = newPaidUpCapital;
  
  return this.save();
};

// Method to update compliance status
companySchema.methods.updateComplianceStatus = function() {
  const issues = this.complianceSummary.issues;
  
  if (issues.length === 0) {
    this.complianceStatus = 'compliant';
  } else {
    this.complianceStatus = 'non_compliant';
  }
  
  return this.save();
};

// Method to file annual return
companySchema.methods.fileAnnualReturn = function(yearEnd, filingDate = new Date()) {
  this.lastAnnualReturn = {
    filingDate,
    yearEnd,
    status: 'filed'
  };
  
  return this.save();
};

// Method to file audited accounts
companySchema.methods.fileAuditedAccounts = function(yearEnd, auditorOpinion, filingDate = new Date()) {
  this.lastAuditedAccounts = {
    filingDate,
    yearEnd,
    auditorOpinion,
    status: 'filed'
  };
  
  return this.save();
};

// Method to validate company data
companySchema.methods.validateCompanyData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.companyName) errors.push('Company name is required');
  if (!this.registrationNumber) errors.push('Registration number is required');
  if (!this.incorporationDate) errors.push('Incorporation date is required');
  if (!this.companyType) errors.push('Company type is required');
  if (!this.businessNature) errors.push('Business nature is required');
  
  // Business logic validation
  if (this.paidUpCapital > this.authorizedCapital) {
    errors.push('Paid up capital cannot exceed authorized capital');
  }
  
  if (this.incorporationDate > new Date()) {
    errors.push('Incorporation date cannot be in the future');
  }
  
  if (this.activeDirectorsCount < 2) {
    errors.push('Company must have at least 2 directors');
  }
  
  if (this.activeSecretariesCount === 0) {
    errors.push('Company must have at least 1 secretary');
  }
  
  // Share validation
  const totalShares = this.shareholders.reduce((sum, s) => sum + s.sharesHeld, 0);
  if (totalShares !== this.numberOfShares) {
    errors.push('Total shares held by shareholders must equal number of shares');
  }
  
  // Warning validations
  if (this.companyAge > 1 && this.paidUpCapital === 0) {
    warnings.push('Company has no paid up capital');
  }
  
  if (this.lastAnnualReturn.status === 'overdue') {
    warnings.push('Annual return is overdue');
  }
  
  if (this.lastAuditedAccounts.status === 'overdue') {
    warnings.push('Audited accounts are overdue');
  }
  
  if (this.activeDirectorsCount > 15) {
    warnings.push('Large number of directors may require board management review');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get companies by client
companySchema.statics.getByClient = function(clientId, options = {}) {
  const { companyType, ssmStatus, isActive = true } = options;
  const query = { clientId, isActive };
  
  if (companyType) query.companyType = companyType;
  if (ssmStatus) query.ssmStatus = ssmStatus;
  
  return this.find(query).sort({ companyName: 1 });
};

// Static method to search companies
companySchema.statics.searchCompanies = function(searchTerm, options = {}) {
  const { limit = 20, skip = 0 } = options;
  
  const searchRegex = new RegExp(searchTerm, 'i');
  
  return this.find({
    $or: [
      { companyName: searchRegex },
      { registrationNumber: searchRegex },
      { businessNature: searchRegex }
    ],
    isActive: true
  })
  .sort({ companyName: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get companies by director
companySchema.statics.getCompaniesByDirector = function(icNumber) {
  return this.find({
    'directors.icNumber': icNumber,
    'directors.isActive': true,
    isActive: true
  }).sort({ companyName: 1 });
};

// Static method to get companies by shareholder
companySchema.statics.getCompaniesByShareholder = function(icNumber) {
  return this.find({
    'shareholders.icNumber': icNumber,
    isActive: true
  }).sort({ companyName: 1 });
};

// Static method to get compliance statistics
companySchema.statics.getComplianceStats = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId), isActive: true } },
    {
      $group: {
        _id: '$complianceStatus',
        count: { $sum: 1 },
        companies: { $push: '$companyName' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Static method to get companies requiring attention
companySchema.statics.getCompaniesRequiringAttention = function(options = {}) {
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
  .sort({ companyName: 1 })
  .limit(limit)
  .skip(skip);
};

module.exports = mongoose.model('Company', companySchema);