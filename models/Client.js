const mongoose = require('mongoose');
const ClientHistory = require('./ClientHistory');

const clientSchema = new mongoose.Schema({
  // Flat Form Fields
  companyName: { type: String },
  companyRegistrationNumber: { type: String },
  businessCode: { type: String },
  taxReferenceNo: { type: String },
  businessActivity: { type: String },
  financialPeriod: { type: String },
  street: { type: String },
  city: { type: String },
  province: { type: String },
  postalCode: { type: String },
  country: { type: String },
  currency: { type: String },
  managementStructureText: { type: String },
  website: { type: String },
  contactPerson: { type: String },
  contactEmail: { type: String },
  contactPhone: { type: String },
  contactFax: { type: String },

  // Metadata
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE'
  },
  assignedPreparer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  image: { type: String },
  lastContactTime: { type: Date },

  // Legacy Data Support
  // We keep step1 as a Mixed type to allow reading old records that used nested structure.
  // We do NOT define schemas for step2/3/4 as they are no longer used.
  step1: { type: mongoose.Schema.Types.Mixed },
  addressLegacy: { type: mongoose.Schema.Types.Mixed, default: {} },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for client display name
clientSchema.virtual('displayName').get(function () {
  return this.companyName || (this.step1 && this.step1.companyName) || 'Unnamed Client';
});

// Index for better query performance
clientSchema.index({ name: 1 });
clientSchema.index({ email: 1 });
clientSchema.index({ company: 1 });
clientSchema.index({ industry: 1 });
clientSchema.index({ city: 1 });
clientSchema.index({ country: 1 });
clientSchema.index({ status: 1 });
clientSchema.index({ assignedPreparer: 1 });
clientSchema.index({ contactEmail: 1 });
clientSchema.index({ 'addressLegacy.city': 1 });
clientSchema.index({ 'addressLegacy.province': 1 });

// Pre-populate user data
clientSchema.pre(/^find/, function (next) {
  this.populate({
    path: 'assignedPreparer',
    select: 'firstName lastName email'
  });
  next();
});

// Middleware to track changes
clientSchema.pre('save', async function (next) {
  if (this.isNew) {
    // For new documents, we'll log creation in post save
    return next();
  }

  // Store original document for comparison (raw MongoDB doc, no virtuals/population)
  this._original = await this.constructor.collection.findOne({ _id: this._id });
  next();
});

clientSchema.post('save', async function (doc) {
  try {
    const updatedBy = doc._updatedBy; // Use the explicitly set updatedBy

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
      // Compare and log changes (use clean data without virtuals/population)
      const changes = getChangedFields(doc._original, doc.toObject({ virtuals: false, depopulate: true }));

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
  const skipFields = [
    'updatedAt', 'createdAt', '__v', '_id', 'id', '_original',
    // Legacy synced fields (duplicates of primary fields)
    'name', 'company', 'email', 'contactNumber', 'industry', 'step1'
  ];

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
clientSchema.methods.setUpdatedBy = function (userId) {
  this._updatedBy = userId;
  return this;
};

module.exports = mongoose.model('Client', clientSchema);