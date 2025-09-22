const mongoose = require('mongoose');

const aiInteractionLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client'
  },
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling'
  },
  workflowInstanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowInstance'
  },
  stepExecutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowStepExecution'
  },
  interactionType: {
    type: String,
    enum: ['chat', 'analysis', 'classification', 'workflow', 'assistance'],
    required: true
  },
  agentType: {
    type: String,
    enum: ['welcome', 'classifier', 'analyzer', 'rag', 'workflow', 'help', 'chat'],
    required: true
  },
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  userQuery: {
    type: String,
    required: true
  },
  assistantResponse: {
    type: String,
    required: true
  },
  contextData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  suggestions: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  processingTime: {
    type: Number, // in milliseconds
    default: 0
  },
  status: {
    type: String,
    enum: ['success', 'error', 'timeout'],
    default: 'success'
  },
  errorMessage: {
    type: String
  },
  interactionDate: {
    type: Date,
    default: Date.now
  },
  feedbackRating: {
    type: String,
    enum: ['1', '2', '3', '4', '5']
  },
  feedbackComments: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
aiInteractionLogSchema.index({ userId: 1, sessionId: 1 });
aiInteractionLogSchema.index({ clientId: 1 });
aiInteractionLogSchema.index({ taxFilingId: 1 });
aiInteractionLogSchema.index({ workflowInstanceId: 1 });
aiInteractionLogSchema.index({ interactionType: 1 });
aiInteractionLogSchema.index({ agentType: 1 });
aiInteractionLogSchema.index({ status: 1 });
aiInteractionLogSchema.index({ interactionDate: -1 });
aiInteractionLogSchema.index({ feedbackRating: 1 });

// Virtual for processing time display
aiInteractionLogSchema.virtual('processingTimeDisplay').get(function() {
  if (this.processingTime < 1000) {
    return `${this.processingTime}ms`;
  }
  return `${(this.processingTime / 1000).toFixed(2)}s`;
});

// Virtual for interaction summary
aiInteractionLogSchema.virtual('interactionSummary').get(function() {
  return {
    type: this.interactionType,
    agent: this.agentType,
    status: this.status,
    processingTime: this.processingTimeDisplay,
    hasError: !!this.errorMessage,
    hasFeedback: !!this.feedbackRating
  };
});

// Virtual for query preview
aiInteractionLogSchema.virtual('queryPreview').get(function() {
  if (this.userQuery.length <= 100) {
    return this.userQuery;
  }
  return this.userQuery.substring(0, 97) + '...';
});

// Virtual for response preview
aiInteractionLogSchema.virtual('responsePreview').get(function() {
  if (this.assistantResponse.length <= 200) {
    return this.assistantResponse;
  }
  return this.assistantResponse.substring(0, 197) + '...';
});

// Pre-populate related data
aiInteractionLogSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'userId',
    select: 'firstName lastName email'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail'
  }).populate({
    path: 'taxFilingId',
    select: 'taxYear filingType filingStatus'
  }).populate({
    path: 'workflowInstanceId',
    select: 'status progressPercentage currentStepId'
  }).populate({
    path: 'stepExecutionId',
    select: 'stepName status'
  });
  next();
});

// Method to add feedback
aiInteractionLogSchema.methods.addFeedback = async function(rating, comments = '') {
  this.feedbackRating = rating.toString();
  this.feedbackComments = comments;
  
  return await this.save();
};

// Method to update processing time
aiInteractionLogSchema.methods.updateProcessingTime = async function(startTime) {
  this.processingTime = Date.now() - startTime;
  
  return await this.save();
};

// Method to set error
aiInteractionLogSchema.methods.setError = async function(errorMessage) {
  this.status = 'error';
  this.errorMessage = errorMessage;
  
  return await this.save();
};

// Method to set timeout
aiInteractionLogSchema.methods.setTimeout = async function() {
  this.status = 'timeout';
  this.errorMessage = 'Request timed out';
  
  return await this.save();
};

// Method to add suggestion
aiInteractionLogSchema.methods.addSuggestion = async function(suggestionKey, suggestionValue) {
  if (!this.suggestions) {
    this.suggestions = {};
  }
  
  this.suggestions[suggestionKey] = suggestionValue;
  
  return await this.save();
};

// Method to update context
aiInteractionLogSchema.methods.updateContext = async function(contextUpdates) {
  Object.assign(this.contextData, contextUpdates);
  
  return await this.save();
};

// Method to check if interaction was successful
aiInteractionLogSchema.methods.isSuccessful = function() {
  return this.status === 'success' && !this.errorMessage;
};

