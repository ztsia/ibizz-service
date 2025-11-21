const mongoose = require('mongoose');

const aiStepAssistanceSchema = new mongoose.Schema({
  stepExecutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowStepExecution',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assistanceType: {
    type: String,
    enum: ['classification', 'extraction', 'validation', 'suggestion', 'automation'],
    required: true
  },
  inputData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  aiResponse: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  confidenceScore: {
    type: Number,
    min: 0,
    max: 1,
    default: 0
  },
  suggestions: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  wasAccepted: {
    type: Boolean,
    default: false
  },
  feedback: {
    type: String,
    trim: true
  },
  processedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
aiStepAssistanceSchema.index({ stepExecutionId: 1 });
aiStepAssistanceSchema.index({ userId: 1 });
aiStepAssistanceSchema.index({ assistanceType: 1 });
aiStepAssistanceSchema.index({ wasAccepted: 1 });
aiStepAssistanceSchema.index({ confidenceScore: -1 });
aiStepAssistanceSchema.index({ processedAt: -1 });

// Virtual for confidence level
aiStepAssistanceSchema.virtual('confidenceLevel').get(function() {
  if (this.confidenceScore >= 0.9) return 'Very High';
  if (this.confidenceScore >= 0.7) return 'High';
  if (this.confidenceScore >= 0.5) return 'Medium';
  if (this.confidenceScore >= 0.3) return 'Low';
  return 'Very Low';
});

// Virtual for confidence percentage
aiStepAssistanceSchema.virtual('confidencePercentage').get(function() {
  return Math.round(this.confidenceScore * 100);
});

// Virtual for assistance summary
aiStepAssistanceSchema.virtual('assistanceSummary').get(function() {
  return {
    type: this.assistanceType,
    confidence: this.confidenceLevel,
    accepted: this.wasAccepted,
    processedAt: this.processedAt
  };
});

// Pre-populate related data
aiStepAssistanceSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'stepExecutionId',
    select: 'stepName status workflowInstanceId'
  }).populate({
    path: 'userId',
    select: 'firstName lastName email'
  });
  next();
});

// Method to accept suggestion
aiStepAssistanceSchema.methods.accept = async function(feedback = '') {
  this.wasAccepted = true;
  this.feedback = feedback;
  
  return await this.save();
};

// Method to reject suggestion
aiStepAssistanceSchema.methods.reject = async function(feedback = '') {
  this.wasAccepted = false;
  this.feedback = feedback;
  
  return await this.save();
};

// Method to update confidence score
aiStepAssistanceSchema.methods.updateConfidence = async function(newScore) {
  if (newScore >= 0 && newScore <= 1) {
    this.confidenceScore = newScore;
    return await this.save();
  }
  throw new Error('Confidence score must be between 0 and 1');
};

// Method to add suggestion
aiStepAssistanceSchema.methods.addSuggestion = async function(suggestionKey, suggestionValue) {
  if (!this.suggestions) {
    this.suggestions = {};
  }
  
  this.suggestions[suggestionKey] = suggestionValue;
  
  return await this.save();
};

// Method to get suggestion by key
aiStepAssistanceSchema.methods.getSuggestion = function(suggestionKey) {
  return this.suggestions[suggestionKey] || null;
};

// Method to check if high confidence
aiStepAssistanceSchema.methods.isHighConfidence = function(threshold = 0.7) {
  return this.confidenceScore >= threshold;
};

// Method to get processing time
aiStepAssistanceSchema.methods.getProcessingTime = function() {
  if (!this.createdAt || !this.processedAt) {
    return null;
  }
  
  return this.processedAt - this.createdAt; // in milliseconds
};

// Method to format AI response for display
aiStepAssistanceSchema.methods.formatResponse = function() {
  const response = {
    type: this.assistanceType,
    confidence: {
      score: this.confidenceScore,
      level: this.confidenceLevel,
      percentage: this.confidencePercentage
    },
    data: this.aiResponse,
    suggestions: this.suggestions,
    status: this.wasAccepted ? 'accepted' : 'pending'
  };
  
  if (this.feedback) {
    response.feedback = this.feedback;
  }
  
  return response;
};

