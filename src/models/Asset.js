const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling'
  },
  assetType: {
    type: String,
    enum: ['property', 'equipment', 'vehicle', 'investment'],
    required: true
  },
  assetName: {
    type: String,
    required: true,
    trim: true
  },
  purchasePrice: {
    type: Number,
    required: true,
    min: 0
  },
  currentValue: {
    type: Number,
    min: 0
  },
  purchaseDate: {
    type: Date,
    required: true
  },
  disposalDate: {
    type: Date
  },
  depreciation: {
    type: Number,
    default: 0,
    min: 0
  },
  description: {
    type: String,
    trim: true
  },
  assetDetails: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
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
assetSchema.index({ clientId: 1, assetType: 1 });
assetSchema.index({ taxFilingId: 1 });
assetSchema.index({ assetType: 1 });
assetSchema.index({ purchaseDate: -1 });
assetSchema.index({ isActive: 1 });
assetSchema.index({ assetName: 1 });
assetSchema.index({ disposalDate: 1 });

// Virtual for formatted purchase price
assetSchema.virtual('formattedPurchasePrice').get(function() {
  return `RM ${this.purchasePrice.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for formatted current value
assetSchema.virtual('formattedCurrentValue').get(function() {
  const value = this.currentValue || this.purchasePrice;
  return `RM ${value.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for asset age in years
assetSchema.virtual('assetAge').get(function() {
  const endDate = this.disposalDate || new Date();
  const ageMs = endDate - this.purchaseDate;
  return Math.floor(ageMs / (1000 * 60 * 60 * 24 * 365.25));
});

// Virtual for depreciation rate
assetSchema.virtual('depreciationRate').get(function() {
  if (this.purchasePrice === 0) return 0;
  return (this.depreciation / this.purchasePrice) * 100;
});

// Virtual for book value
assetSchema.virtual('bookValue').get(function() {
  return Math.max(0, this.purchasePrice - this.depreciation);
});

// Virtual for capital gain/loss
assetSchema.virtual('capitalGainLoss').get(function() {
  if (!this.disposalDate || !this.currentValue) return null;
  return this.currentValue - this.bookValue;
});

// Virtual for asset summary
assetSchema.virtual('assetSummary').get(function() {
  return {
    name: this.assetName,
    type: this.assetType,
    purchasePrice: this.formattedPurchasePrice,
    currentValue: this.formattedCurrentValue,
    bookValue: `RM ${this.bookValue.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`,
    age: `${this.assetAge} years`,
    isActive: this.isActive
  };
});

// Pre-populate related data
assetSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'taxFilingId',
    select: 'taxYear filingType filingStatus'
  });
  next();
});

// Method to calculate depreciation
assetSchema.methods.calculateDepreciation = function(method = 'straight_line', rate = 0.1, years = null) {
  const assetAge = years || this.assetAge;
  let calculatedDepreciation = 0;
  
  switch (method) {
    case 'straight_line':
      calculatedDepreciation = (this.purchasePrice * rate * assetAge);
      break;
      
    case 'declining_balance':
      calculatedDepreciation = this.purchasePrice * (1 - Math.pow(1 - rate, assetAge));
      break;
      
    case 'units_of_production':
      const totalUnits = this.assetDetails.totalExpectedUnits || 1;
      const unitsUsed = this.assetDetails.unitsUsed || 0;
      calculatedDepreciation = (this.purchasePrice * unitsUsed) / totalUnits;
      break;
      
    default:
      calculatedDepreciation = this.depreciation;
  }
  
  // Ensure depreciation doesn't exceed purchase price
  return Math.min(calculatedDepreciation, this.purchasePrice);
};

// Method to update depreciation
assetSchema.methods.updateDepreciation = async function(method = 'straight_line', rate = 0.1) {
  this.depreciation = this.calculateDepreciation(method, rate);
  
  if (!this.assetDetails) {
    this.assetDetails = {};
  }
  
  this.assetDetails.depreciationMethod = method;
  this.assetDetails.depreciationRate = rate;
  this.assetDetails.lastDepreciationUpdate = new Date();
  
  return await this.save();
};

