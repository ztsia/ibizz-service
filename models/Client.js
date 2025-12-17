const mongoose = require('mongoose');
const ClientHistory = require('./ClientHistory');

// Step 1 Schema - aligned with frontend form
const Step1Schema = new mongoose.Schema({
  companyName: { type: String, required: true },
  companyRegistrationNumber: { type: String },
  characterizationOfBusinessActivity: { type: String },
  taxReferenceNo: { type: String, required: true },
  businessActivity: { type: String },
  businessCode: { type: String, required: true },
  financialPeriod: { type: String },
  website: { type: String },
  contactPerson: { type: String },
  contactEmail: { type: String },
  contactPhone: { type: String },
  contactFax: { type: String },
  street: { type: String },
  city: { type: String },
  province: { type: String },
  postalCode: { type: String },
  country: { type: String },
  currency: { type: String },
  managementStructureText: { type: String },
}, { _id: false });

// Step 2 Schema
const Step2Schema = new mongoose.Schema({
  localOrgChartFile: { type: String },
  departmentsFile: { type: String },
  departmentsTable: { type: mongoose.Schema.Types.Mixed },
  totalHeadcount: { type: Number },
  businessActivitiesOverview: { type: String },
}, { _id: false });

// Step 3 Schema
const Step3Schema = new mongoose.Schema({
  groupStructureFile: { type: String },
  associatedPersonsFile: { type: String },
  associatedPersonsTable: { type: mongoose.Schema.Types.Mixed },
}, { _id: false });

// Step 4 Schema
const Step4Schema = new mongoose.Schema({
  groupHistory: { type: String },
  productsAndServices: { type: String },
  geographicMarkets: { type: String },
  supplyChains: { type: String },
  restructuring: { type: String },
  interEntityFinancialActivities: { type: String },
  centralFinancingEntity: { type: String },
  transferPricingPolicy: { type: String },
}, { _id: false });

const clientSchema = new mongoose.Schema({
  // List view fields (optional - populated from step1 data or set separately)
  name: {
    type: String
  },
  email: {
    type: String
  },
  contactNumber: {
    type: String
  },
  company: {
    type: String
  },
  industry: {
    type: String
  },
  website: {
    type: String
  },
  address: {
    type: String
  },
  city: {
    type: String
  },
  country: {
    type: String
  },
  description: {
    type: String
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'INACTIVE'],
    default: 'ACTIVE'
  },
  image: {
    type: String
  },
  lastContactTime: {
    type: Date
  },

  // Legacy fields (kept for backward compatibility)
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
    type: String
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
  // Address Information (legacy - kept as Mixed for backward compatibility)
  addressLegacy: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  isActive: {
    type: Boolean,
    default: true
  },
  assignedPreparer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  // Form fields (flat - for single-page form)
  companyName: { type: String },
  businessCode: { type: String },
  taxReferenceNo: { type: String },
  businessActivity: { type: String },
  financialPeriod: { type: String },
  street: { type: String },
  province: { type: String },
  postalCode: { type: String },
  currency: { type: String },
  managementStructureText: { type: String },

  // Extended form data (legacy - kept for backward compatibility)
  step1: { type: Step1Schema },
  step2: { type: Step2Schema },
  step3: { type: Step3Schema },
  step4: { type: Step4Schema },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for client display name
clientSchema.virtual('displayName').get(function () {
  return this.name || 'Unnamed Client';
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

  // Store original document for comparison
  this._original = await this.constructor.findById(this._id).lean();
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
clientSchema.methods.setUpdatedBy = function (userId) {
  this._updatedBy = userId;
  return this;
};

module.exports = mongoose.model('Client', clientSchema);