// Static method to get assistance by step execution
aiStepAssistanceSchema.statics.getByStepExecution = function(stepExecutionId, options = {}) {
  const { assistanceType } = options;
  const query = { stepExecutionId };
  
  if (assistanceType) query.assistanceType = assistanceType;
  
  return this.find(query).sort({ processedAt: -1 });
};

// Static method to get user's assistance history
aiStepAssistanceSchema.statics.getUserAssistanceHistory = function(userId, options = {}) {
  const { limit = 50, skip = 0, assistanceType, wasAccepted } = options;
  const query = { userId };
  
  if (assistanceType) query.assistanceType = assistanceType;
  if (wasAccepted !== undefined) query.wasAccepted = wasAccepted;
  
  return this.find(query)
    .sort({ processedAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get high confidence suggestions
aiStepAssistanceSchema.statics.getHighConfidenceSuggestions = function(threshold = 0.8, options = {}) {
  const { limit = 50, skip = 0, assistanceType } = options;
  const query = { confidenceScore: { $gte: threshold } };
  
  if (assistanceType) query.assistanceType = assistanceType;
  
  return this.find(query)
    .sort({ confidenceScore: -1, processedAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get assistance statistics
aiStepAssistanceSchema.statics.getAssistanceStats = function(userId, startDate, endDate) {
  const matchQuery = { userId };
  
  if (startDate || endDate) {
    matchQuery.processedAt = {};
    if (startDate) matchQuery.processedAt.$gte = new Date(startDate);
    if (endDate) matchQuery.processedAt.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$assistanceType',
        totalAssistance: { $sum: 1 },
        acceptedCount: {
          $sum: { $cond: [{ $eq: ['$wasAccepted', true] }, 1, 0] }
        },
        avgConfidence: { $avg: '$confidenceScore' },
        highConfidenceCount: {
          $sum: { $cond: [{ $gte: ['$confidenceScore', 0.7] }, 1, 0] }
        }
      }
    },
    {
      $addFields: {
        acceptanceRate: {
          $cond: {
            if: { $gt: ['$totalAssistance', 0] },
            then: { $divide: ['$acceptedCount', '$totalAssistance'] },
            else: 0
          }
        },
        highConfidenceRate: {
          $cond: {
            if: { $gt: ['$totalAssistance', 0] },
            then: { $divide: ['$highConfidenceCount', '$totalAssistance'] },
            else: 0
          }
        }
      }
    }
  ]);
};

// Static method to get feedback analysis
aiStepAssistanceSchema.statics.getFeedbackAnalysis = function(assistanceType, startDate, endDate) {
  const matchQuery = {
    assistanceType,
    feedback: { $exists: true, $ne: '' }
  };
  
  if (startDate || endDate) {
    matchQuery.processedAt = {};
    if (startDate) matchQuery.processedAt.$gte = new Date(startDate);
    if (endDate) matchQuery.processedAt.$lte = new Date(endDate);
  }
  
  return this.find(matchQuery)
    .select('feedback wasAccepted confidenceScore processedAt')
    .sort({ processedAt: -1 });
};

// Static method to get improvement suggestions
aiStepAssistanceSchema.statics.getImprovementSuggestions = function(assistanceType) {
  return this.aggregate([
    { $match: { assistanceType } },
    {
      $group: {
        _id: {
          wasAccepted: '$wasAccepted',
          confidenceRange: {
            $switch: {
              branches: [
                { case: { $gte: ['$confidenceScore', 0.8] }, then: 'high' },
                { case: { $gte: ['$confidenceScore', 0.5] }, then: 'medium' },
                { case: { $lt: ['$confidenceScore', 0.5] }, then: 'low' }
              ],
              default: 'unknown'
            }
          }
        },
        count: { $sum: 1 },
        avgConfidence: { $avg: '$confidenceScore' },
        feedbackSamples: {
          $push: {
            $cond: [
              { $and: [{ $ne: ['$feedback', ''] }, { $ne: ['$feedback', null] }] },
              '$feedback',
              '$$REMOVE'
            ]
          }
        }
      }
    },
    {
      $addFields: {
        feedbackSamples: { $slice: ['$feedbackSamples', 5] }
      }
    }
  ]);
};

module.exports = mongoose.model('AiStepAssistance', aiStepAssistanceSchema);