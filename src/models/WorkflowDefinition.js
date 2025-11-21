const mongoose = require('mongoose');

const workflowDefinitionSchema = new mongoose.Schema({
  workflowName: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  workflowVersion: {
    type: String,
    required: true,
    default: '1.0.0'
  },
  description: {
    type: String,
    trim: true
  },
  workflowType: {
    type: String,
    enum: ['tax_filing', 'document_processing', 'client_onboarding'],
    required: true
  },
  entityType: {
    type: String,
    enum: ['corporate', 'individual', 'partnership'],
    required: true
  },
  workflowSchema: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  stepDefinitions: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  transitionRules: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  validationRules: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isDefault: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
workflowDefinitionSchema.index({ workflowName: 1 });
workflowDefinitionSchema.index({ workflowType: 1, entityType: 1 });
workflowDefinitionSchema.index({ isActive: 1 });
workflowDefinitionSchema.index({ isDefault: 1 });

// Virtual for full workflow identifier
workflowDefinitionSchema.virtual('fullIdentifier').get(function() {
  return `${this.workflowName} v${this.workflowVersion}`;
});

// Virtual for step count
workflowDefinitionSchema.virtual('stepCount').get(function() {
  return this.stepDefinitions ? this.stepDefinitions.length : 0;
});

// Method to get next step
workflowDefinitionSchema.methods.getNextStep = function(currentStepId) {
  if (!this.stepDefinitions || this.stepDefinitions.length === 0) {
    return null;
  }
  
  const currentIndex = this.stepDefinitions.findIndex(step => step.stepId === currentStepId);
  if (currentIndex === -1 || currentIndex === this.stepDefinitions.length - 1) {
    return null;
  }
  
  return this.stepDefinitions[currentIndex + 1];
};

// Method to get previous step
workflowDefinitionSchema.methods.getPreviousStep = function(currentStepId) {
  if (!this.stepDefinitions || this.stepDefinitions.length === 0) {
    return null;
  }
  
  const currentIndex = this.stepDefinitions.findIndex(step => step.stepId === currentStepId);
  if (currentIndex <= 0) {
    return null;
  }
  
  return this.stepDefinitions[currentIndex - 1];
};

// Method to validate step transition
workflowDefinitionSchema.methods.canTransitionTo = function(fromStepId, toStepId) {
  if (!this.transitionRules || !this.transitionRules[fromStepId]) {
    return false;
  }
  
  const allowedTransitions = this.transitionRules[fromStepId];
  return allowedTransitions.includes(toStepId);
};

// Method to get first step
workflowDefinitionSchema.methods.getFirstStep = function() {
  if (!this.stepDefinitions || this.stepDefinitions.length === 0) {
    return null;
  }
  
  return this.stepDefinitions.find(step => step.stepOrder === 1) || this.stepDefinitions[0];
};

// Method to validate workflow data
workflowDefinitionSchema.methods.validateWorkflowData = function(data) {
  if (!this.validationRules) {
    return { isValid: true, errors: [] };
  }
  
  const errors = [];
  
  // Basic validation logic - can be enhanced
  for (const [field, rules] of Object.entries(this.validationRules)) {
    if (rules.required && (!data[field] || data[field] === '')) {
      errors.push(`${field} is required`);
    }
    
    if (rules.type && data[field] && typeof data[field] !== rules.type) {
      errors.push(`${field} must be of type ${rules.type}`);
    }
    
    if (rules.minLength && data[field] && data[field].length < rules.minLength) {
      errors.push(`${field} must be at least ${rules.minLength} characters`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

// Static method to get default workflow for entity type
workflowDefinitionSchema.statics.getDefaultWorkflow = function(workflowType, entityType) {
  return this.findOne({
    workflowType,
    entityType,
    isActive: true,
    isDefault: true
  });
};

// Static method to get active workflows
workflowDefinitionSchema.statics.getActiveWorkflows = function(workflowType, entityType) {
  const query = { isActive: true };
  
  if (workflowType) query.workflowType = workflowType;
  if (entityType) query.entityType = entityType;
  
  return this.find(query).sort({ workflowName: 1, workflowVersion: -1 });
};

// Pre-save middleware to ensure only one default per type/entity
workflowDefinitionSchema.pre('save', async function(next) {
  if (this.isDefault && this.isModified('isDefault')) {
    // Remove default flag from other workflows of same type/entity
    await this.constructor.updateMany(
      {
        workflowType: this.workflowType,
        entityType: this.entityType,
        _id: { $ne: this._id }
      },
      { $set: { isDefault: false } }
    );
  }
  next();
});

module.exports = mongoose.model('WorkflowDefinition', workflowDefinitionSchema);