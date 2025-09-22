const mongoose = require('mongoose');

const financialStatementSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'entityType'
  },
  entityType: {
    type: String,
    enum: ['Company', 'Llp', 'Partnership'],
    required: true
  },
  statementType: {
    type: String,
    enum: ['balance_sheet', 'profit_loss', 'cash_flow', 'equity_changes', 'notes', 'directors_report'],
    required: true
  },
  financialYear: {
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true }
  },
  preparationDate: {
    type: Date,
    default: Date.now
  },
  approvalDate: {
    type: Date
  },
  currency: {
    type: String,
    default: 'MYR'
  },
  status: {
    type: String,
    enum: ['draft', 'under_review', 'approved', 'filed', 'rejected'],
    default: 'draft'
  },
  version: {
    type: Number,
    default: 1
  },
  previousVersionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FinancialStatement'
  },
  // Balance Sheet Data
  balanceSheet: {
    assets: {
      currentAssets: {
        cash: { type: Number, default: 0 },
        bankBalances: { type: Number, default: 0 },
        accountsReceivable: { type: Number, default: 0 },
        inventory: { type: Number, default: 0 },
        prepaidExpenses: { type: Number, default: 0 },
        shortTermInvestments: { type: Number, default: 0 },
        otherCurrentAssets: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      nonCurrentAssets: {
        propertyPlantEquipment: { type: Number, default: 0 },
        accumulatedDepreciation: { type: Number, default: 0 },
        netPPE: { type: Number, default: 0 },
        intangibleAssets: { type: Number, default: 0 },
        longTermInvestments: { type: Number, default: 0 },
        deferredTaxAssets: { type: Number, default: 0 },
        otherNonCurrentAssets: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      totalAssets: { type: Number, default: 0 }
    },
    liabilities: {
      currentLiabilities: {
        accountsPayable: { type: Number, default: 0 },
        shortTermDebt: { type: Number, default: 0 },
        accruedExpenses: { type: Number, default: 0 },
        taxPayable: { type: Number, default: 0 },
        deferredRevenue: { type: Number, default: 0 },
        otherCurrentLiabilities: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      nonCurrentLiabilities: {
        longTermDebt: { type: Number, default: 0 },
        deferredTaxLiabilities: { type: Number, default: 0 },
        provisions: { type: Number, default: 0 },
        otherNonCurrentLiabilities: { type: Number, default: 0 },
        total: { type: Number, default: 0 }
      },
      totalLiabilities: { type: Number, default: 0 }
    },
    equity: {
      shareCapital: { type: Number, default: 0 },
      retainedEarnings: { type: Number, default: 0 },
      reserves: { type: Number, default: 0 },
      accumulatedLosses: { type: Number, default: 0 },
      totalEquity: { type: Number, default: 0 }
    }
  },
  // Profit & Loss Data
  profitLoss: {
    revenue: {
      salesRevenue: { type: Number, default: 0 },
      serviceRevenue: { type: Number, default: 0 },
      otherRevenue: { type: Number, default: 0 },
      totalRevenue: { type: Number, default: 0 }
    },
    costOfSales: {
      directMaterials: { type: Number, default: 0 },
      directLabor: { type: Number, default: 0 },
      manufacturingOverhead: { type: Number, default: 0 },
      totalCostOfSales: { type: Number, default: 0 }
    },
    grossProfit: { type: Number, default: 0 },
    operatingExpenses: {
      salariesWages: { type: Number, default: 0 },
      rent: { type: Number, default: 0 },
      utilities: { type: Number, default: 0 },
      depreciation: { type: Number, default: 0 },
      marketing: { type: Number, default: 0 },
      professional: { type: Number, default: 0 },
      insurance: { type: Number, default: 0 },
      otherExpenses: { type: Number, default: 0 },
      totalOperatingExpenses: { type: Number, default: 0 }
    },
    operatingProfit: { type: Number, default: 0 },
    nonOperatingIncome: {
      interestIncome: { type: Number, default: 0 },
      dividendIncome: { type: Number, default: 0 },
      gainOnSale: { type: Number, default: 0 },
      otherIncome: { type: Number, default: 0 },
      totalNonOperatingIncome: { type: Number, default: 0 }
    },
    nonOperatingExpenses: {
      interestExpense: { type: Number, default: 0 },
      lossOnSale: { type: Number, default: 0 },
      otherExpenses: { type: Number, default: 0 },
      totalNonOperatingExpenses: { type: Number, default: 0 }
    },
    profitBeforeTax: { type: Number, default: 0 },
    taxExpense: { type: Number, default: 0 },
    netProfit: { type: Number, default: 0 }
  },
  // Cash Flow Data
  cashFlow: {
    operatingActivities: {
      netProfit: { type: Number, default: 0 },
      depreciation: { type: Number, default: 0 },
      changeInReceivables: { type: Number, default: 0 },
      changeInInventory: { type: Number, default: 0 },
      changeInPayables: { type: Number, default: 0 },
      otherOperatingChanges: { type: Number, default: 0 },
      netCashFromOperating: { type: Number, default: 0 }
    },
    investingActivities: {
      purchaseOfPPE: { type: Number, default: 0 },
      saleOfPPE: { type: Number, default: 0 },
      purchaseOfInvestments: { type: Number, default: 0 },
      saleOfInvestments: { type: Number, default: 0 },
      otherInvestingChanges: { type: Number, default: 0 },
      netCashFromInvesting: { type: Number, default: 0 }
    },
    financingActivities: {
      proceedsFromDebt: { type: Number, default: 0 },
      repaymentOfDebt: { type: Number, default: 0 },
      proceedsFromEquity: { type: Number, default: 0 },
      dividendsPaid: { type: Number, default: 0 },
      otherFinancingChanges: { type: Number, default: 0 },
      netCashFromFinancing: { type: Number, default: 0 }
    },
    netChangeInCash: { type: Number, default: 0 },
    cashAtBeginning: { type: Number, default: 0 },
    cashAtEnd: { type: Number, default: 0 }
  },
  // Auditor Information
  auditor: {
    firmName: { type: String },
    auditorName: { type: String },
    licenseNumber: { type: String },
    opinion: {
      type: String,
      enum: ['unqualified', 'qualified', 'adverse', 'disclaimer']
    },
    reportDate: { type: Date },
    keyAuditMatters: [{ type: String }],
    managementLetter: {
      issued: { type: Boolean, default: false },
      issueDate: { type: Date },
      keyRecommendations: [{ type: String }]
    }
  },
  // Directors Information
  directors: [{
    name: { type: String, required: true },
    position: { type: String },
    approvalDate: { type: Date },
    signature: { type: String } // Base64 encoded signature or path
  }],
  // Notes and Additional Information
  notes: [{
    noteNumber: { type: Number },
    title: { type: String },
    content: { type: String },
    category: {
      type: String,
      enum: ['accounting_policies', 'significant_estimates', 'commitments', 'contingencies', 'subsequent_events', 'other']
    }
  }],
  // Comparative Figures
  comparativeFigures: {
    hasComparative: { type: Boolean, default: false },
    previousYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FinancialStatement'
    }
  },
  // Filing Information
  filing: {
    filedWithSSM: { type: Boolean, default: false },
    ssmFilingDate: { type: Date },
    ssmReferenceNumber: { type: String },
    filedWithLHDN: { type: Boolean, default: false },
    lhdnFilingDate: { type: Date },
    lhdnReferenceNumber: { type: String }
  },
  // Document Attachments
  attachments: [{
    fileName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number },
    mimeType: { type: String },
    uploadDate: { type: Date, default: Date.now },
    description: { type: String }
  }],
  // Metadata
  metadata: {
    preparedBy: {
      name: { type: String },
      designation: { type: String },
      qualifications: { type: String },
      membershipNumber: { type: String }
    },
    reviewedBy: {
      name: { type: String },
      designation: { type: String },
      reviewDate: { type: Date }
    },
    softwareUsed: { type: String },
    preparationMethod: {
      type: String,
      enum: ['manual', 'software_assisted', 'fully_automated'],
      default: 'software_assisted'
    },
    dataSource: {
      type: String,
      enum: ['manual_entry', 'imported', 'api_integration'],
      default: 'manual_entry'
    }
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
financialStatementSchema.index({ clientId: 1 });
financialStatementSchema.index({ entityId: 1, entityType: 1 });
financialStatementSchema.index({ statementType: 1 });
financialStatementSchema.index({ 'financialYear.endDate': 1 });
financialStatementSchema.index({ status: 1 });
financialStatementSchema.index({ version: 1 });
financialStatementSchema.index({ isActive: 1 });
financialStatementSchema.index({ preparationDate: 1 });
financialStatementSchema.index({ 'auditor.firmName': 1 });
financialStatementSchema.index({ 'filing.filedWithSSM': 1 });
financialStatementSchema.index({ 'filing.filedWithLHDN': 1 });

// Virtual for financial year display
financialStatementSchema.virtual('financialYearDisplay').get(function() {
  const startYear = this.financialYear.startDate.getFullYear();
  const endYear = this.financialYear.endDate.getFullYear();
  return startYear === endYear ? startYear.toString() : `${startYear}-${endYear}`;
});

// Virtual for statement identifier
financialStatementSchema.virtual('statementIdentifier').get(function() {
  return `${this.statementType.toUpperCase()}-${this.financialYearDisplay}-V${this.version}`;
});

// Virtual for total revenue (formatted)
financialStatementSchema.virtual('formattedTotalRevenue').get(function() {
  const revenue = this.profitLoss?.revenue?.totalRevenue || 0;
  return `${this.currency} ${revenue.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for net profit (formatted)
financialStatementSchema.virtual('formattedNetProfit').get(function() {
  const netProfit = this.profitLoss?.netProfit || 0;
  return `${this.currency} ${netProfit.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for total assets (formatted)
financialStatementSchema.virtual('formattedTotalAssets').get(function() {
  const totalAssets = this.balanceSheet?.assets?.totalAssets || 0;
  return `${this.currency} ${totalAssets.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for financial ratios
financialStatementSchema.virtual('financialRatios').get(function() {
  const bs = this.balanceSheet;
  const pl = this.profitLoss;
  
  if (!bs || !pl) return null;
  
  const totalAssets = bs.assets?.totalAssets || 0;
  const totalLiabilities = bs.liabilities?.totalLiabilities || 0;
  const totalEquity = bs.equity?.totalEquity || 0;
  const totalRevenue = pl.revenue?.totalRevenue || 0;
  const netProfit = pl.netProfit || 0;
  const currentAssets = bs.assets?.currentAssets?.total || 0;
  const currentLiabilities = bs.liabilities?.currentLiabilities?.total || 0;
  
  return {
    currentRatio: currentLiabilities > 0 ? (currentAssets / currentLiabilities).toFixed(2) : 'N/A',
    debtToEquityRatio: totalEquity > 0 ? (totalLiabilities / totalEquity).toFixed(2) : 'N/A',
    returnOnAssets: totalAssets > 0 ? ((netProfit / totalAssets) * 100).toFixed(2) + '%' : 'N/A',
    returnOnEquity: totalEquity > 0 ? ((netProfit / totalEquity) * 100).toFixed(2) + '%' : 'N/A',
    profitMargin: totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) + '%' : 'N/A'
  };
});

// Virtual for statement summary
financialStatementSchema.virtual('statementSummary').get(function() {
  return {
    identifier: this.statementIdentifier,
    type: this.statementType,
    financialYear: this.financialYearDisplay,
    status: this.status,
    version: this.version,
    totalRevenue: this.formattedTotalRevenue,
    netProfit: this.formattedNetProfit,
    totalAssets: this.formattedTotalAssets,
    auditorOpinion: this.auditor?.opinion || 'Not audited'
  };
});

// Pre-populate entity and client data
financialStatementSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'entityId',
    select: 'companyName llpName partnershipName registrationNumber'
  });
  next();
});

// Pre-save middleware to calculate totals
financialStatementSchema.pre('save', function(next) {
  // Calculate Balance Sheet totals
  if (this.balanceSheet) {
    const bs = this.balanceSheet;
    
    // Current Assets total
    if (bs.assets?.currentAssets) {
      const ca = bs.assets.currentAssets;
      ca.total = (ca.cash || 0) + (ca.bankBalances || 0) + (ca.accountsReceivable || 0) + 
                 (ca.inventory || 0) + (ca.prepaidExpenses || 0) + (ca.shortTermInvestments || 0) + 
                 (ca.otherCurrentAssets || 0);
    }
    
    // Non-Current Assets total
    if (bs.assets?.nonCurrentAssets) {
      const nca = bs.assets.nonCurrentAssets;
      nca.netPPE = (nca.propertyPlantEquipment || 0) - (nca.accumulatedDepreciation || 0);
      nca.total = nca.netPPE + (nca.intangibleAssets || 0) + (nca.longTermInvestments || 0) + 
                  (nca.deferredTaxAssets || 0) + (nca.otherNonCurrentAssets || 0);
    }
    
    // Total Assets
    if (bs.assets) {
      bs.assets.totalAssets = (bs.assets.currentAssets?.total || 0) + (bs.assets.nonCurrentAssets?.total || 0);
    }
    
    // Current Liabilities total
    if (bs.liabilities?.currentLiabilities) {
      const cl = bs.liabilities.currentLiabilities;
      cl.total = (cl.accountsPayable || 0) + (cl.shortTermDebt || 0) + (cl.accruedExpenses || 0) + 
                 (cl.taxPayable || 0) + (cl.deferredRevenue || 0) + (cl.otherCurrentLiabilities || 0);
    }
    
    // Non-Current Liabilities total
    if (bs.liabilities?.nonCurrentLiabilities) {
      const ncl = bs.liabilities.nonCurrentLiabilities;
      ncl.total = (ncl.longTermDebt || 0) + (ncl.deferredTaxLiabilities || 0) + 
                  (ncl.provisions || 0) + (ncl.otherNonCurrentLiabilities || 0);
    }
    
    // Total Liabilities
    if (bs.liabilities) {
      bs.liabilities.totalLiabilities = (bs.liabilities.currentLiabilities?.total || 0) + 
                                        (bs.liabilities.nonCurrentLiabilities?.total || 0);
    }
    
    // Total Equity
    if (bs.equity) {
      bs.equity.totalEquity = (bs.equity.shareCapital || 0) + (bs.equity.retainedEarnings || 0) + 
                              (bs.equity.reserves || 0) - (bs.equity.accumulatedLosses || 0);
    }
  }
  
  // Calculate Profit & Loss totals
  if (this.profitLoss) {
    const pl = this.profitLoss;
    
    // Total Revenue
    if (pl.revenue) {
      pl.revenue.totalRevenue = (pl.revenue.salesRevenue || 0) + (pl.revenue.serviceRevenue || 0) + 
                                (pl.revenue.otherRevenue || 0);
    }
    
    // Total Cost of Sales
    if (pl.costOfSales) {
      pl.costOfSales.totalCostOfSales = (pl.costOfSales.directMaterials || 0) + 
                                        (pl.costOfSales.directLabor || 0) + 
                                        (pl.costOfSales.manufacturingOverhead || 0);
    }
    
    // Gross Profit
    pl.grossProfit = (pl.revenue?.totalRevenue || 0) - (pl.costOfSales?.totalCostOfSales || 0);
    
    // Total Operating Expenses
    if (pl.operatingExpenses) {
      const oe = pl.operatingExpenses;
      oe.totalOperatingExpenses = (oe.salariesWages || 0) + (oe.rent || 0) + (oe.utilities || 0) + 
                                  (oe.depreciation || 0) + (oe.marketing || 0) + (oe.professional || 0) + 
                                  (oe.insurance || 0) + (oe.otherExpenses || 0);
    }
    
    // Operating Profit
    pl.operatingProfit = pl.grossProfit - (pl.operatingExpenses?.totalOperatingExpenses || 0);
    
    // Total Non-Operating Income
    if (pl.nonOperatingIncome) {
      const noi = pl.nonOperatingIncome;
      noi.totalNonOperatingIncome = (noi.interestIncome || 0) + (noi.dividendIncome || 0) + 
                                    (noi.gainOnSale || 0) + (noi.otherIncome || 0);
    }
    
    // Total Non-Operating Expenses
    if (pl.nonOperatingExpenses) {
      const noe = pl.nonOperatingExpenses;
      noe.totalNonOperatingExpenses = (noe.interestExpense || 0) + (noe.lossOnSale || 0) + 
                                      (noe.otherExpenses || 0);
    }
    
    // Profit Before Tax
    pl.profitBeforeTax = pl.operatingProfit + (pl.nonOperatingIncome?.totalNonOperatingIncome || 0) - 
                         (pl.nonOperatingExpenses?.totalNonOperatingExpenses || 0);
    
    // Net Profit
    pl.netProfit = pl.profitBeforeTax - (pl.taxExpense || 0);
  }
  
  // Calculate Cash Flow totals
  if (this.cashFlow) {
    const cf = this.cashFlow;
    
    // Net Cash from Operating Activities
    if (cf.operatingActivities) {
      const oa = cf.operatingActivities;
      oa.netCashFromOperating = (oa.netProfit || 0) + (oa.depreciation || 0) + 
                                (oa.changeInReceivables || 0) + (oa.changeInInventory || 0) + 
                                (oa.changeInPayables || 0) + (oa.otherOperatingChanges || 0);
    }
    
    // Net Cash from Investing Activities
    if (cf.investingActivities) {
      const ia = cf.investingActivities;
      ia.netCashFromInvesting = (ia.purchaseOfPPE || 0) + (ia.saleOfPPE || 0) + 
                                (ia.purchaseOfInvestments || 0) + (ia.saleOfInvestments || 0) + 
                                (ia.otherInvestingChanges || 0);
    }
    
    // Net Cash from Financing Activities
    if (cf.financingActivities) {
      const fa = cf.financingActivities;
      fa.netCashFromFinancing = (fa.proceedsFromDebt || 0) + (fa.repaymentOfDebt || 0) + 
                                (fa.proceedsFromEquity || 0) + (fa.dividendsPaid || 0) + 
                                (fa.otherFinancingChanges || 0);
    }
    
    // Net Change in Cash
    cf.netChangeInCash = (cf.operatingActivities?.netCashFromOperating || 0) + 
                         (cf.investingActivities?.netCashFromInvesting || 0) + 
                         (cf.financingActivities?.netCashFromFinancing || 0);
    
    // Cash at End
    cf.cashAtEnd = (cf.cashAtBeginning || 0) + cf.netChangeInCash;
  }
  
  next();
});

// Method to create new version
financialStatementSchema.methods.createNewVersion = function() {
  const newStatement = new this.constructor(this.toObject());
  newStatement._id = new mongoose.Types.ObjectId();
  newStatement.version = this.version + 1;
  newStatement.previousVersionId = this._id;
  newStatement.status = 'draft';
  newStatement.approvalDate = undefined;
  newStatement.isNew = true;
  
  return newStatement;
};

// Method to approve statement
financialStatementSchema.methods.approve = function(approverDetails) {
  this.status = 'approved';
  this.approvalDate = new Date();
  
  if (approverDetails) {
    this.directors.push({
      name: approverDetails.name,
      position: approverDetails.position,
      approvalDate: new Date(),
      signature: approverDetails.signature
    });
  }
  
  return this.save();
};

// Method to file with authorities
financialStatementSchema.methods.fileWithSSM = function(referenceNumber) {
  this.filing.filedWithSSM = true;
  this.filing.ssmFilingDate = new Date();
  this.filing.ssmReferenceNumber = referenceNumber;
  this.status = 'filed';
  
  return this.save();
};

// Method to file with LHDN
financialStatementSchema.methods.fileWithLHDN = function(referenceNumber) {
  this.filing.filedWithLHDN = true;
  this.filing.lhdnFilingDate = new Date();
  this.filing.lhdnReferenceNumber = referenceNumber;
  
  return this.save();
};

// Method to add attachment
financialStatementSchema.methods.addAttachment = function(attachmentData) {
  this.attachments.push({
    ...attachmentData,
    uploadDate: new Date()
  });
  
  return this.save();
};

// Method to validate financial statement
financialStatementSchema.methods.validateStatement = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.clientId) errors.push('Client ID is required');
  if (!this.entityId) errors.push('Entity ID is required');
  if (!this.statementType) errors.push('Statement type is required');
  if (!this.financialYear.startDate) errors.push('Financial year start date is required');
  if (!this.financialYear.endDate) errors.push('Financial year end date is required');
  
  // Date validation
  if (this.financialYear.startDate >= this.financialYear.endDate) {
    errors.push('Financial year start date must be before end date');
  }
  
  // Balance sheet validation
  if (this.statementType === 'balance_sheet' && this.balanceSheet) {
    const totalAssets = this.balanceSheet.assets?.totalAssets || 0;
    const totalLiabilitiesEquity = (this.balanceSheet.liabilities?.totalLiabilities || 0) + 
                                   (this.balanceSheet.equity?.totalEquity || 0);
    
    if (Math.abs(totalAssets - totalLiabilitiesEquity) > 0.01) {
      errors.push('Balance sheet does not balance: Assets must equal Liabilities + Equity');
    }
  }
  
  // Warning validations
  if (this.status === 'draft' && this.approvalDate) {
    warnings.push('Statement is in draft but has approval date');
  }
  
  if (this.profitLoss?.netProfit < 0) {
    warnings.push('Company shows a net loss');
  }
  
  if (this.balanceSheet && this.financialRatios) {
    const currentRatio = parseFloat(this.financialRatios.currentRatio);
    if (currentRatio < 1.0) {
      warnings.push('Current ratio is below 1.0, indicating potential liquidity issues');
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get statements by entity
financialStatementSchema.statics.getByEntity = function(entityId, entityType, options = {}) {
  const { statementType, financialYear, status, isActive = true } = options;
  const query = { entityId, entityType, isActive };
  
  if (statementType) query.statementType = statementType;
  if (status) query.status = status;
  if (financialYear) {
    query['financialYear.endDate'] = {
      $gte: new Date(financialYear, 0, 1),
      $lt: new Date(financialYear + 1, 0, 1)
    };
  }
  
  return this.find(query).sort({ 'financialYear.endDate': -1, version: -1 });
};

// Static method to get latest version
financialStatementSchema.statics.getLatestVersion = function(entityId, entityType, statementType, financialYearEnd) {
  return this.findOne({
    entityId,
    entityType,
    statementType,
    'financialYear.endDate': financialYearEnd,
    isActive: true
  }).sort({ version: -1 });
};

// Static method to get statements requiring filing
financialStatementSchema.statics.getStatementsRequiringFiling = function(options = {}) {
  const { limit = 50, skip = 0, authority = 'SSM' } = options;
  
  const query = {
    status: 'approved',
    isActive: true
  };
  
  if (authority === 'SSM') {
    query['filing.filedWithSSM'] = false;
  } else if (authority === 'LHDN') {
    query['filing.filedWithLHDN'] = false;
  }
  
  return this.find(query)
    .sort({ 'financialYear.endDate': 1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get financial summary
financialStatementSchema.statics.getFinancialSummary = function(entityId, entityType, years = 3) {
  const endDate = new Date();
  const startDate = new Date(endDate.getFullYear() - years, 0, 1);
  
  return this.aggregate([
    {
      $match: {
        entityId: mongoose.Types.ObjectId(entityId),
        entityType,
        statementType: 'profit_loss',
        'financialYear.endDate': { $gte: startDate, $lte: endDate },
        isActive: true
      }
    },
    {
      $group: {
        _id: { $year: '$financialYear.endDate' },
        totalRevenue: { $last: '$profitLoss.revenue.totalRevenue' },
        netProfit: { $last: '$profitLoss.netProfit' },
        version: { $max: '$version' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

module.exports = mongoose.model('FinancialStatement', financialStatementSchema);