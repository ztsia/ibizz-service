const mongoose = require('mongoose');

const workflowStepDefinitionSchema = new mongoose.Schema({
  workflowDefinitionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowDefinition',
    required: true
  },
  stepId: {
    type: String,
    required: true
  },
  stepName: {
    type: String,
    required: true,
    trim: true
  },
  stepDescription: {
    type: String,
    trim: true
  },
  stepType: {
    type: String,
    enum: ['manual', 'automated', 'ai_assisted', 'approval', 'validation'],
    required: true
  },
  stepOrder: {
    type: Number,
    required: true
  },
  requiredInputs: {
    type: [String],
    default: []
  },
  expectedOutputs: {
    type: [String],
    default: []
  },
  validationCriteria: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  automationConfig: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  allowedTransitions: {
    type: [String],
    default: []
  },
  isOptional: {
    type: Boolean,
    default: false
  },
  isParallel: {
    type: Boolean,
    default: false
  },
  estimatedDuration: {
    type: Number, // in minutes
    default: 30
  },
  uiConfig: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound index for unique step within workflow
workflowStepDefinitionSchema.index({ workflowDefinitionId: 1, stepId: 1 }, { unique: true });
workflowStepDefinitionSchema.index({ workflowDefinitionId: 1, stepOrder: 1 });
workflowStepDefinitionSchema.index({ stepType: 1 });

// Virtual for step identifier
workflowStepDefinitionSchema.virtual('fullStepId').get(function() {
  return `${this.workflowDefinitionId}-${this.stepId}`;
});

// Virtual for estimated duration display
workflowStepDefinitionSchema.virtual('estimatedDurationDisplay').get(function() {
  const hours = Math.floor(this.estimatedDuration / 60);
  const minutes = this.estimatedDuration % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
});

// Pre-populate workflow definition
workflowStepDefinitionSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'workflowDefinitionId',
    select: 'workflowName workflowVersion workflowType entityType'
  });
  next();
});

// Method to validate step inputs
workflowStepDefinitionSchema.methods.validateInputs = function(inputData) {
  const errors = [];
  
  // Check required inputs
  for (const requiredInput of this.requiredInputs) {
    if (!inputData[requiredInput] || inputData[requiredInput] === '') {
      errors.push(`Required input '${requiredInput}' is missing`);
    }
  }
  
  // Apply validation criteria
  if (this.validationCriteria) {
    for (const [field, criteria] of Object.entries(this.validationCriteria)) {
      const value = inputData[field];
      
      if (criteria.required && (!value || value === '')) {
        errors.push(`${field} is required`);
      }
      
      if (criteria.type && value && typeof value !== criteria.type) {
        errors.push(`${field} must be of type ${criteria.type}`);
      }
      
      if (criteria.minValue && value && value < criteria.minValue) {
        errors.push(`${field} must be at least ${criteria.minValue}`);
      }
      
      if (criteria.maxValue && value && value > criteria.maxValue) {
        errors.push(`${field} must not exceed ${criteria.maxValue}`);
      }
      
      if (criteria.pattern && value && !new RegExp(criteria.pattern).test(value)) {
        errors.push(`${field} format is invalid`);
      }
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

// Method to check if step can be automated
workflowStepDefinitionSchema.methods.canAutomate = function() {
  return this.stepType === 'automated' && this.automationConfig && 
         Object.keys(this.automationConfig).length > 0;
};

// Method to get automation configuration
workflowStepDefinitionSchema.methods.getAutomationConfig = function() {
  if (!this.canAutomate()) {
    return null;
  }
  
  return {
    type: this.automationConfig.type || 'script',
    config: this.automationConfig.config || {},
    timeout: this.automationConfig.timeout || 300000, // 5 minutes default
    retryCount: this.automationConfig.retryCount || 3
  };
};

// Method to check if step requires approval
workflowStepDefinitionSchema.methods.requiresApproval = function() {
  return this.stepType === 'approval';
};

// Method to check if step is AI-assisted
workflowStepDefinitionSchema.methods.isAiAssisted = function() {
  return this.stepType === 'ai_assisted';
};

// Static method to get steps for workflow
workflowStepDefinitionSchema.statics.getWorkflowSteps = function(workflowDefinitionId) {
  return this.find({ workflowDefinitionId })
    .sort({ stepOrder: 1 });
};

// Static method to get step by ID
workflowStepDefinitionSchema.statics.getStepById = function(workflowDefinitionId, stepId) {
  return this.findOne({ workflowDefinitionId, stepId });
};

// Static method to get next step
workflowStepDefinitionSchema.statics.getNextStep = function(workflowDefinitionId, currentStepOrder) {
  return this.findOne({
    workflowDefinitionId,
    stepOrder: { $gt: currentStepOrder }
  }).sort({ stepOrder: 1 });
};

// Static method to get previous step
workflowStepDefinitionSchema.statics.getPreviousStep = function(workflowDefinitionId, currentStepOrder) {
  return this.findOne({
    workflowDefinitionId,
    stepOrder: { $lt: currentStepOrder }
  }).sort({ stepOrder: -1 });
};

module.exports = mongoose.model('WorkflowStepDefinition', workflowStepDefinitionSchema);