const mongoose = require('mongoose');
const ClientHistory = require('./ClientHistory');

const clientSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Basic Information
  name: {
    type: String,
    required: true
  },
  primeSolutions: {
    type: String
  },
  companyRegistrationNumber: {
    type: String
  },
  latestFinancialYear: {
    type: String
  },
  contactEmail: {
    type: String,
    required: true
  },
  contactFax: {
    type: String
  },
  ownership: {
    type: String,
    enum: ['General', 'Finance', 'Healthcare']
  },
  contactPerson: {
    type: String
  },
  contactPhone: {
    type: String
  },
  website: {
    type: String
  },
  // Address Information
  address: {
    street: {
      type: String,
      required: true
    },
    city: {
      type: String,
      required: true
    },
    province: {
      type: String,
      required: true
    },
    postalCode: {
      type: String,
      required: true
    },
    country: {
      type: String,
      required: true
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  assignedPreparer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for client display name
clientSchema.virtual('displayName').get(function() {
  return this.name || 'Unnamed Client';
});

// Index for better query performance
clientSchema.index({ user: 1 });
clientSchema.index({ name: 1 });
clientSchema.index({ assignedPreparer: 1 });
clientSchema.index({ contactEmail: 1 });
clientSchema.index({ 'address.city': 1 });
clientSchema.index({ 'address.province': 1 });

// Pre-populate user data
clientSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'user',
    select: 'firstName lastName email phone'
  }).populate({
    path: 'assignedPreparer',
    select: 'firstName lastName email'
  });
  next();
});

// Middleware to track changes
clientSchema.pre('save', async function(next) {
  if (this.isNew) {
    // For new documents, we'll log creation in post save
    return next();
  }
  
  // Store original document for comparison
  this._original = await this.constructor.findById(this._id).lean();
  next();
});

clientSchema.post('save', async function(doc) {
  try {
    const updatedBy = doc._updatedBy || doc.user; // Fallback to user if updatedBy not set
    
    if (doc.isNew) {
      // Log creation of new client
      await ClientHistory.logChange(
        doc._id,
        'client',
        'client',
        null,
        'Client created',
        'create',
        updatedBy
      );
    } else if (doc._original) {
      // Compare and log changes
      const changes = getChangedFields(doc._original, doc.toObject());
      
      for (const change of changes) {
        await ClientHistory.logChange(
          doc._id,
          change.fieldName,
          change.fieldPath,
          change.previousValue,
          change.currentValue,
          'update',
          updatedBy
        );
      }
    }
  } catch (error) {
    console.error('Error logging client history:', error);
  }
});

// Helper function to detect changed fields
function getChangedFields(original, current, path = '', fieldName = '') {
  const changes = [];
  
  // Skip certain fields from tracking
  const skipFields = ['updatedAt', 'createdAt', '__v', '_id'];
  
  for (const key in current) {
    if (skipFields.includes(key)) continue;
    
    const currentPath = path ? `${path}.${key}` : key;
    const currentFieldName = fieldName ? `${fieldName}.${key}` : key;
    
    if (original[key] === undefined && current[key] !== undefined) {
      // New field added
      changes.push({
        fieldName: currentFieldName,
        fieldPath: currentPath,
        previousValue: null,
        currentValue: current[key]
      });
    } else if (original[key] !== undefined && current[key] === undefined) {
      // Field removed
      changes.push({
        fieldName: currentFieldName,
        fieldPath: currentPath,
        previousValue: original[key],
        currentValue: null
      });
    } else if (typeof current[key] === 'object' && current[key] !== null && !Array.isArray(current[key]) && !(current[key] instanceof Date)) {
      // Nested object - recurse
      const nestedChanges = getChangedFields(original[key] || {}, current[key], currentPath, currentFieldName);
      changes.push(...nestedChanges);
    } else if (Array.isArray(current[key])) {
      // Array comparison
      if (JSON.stringify(original[key]) !== JSON.stringify(current[key])) {
        changes.push({
          fieldName: currentFieldName,
          fieldPath: currentPath,
          previousValue: original[key],
          currentValue: current[key]
        });
      }
    } else if (original[key] !== current[key]) {
      // Simple field change
      changes.push({
        fieldName: currentFieldName,
        fieldPath: currentPath,
        previousValue: original[key],
        currentValue: current[key]
      });
    }
  }
  
  return changes;
}

// Method to set the user who is making the update
clientSchema.methods.setUpdatedBy = function(userId) {
  this._updatedBy = userId;
  return this;
};

module.exports = mongoose.model('Client', clientSchema);