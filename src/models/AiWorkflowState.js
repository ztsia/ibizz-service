const mongoose = require('mongoose');

const aiWorkflowStateSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client'
  },
  workflowInstanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowInstance'
  },
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  currentStepId: {
    type: String
  },
  workflowData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  agentStates: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  contextData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  stepHistory: {
    type: [{
      stepId: String,
      stepName: String,
      completedAt: Date,
      aiAssistance: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
      },
      userInputs: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
      },
      outputs: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
      }
    }],
    default: []
  },
  userPreferences: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  lastActivity: {
    type: Date,
    default: Date.now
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
aiWorkflowStateSchema.index({ userId: 1, sessionId: 1 }, { unique: true });
aiWorkflowStateSchema.index({ clientId: 1 });
aiWorkflowStateSchema.index({ workflowInstanceId: 1 });
aiWorkflowStateSchema.index({ isActive: 1 });
aiWorkflowStateSchema.index({ lastActivity: -1 });
aiWorkflowStateSchema.index({ currentStepId: 1 });

// Virtual for session duration
aiWorkflowStateSchema.virtual('sessionDuration').get(function() {
  const durationMs = this.lastActivity - this.createdAt;
  return Math.round(durationMs / (1000 * 60)); // in minutes
});

// Virtual for session duration display
aiWorkflowStateSchema.virtual('sessionDurationDisplay').get(function() {
  const minutes = this.sessionDuration;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (hours > 0) {
    return `${hours}h ${remainingMinutes}m`;
  }
  return `${minutes}m`;
});

// Virtual for progress summary
aiWorkflowStateSchema.virtual('progressSummary').get(function() {
  const totalSteps = this.stepHistory.length;
  const currentStep = this.currentStepId || 'Not started';
  
  return {
    totalSteps,
    currentStep,
    lastActivity: this.lastActivity
  };
});

// Pre-populate related data
aiWorkflowStateSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'userId',
    select: 'firstName lastName email'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail'
  }).populate({
    path: 'workflowInstanceId',
    select: 'status progressPercentage currentStepId'
  });
  next();
});

// Method to update current step
aiWorkflowStateSchema.methods.updateCurrentStep = async function(stepId, stepData = {}) {
  this.currentStepId = stepId;
  this.lastActivity = new Date();
  
  // Update workflow data
  Object.assign(this.workflowData, stepData);
  
  return await this.save();
};

// Method to complete step
aiWorkflowStateSchema.methods.completeStep = async function(stepId, stepName, outputs = {}, aiAssistance = {}) {
  // Add to step history
  this.stepHistory.push({
    stepId,
    stepName,
    completedAt: new Date(),
    aiAssistance,
    userInputs: this.workflowData[stepId] || {},
    outputs
  });
  
  // Update workflow data with outputs
  Object.assign(this.workflowData, outputs);
  
  this.lastActivity = new Date();
  
  return await this.save();
};

// Method to update agent state
aiWorkflowStateSchema.methods.updateAgentState = async function(agentType, state) {
  if (!this.agentStates) {
    this.agentStates = {};
  }
  
  this.agentStates[agentType] = {
    ...this.agentStates[agentType],
    ...state,
    lastUpdated: new Date()
  };
  
  this.lastActivity = new Date();
  
  return await this.save();
};

// Method to update context data
aiWorkflowStateSchema.methods.updateContext = async function(contextUpdates) {
  Object.assign(this.contextData, contextUpdates);
  this.lastActivity = new Date();
  
  return await this.save();
};

// Method to update user preferences
aiWorkflowStateSchema.methods.updatePreferences = async function(preferences) {
  Object.assign(this.userPreferences, preferences);
  this.lastActivity = new Date();
  
  return await this.save();
};

// Method to get agent state
aiWorkflowStateSchema.methods.getAgentState = function(agentType) {
  return this.agentStates[agentType] || {};
};

// Method to get step history for specific step
aiWorkflowStateSchema.methods.getStepHistory = function(stepId) {
  return this.stepHistory.filter(step => step.stepId === stepId);
};

// Method to get last completed step
aiWorkflowStateSchema.methods.getLastCompletedStep = function() {
  if (this.stepHistory.length === 0) {
    return null;
  }
  
  return this.stepHistory[this.stepHistory.length - 1];
};

// Method to check if step was completed
aiWorkflowStateSchema.methods.isStepCompleted = function(stepId) {
  return this.stepHistory.some(step => step.stepId === stepId);
};

// Method to deactivate session
aiWorkflowStateSchema.methods.deactivate = async function() {
  this.isActive = false;
  this.lastActivity = new Date();
  
  return await this.save();
};

// Method to reactivate session
aiWorkflowStateSchema.methods.reactivate = async function() {
  this.isActive = true;
  this.lastActivity = new Date();
  
  return await this.save();
};

// Method to reset workflow state
aiWorkflowStateSchema.methods.reset = async function() {
  this.currentStepId = null;
  this.workflowData = {};
  this.agentStates = {};
  this.contextData = {};
  this.stepHistory = [];
  this.lastActivity = new Date();
  
  return await this.save();
};

// Static method to get active session for user
aiWorkflowStateSchema.statics.getActiveSession = function(userId, sessionId) {
  return this.findOne({
    userId,
    sessionId,
    isActive: true
  });
};

// Static method to get user's active sessions
aiWorkflowStateSchema.statics.getUserActiveSessions = function(userId, options = {}) {
  const { limit = 10, skip = 0 } = options;
  
  return this.find({
    userId,
    isActive: true
  })
  .sort({ lastActivity: -1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get sessions by workflow instance
aiWorkflowStateSchema.statics.getByWorkflowInstance = function(workflowInstanceId) {
  return this.find({ workflowInstanceId })
    .sort({ lastActivity: -1 });
};

// Static method to cleanup inactive sessions
aiWorkflowStateSchema.statics.cleanupInactiveSessions = function(hoursThreshold = 24) {
  const cutoffDate = new Date(Date.now() - (hoursThreshold * 60 * 60 * 1000));
  
  return this.updateMany(
    {
      isActive: true,
      lastActivity: { $lt: cutoffDate }
    },
    {
      $set: { isActive: false }
    }
  );
};

// Static method to get session statistics
aiWorkflowStateSchema.statics.getSessionStats = function(userId, startDate, endDate) {
  const matchQuery = { userId };
  
  if (startDate || endDate) {
    matchQuery.createdAt = {};
    if (startDate) matchQuery.createdAt.$gte = new Date(startDate);
    if (endDate) matchQuery.createdAt.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: null,
        totalSessions: { $sum: 1 },
        activeSessions: {
          $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
        },
        avgSessionDuration: {
          $avg: {
            $divide: [
              { $subtract: ['$lastActivity', '$createdAt'] },
              1000 * 60 // Convert to minutes
            ]
          }
        },
        totalStepsCompleted: {
          $sum: { $size: '$stepHistory' }
        }
      }
    }
  ]);
};

module.exports = mongoose.model('AiWorkflowState', aiWorkflowStateSchema);