// Method to check if has positive feedback
aiInteractionLogSchema.methods.hasPositiveFeedback = function() {
  return this.feedbackRating && parseInt(this.feedbackRating) >= 4;
};

// Method to check if has negative feedback
aiInteractionLogSchema.methods.hasNegativeFeedback = function() {
  return this.feedbackRating && parseInt(this.feedbackRating) <= 2;
};

// Static method to get session interactions
aiInteractionLogSchema.statics.getSessionInteractions = function(sessionId, options = {}) {
  const { limit = 100, skip = 0 } = options;
  
  return this.find({ sessionId })
    .sort({ interactionDate: 1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get user interactions
aiInteractionLogSchema.statics.getUserInteractions = function(userId, options = {}) {
  const { limit = 50, skip = 0, interactionType, agentType, status } = options;
  const query = { userId };
  
  if (interactionType) query.interactionType = interactionType;
  if (agentType) query.agentType = agentType;
  if (status) query.status = status;
  
  return this.find(query)
    .sort({ interactionDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get interactions by workflow
aiInteractionLogSchema.statics.getWorkflowInteractions = function(workflowInstanceId, options = {}) {
  const { interactionType, agentType } = options;
  const query = { workflowInstanceId };
  
  if (interactionType) query.interactionType = interactionType;
  if (agentType) query.agentType = agentType;
  
  return this.find(query).sort({ interactionDate: 1 });
};

// Static method to get interaction statistics
aiInteractionLogSchema.statics.getInteractionStats = function(userId, startDate, endDate) {
  const matchQuery = { userId };
  
  if (startDate || endDate) {
    matchQuery.interactionDate = {};
    if (startDate) matchQuery.interactionDate.$gte = new Date(startDate);
    if (endDate) matchQuery.interactionDate.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: {
          interactionType: '$interactionType',
          agentType: '$agentType'
        },
        totalInteractions: { $sum: 1 },
        successfulInteractions: {
          $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
        },
        errorInteractions: {
          $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] }
        },
        avgProcessingTime: { $avg: '$processingTime' },
        totalProcessingTime: { $sum: '$processingTime' },
        feedbackCount: {
          $sum: {
            $cond: [
              { $ne: ['$feedbackRating', null] },
              1,
              0
            ]
          }
        },
        avgFeedbackRating: {
          $avg: {
            $cond: [
              { $ne: ['$feedbackRating', null] },
              { $toDouble: '$feedbackRating' },
              null
            ]
          }
        }
      }
    },
    {
      $addFields: {
        successRate: {
          $cond: {
            if: { $gt: ['$totalInteractions', 0] },
            then: { $divide: ['$successfulInteractions', '$totalInteractions'] },
            else: 0
          }
        },
        errorRate: {
          $cond: {
            if: { $gt: ['$totalInteractions', 0] },
            then: { $divide: ['$errorInteractions', '$totalInteractions'] },
            else: 0
          }
        },
        feedbackRate: {
          $cond: {
            if: { $gt: ['$totalInteractions', 0] },
            then: { $divide: ['$feedbackCount', '$totalInteractions'] },
            else: 0
          }
        }
      }
    }
  ]);
};

// Static method to get popular queries
aiInteractionLogSchema.statics.getPopularQueries = function(agentType, limit = 10) {
  return this.aggregate([
    { $match: { agentType, status: 'success' } },
    {
      $group: {
        _id: '$userQuery',
        count: { $sum: 1 },
        avgProcessingTime: { $avg: '$processingTime' },
        avgFeedbackRating: {
          $avg: {
            $cond: [
              { $ne: ['$feedbackRating', null] },
              { $toDouble: '$feedbackRating' },
              null
            ]
          }
        },
        lastUsed: { $max: '$interactionDate' }
      }
    },
    { $sort: { count: -1 } },
    { $limit: limit }
  ]);
};

// Static method to get error analysis
aiInteractionLogSchema.statics.getErrorAnalysis = function(startDate, endDate) {
  const matchQuery = { status: 'error' };
  
  if (startDate || endDate) {
    matchQuery.interactionDate = {};
    if (startDate) matchQuery.interactionDate.$gte = new Date(startDate);
    if (endDate) matchQuery.interactionDate.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: {
          agentType: '$agentType',
          errorMessage: '$errorMessage'
        },
        count: { $sum: 1 },
        firstOccurrence: { $min: '$interactionDate' },
        lastOccurrence: { $max: '$interactionDate' },
        sampleQueries: { $push: '$userQuery' }
      }
    },
    {
      $addFields: {
        sampleQueries: { $slice: ['$sampleQueries', 3] }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

module.exports = mongoose.model('AiInteractionLog', aiInteractionLogSchema);