// Method to dispose asset
assetSchema.methods.dispose = async function(disposalDate, disposalValue, disposalReason = '') {
  this.disposalDate = disposalDate;
  this.currentValue = disposalValue;
  this.isActive = false;
  
  if (!this.assetDetails) {
    this.assetDetails = {};
  }
  
  this.assetDetails.disposalReason = disposalReason;
  this.assetDetails.disposalValue = disposalValue;
  
  return await this.save();
};

// Method to reactivate asset
assetSchema.methods.reactivate = async function() {
  this.disposalDate = null;
  this.isActive = true;
  
  if (this.assetDetails) {
    delete this.assetDetails.disposalReason;
    delete this.assetDetails.disposalValue;
  }
  
  return await this.save();
};

// Method to update current value
assetSchema.methods.updateCurrentValue = async function(newValue, valuationDate = new Date(), valuationMethod = '') {
  this.currentValue = newValue;
  
  if (!this.assetDetails) {
    this.assetDetails = {};
  }
  
  if (!this.assetDetails.valuationHistory) {
    this.assetDetails.valuationHistory = [];
  }
  
  this.assetDetails.valuationHistory.push({
    value: newValue,
    date: valuationDate,
    method: valuationMethod
  });
  
  this.assetDetails.lastValuationDate = valuationDate;
  
  return await this.save();
};

// Method to calculate capital gains tax
assetSchema.methods.calculateCapitalGainsTax = function(taxRate = 0.1) {
  const capitalGain = this.capitalGainLoss;
  
  if (!capitalGain || capitalGain <= 0) {
    return 0;
  }
  
  // Apply exemptions based on asset type and holding period
  let exemptionRate = 0;
  
  if (this.assetType === 'property' && this.assetAge >= 5) {
    exemptionRate = 0.1; // 10% exemption for property held over 5 years
  }
  
  const taxableGain = capitalGain * (1 - exemptionRate);
  return taxableGain * taxRate;
};

// Method to get depreciation schedule
assetSchema.methods.getDepreciationSchedule = function(years = 10, method = 'straight_line', rate = 0.1) {
  const schedule = [];
  let remainingValue = this.purchasePrice;
  
  for (let year = 1; year <= years; year++) {
    let yearlyDepreciation = 0;
    
    switch (method) {
      case 'straight_line':
        yearlyDepreciation = this.purchasePrice * rate;
        break;
        
      case 'declining_balance':
        yearlyDepreciation = remainingValue * rate;
        break;
        
      default:
        yearlyDepreciation = this.purchasePrice * rate;
    }
    
    // Ensure we don't depreciate below zero
    yearlyDepreciation = Math.min(yearlyDepreciation, remainingValue);
    remainingValue -= yearlyDepreciation;
    
    schedule.push({
      year,
      yearlyDepreciation,
      accumulatedDepreciation: this.purchasePrice - remainingValue,
      bookValue: remainingValue
    });
    
    if (remainingValue <= 0) break;
  }
  
  return schedule;
};

