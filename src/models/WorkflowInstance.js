const mongoose = require('mongoose');

const workflowInstanceSchema = new mongoose.Schema({
  workflowDefinitionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowDefinition',
    required: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  entityType: {
    type: String,
    required: true
  },
  initiatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  currentStepId: {
    type: String
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'completed', 'cancelled', 'error'],
    default: 'active'
  },
  workflowData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  stepStates: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  progressPercentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  completedAt: {
    type: Date
  },
  lastActivityAt: {
    type: Date,
    default: Date.now
  },
  errorMessage: {
    type: String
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
workflowInstanceSchema.index({ workflowDefinitionId: 1 });
workflowInstanceSchema.index({ entityId: 1, entityType: 1 });
workflowInstanceSchema.index({ initiatedBy: 1 });
workflowInstanceSchema.index({ status: 1 });
workflowInstanceSchema.index({ currentStepId: 1 });
workflowInstanceSchema.index({ startedAt: -1 });
workflowInstanceSchema.index({ lastActivityAt: -1 });

// Virtual for duration
workflowInstanceSchema.virtual('duration').get(function() {
  const endTime = this.completedAt || new Date();
  return Math.round((endTime - this.startedAt) / 1000); // in seconds
});

// Virtual for duration display
workflowInstanceSchema.virtual('durationDisplay').get(function() {
  const seconds = this.duration;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${remainingSeconds}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }
  return `${remainingSeconds}s`;
});

// Virtual for status display
workflowInstanceSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    active: 'In Progress',
    paused: 'Paused',
    completed: 'Completed',
    cancelled: 'Cancelled',
    error: 'Error'
  };
  return statusMap[this.status] || this.status;
});

// Pre-populate related data
workflowInstanceSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'workflowDefinitionId',
    select: 'workflowName workflowVersion workflowType entityType'
  }).populate({
    path: 'initiatedBy',
    select: 'firstName lastName email'
  });
  next();
});

// Method to advance to next step
workflowInstanceSchema.methods.advanceToStep = async function(stepId, stepData = {}) {
  this.currentStepId = stepId;
  this.lastActivityAt = new Date();
  
  // Update step state
  if (!this.stepStates) {
    this.stepStates = {};
  }
  
  this.stepStates[stepId] = {
    status: 'active',
    startedAt: new Date(),
    data: stepData
  };
  
  // Update workflow data
  Object.assign(this.workflowData, stepData);
  
  return await this.save();
};

// Method to complete current step
workflowInstanceSchema.methods.completeStep = async function(stepId, outputData = {}) {
  if (!this.stepStates) {
    this.stepStates = {};
  }
  
  if (this.stepStates[stepId]) {
    this.stepStates[stepId].status = 'completed';
    this.stepStates[stepId].completedAt = new Date();
    this.stepStates[stepId].outputData = outputData;
  }
  
  this.lastActivityAt = new Date();
  
  // Update workflow data with output
  Object.assign(this.workflowData, outputData);
  
  // Calculate progress
  await this.calculateProgress();
  
  return await this.save();
};

// Method to calculate progress
workflowInstanceSchema.methods.calculateProgress = async function() {
  try {
    const WorkflowStepDefinition = require('./WorkflowStepDefinition');
    const totalSteps = await WorkflowStepDefinition.countDocuments({
      workflowDefinitionId: this.workflowDefinitionId
    });
    
    if (totalSteps === 0) {
      this.progressPercentage = 0;
      return;
    }
    
    const completedSteps = Object.values(this.stepStates || {})
      .filter(step => step.status === 'completed').length;
    
    this.progressPercentage = Math.round((completedSteps / totalSteps) * 100);
  } catch (error) {
    console.error('Error calculating progress:', error);
  }
};

// Method to pause workflow
workflowInstanceSchema.methods.pause = async function(reason = '') {
  this.status = 'paused';
  this.lastActivityAt = new Date();
  
  if (reason) {
    this.metadata.pauseReason = reason;
  }
  
  return await this.save();
};

// Method to resume workflow
workflowInstanceSchema.methods.resume = async function() {
  this.status = 'active';
  this.lastActivityAt = new Date();
  
  if (this.metadata.pauseReason) {
    delete this.metadata.pauseReason;
  }
  
  return await this.save();
};

// Method to complete workflow
workflowInstanceSchema.methods.complete = async function() {
  this.status = 'completed';
  this.completedAt = new Date();
  this.lastActivityAt = new Date();
  this.progressPercentage = 100;
  
  return await this.save();
};

// Method to cancel workflow
workflowInstanceSchema.methods.cancel = async function(reason = '') {
  this.status = 'cancelled';
  this.lastActivityAt = new Date();
  
  if (reason) {
    this.metadata.cancelReason = reason;
  }
  
  return await this.save();
};

// Method to set error state
workflowInstanceSchema.methods.setError = async function(errorMessage) {
  this.status = 'error';
  this.errorMessage = errorMessage;
  this.lastActivityAt = new Date();
  
  return await this.save();
};

// Method to get current step definition
workflowInstanceSchema.methods.getCurrentStepDefinition = async function() {
  if (!this.currentStepId) {
    return null;
  }
  
  const WorkflowStepDefinition = require('./WorkflowStepDefinition');
  return await WorkflowStepDefinition.findOne({
    workflowDefinitionId: this.workflowDefinitionId,
    stepId: this.currentStepId
  });
};

// Static method to get active instances
workflowInstanceSchema.statics.getActiveInstances = function(options = {}) {
  const { limit = 50, skip = 0, entityType, initiatedBy } = options;
  const query = { status: 'active' };
  
  if (entityType) query.entityType = entityType;
  if (initiatedBy) query.initiatedBy = initiatedBy;
  
  return this.find(query)
    .sort({ lastActivityAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get instances by entity
workflowInstanceSchema.statics.getEntityInstances = function(entityId, entityType, options = {}) {
  const { limit = 50, skip = 0, status } = options;
  const query = { entityId, entityType };
  
  if (status) query.status = status;
  
  return this.find(query)
    .sort({ startedAt: -1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('WorkflowInstance', workflowInstanceSchema);