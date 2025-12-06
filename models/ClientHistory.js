const mongoose = require('mongoose');

const clientHistorySchema = new mongoose.Schema({
  client: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  fieldName: {
    type: String,
    required: true
  },
  fieldPath: {
    type: String,
    required: true
  },
  previousValue: {
    type: mongoose.Schema.Types.Mixed
  },
  currentValue: {
    type: mongoose.Schema.Types.Mixed
  },
  changeType: {
    type: String,
    enum: ['create', 'update', 'delete'],
    required: true
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  changeDescription: {
    type: String
  },
  metadata: {
    userAgent: String,
    ipAddress: String,
    sessionId: String
  }
}, {
  timestamps: true
});

// Index for better query performance
clientHistorySchema.index({ client: 1, createdAt: -1 });
clientHistorySchema.index({ updatedBy: 1 });
clientHistorySchema.index({ fieldName: 1 });
clientHistorySchema.index({ changeType: 1 });

// Pre-populate user and client data
clientHistorySchema.pre(/^find/, function(next) {
  this.populate({
    path: 'updatedBy',
    select: 'firstName lastName email'
  }).populate({
    path: 'client',
    select: 'taxId businessName'
  });
  next();
});

// Virtual for formatted change description
clientHistorySchema.virtual('formattedChange').get(function() {
  const fieldDisplay = this.fieldName.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
  
  switch (this.changeType) {
    case 'create':
      return `Created ${fieldDisplay}: ${this.currentValue}`;
    case 'update':
      return `Updated ${fieldDisplay}: "${this.previousValue}" → "${this.currentValue}"`;
    case 'delete':
      return `Deleted ${fieldDisplay}: "${this.previousValue}"`;
    default:
      return `${this.changeType} ${fieldDisplay}`;
  }
});

// Static method to log a change
clientHistorySchema.statics.logChange = async function(clientId, fieldName, fieldPath, previousValue, currentValue, changeType, updatedBy, metadata = {}) {
  try {
    const historyEntry = new this({
      client: clientId,
      fieldName,
      fieldPath,
      previousValue,
      currentValue,
      changeType,
      updatedBy,
      metadata
    });
    
    return await historyEntry.save();
  } catch (error) {
    console.error('Error logging client change:', error);
    throw error;
  }
};

// Static method to get client history
clientHistorySchema.statics.getClientHistory = async function(clientId, options = {}) {
  const {
    limit = 50,
    skip = 0,
    fieldName,
    changeType,
    startDate,
    endDate,
    updatedBy
  } = options;
  
  const query = { client: clientId };
  
  if (fieldName) query.fieldName = fieldName;
  if (changeType) query.changeType = changeType;
  if (updatedBy) query.updatedBy = updatedBy;
  
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }
  
  return await this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('ClientHistory', clientHistorySchema);