// Method to validate asset data
assetSchema.methods.validateAssetData = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.assetName) errors.push('Asset name is required');
  if (!this.purchasePrice || this.purchasePrice <= 0) errors.push('Purchase price must be greater than 0');
  if (!this.purchaseDate) errors.push('Purchase date is required');
  
  // Business logic validation
  if (this.purchaseDate > new Date()) {
    errors.push('Purchase date cannot be in the future');
  }
  
  if (this.disposalDate && this.disposalDate < this.purchaseDate) {
    errors.push('Disposal date cannot be before purchase date');
  }
  
  if (this.currentValue && this.currentValue < 0) {
    errors.push('Current value cannot be negative');
  }
  
  if (this.depreciation > this.purchasePrice) {
    errors.push('Depreciation cannot exceed purchase price');
  }
  
  // Warning validations
  if (this.currentValue && this.currentValue > this.purchasePrice * 2) {
    warnings.push('Current value seems unusually high compared to purchase price');
  }
  
  if (this.assetAge > 20 && this.isActive) {
    warnings.push('Asset is quite old, consider reviewing its status');
  }
  
  if (!this.currentValue && this.assetAge > 1) {
    warnings.push('Consider updating current value for accurate reporting');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get assets by client
assetSchema.statics.getByClient = function(clientId, options = {}) {
  const { limit = 50, skip = 0, assetType, isActive = true } = options;
  const query = { clientId, isActive };
  
  if (assetType) query.assetType = assetType;
  
  return this.find(query)
    .sort({ purchaseDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get assets by tax filing
assetSchema.statics.getByTaxFiling = function(taxFilingId, options = {}) {
  const { assetType } = options;
  const query = { taxFilingId };
  
  if (assetType) query.assetType = assetType;
  
  return this.find(query).sort({ purchaseDate: -1 });
};

// Static method to get asset summary
assetSchema.statics.getAssetSummary = function(clientId) {
  return this.aggregate([
    { $match: { clientId: mongoose.Types.ObjectId(clientId) } },
    {
      $group: {
        _id: '$assetType',
        totalPurchaseValue: { $sum: '$purchasePrice' },
        totalCurrentValue: {
          $sum: {
            $cond: [
              { $ne: ['$currentValue', null] },
              '$currentValue',
              '$purchasePrice'
            ]
          }
        },
        totalDepreciation: { $sum: '$depreciation' },
        count: { $sum: 1 },
        activeCount: {
          $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
        },
        avgAge: {
          $avg: {
            $divide: [
              { $subtract: [new Date(), '$purchaseDate'] },
              1000 * 60 * 60 * 24 * 365.25
            ]
          }
        }
      }
    },
    {
      $addFields: {
        totalBookValue: {
          $subtract: ['$totalPurchaseValue', '$totalDepreciation']
        },
        unrealizedGainLoss: {
          $subtract: ['$totalCurrentValue', '$totalPurchaseValue']
        }
      }
    },
    { $sort: { totalPurchaseValue: -1 } }
  ]);
};

// Static method to get disposed assets
assetSchema.statics.getDisposedAssets = function(clientId, options = {}) {
  const { startDate, endDate, limit = 50, skip = 0 } = options;
  const query = {
    clientId: mongoose.Types.ObjectId(clientId),
    disposalDate: { $ne: null }
  };
  
  if (startDate || endDate) {
    query.disposalDate = {};
    if (startDate) query.disposalDate.$gte = new Date(startDate);
    if (endDate) query.disposalDate.$lte = new Date(endDate);
  }
  
  return this.find(query)
    .sort({ disposalDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to calculate total depreciation
assetSchema.statics.calculateTotalDepreciation = function(clientId, taxYear) {
  const startDate = new Date(taxYear, 0, 1);
  const endDate = new Date(taxYear, 11, 31);
  
  return this.aggregate([
    {
      $match: {
        clientId: mongoose.Types.ObjectId(clientId),
        purchaseDate: { $lte: endDate },
        $or: [
          { disposalDate: null },
          { disposalDate: { $gte: startDate } }
        ]
      }
    },
    {
      $group: {
        _id: '$assetType',
        totalDepreciation: { $sum: '$depreciation' },
        count: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: null,
        totalDepreciation: { $sum: '$totalDepreciation' },
        assetTypes: {
          $push: {
            type: '$_id',
            depreciation: '$totalDepreciation',
            count: '$count'
          }
        }
      }
    }
  ]);
};

// Static method to get assets requiring valuation update
assetSchema.statics.getAssetsRequiringValuation = function(monthsThreshold = 12) {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - monthsThreshold);
  
  return this.find({
    isActive: true,
    $or: [
      { 'assetDetails.lastValuationDate': { $lt: cutoffDate } },
      { 'assetDetails.lastValuationDate': { $exists: false } },
      { currentValue: { $exists: false } }
    ]
  }).sort({ purchaseDate: 1 });
};

module.exports = mongoose.model('Asset', assetSchema);