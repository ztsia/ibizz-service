const mongoose = require('mongoose');

const aiDocumentAnalysisSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ClientDocument',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  stepExecutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowStepExecution'
  },
  analysisType: {
    type: String,
    enum: ['classification', 'extraction', 'validation'],
    required: true
  },
  analysisResult: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  confidenceScore: {
    type: Number,
    min: 0,
    max: 1,
    default: 0
  },
  extractedData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  detectedCategories: {
    type: [{
      category: String,
      confidence: Number,
      subcategories: [{
        name: String,
        confidence: Number
      }]
    }],
    default: []
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  analysisDate: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
aiDocumentAnalysisSchema.index({ documentId: 1 });
aiDocumentAnalysisSchema.index({ userId: 1 });
aiDocumentAnalysisSchema.index({ stepExecutionId: 1 });
aiDocumentAnalysisSchema.index({ analysisType: 1 });
aiDocumentAnalysisSchema.index({ confidenceScore: -1 });
aiDocumentAnalysisSchema.index({ analysisDate: -1 });
aiDocumentAnalysisSchema.index({ 'detectedCategories.category': 1 });

// Virtual for confidence level
aiDocumentAnalysisSchema.virtual('confidenceLevel').get(function() {
  if (this.confidenceScore >= 0.9) return 'Very High';
  if (this.confidenceScore >= 0.7) return 'High';
  if (this.confidenceScore >= 0.5) return 'Medium';
  if (this.confidenceScore >= 0.3) return 'Low';
  return 'Very Low';
});

// Virtual for confidence percentage
aiDocumentAnalysisSchema.virtual('confidencePercentage').get(function() {
  return Math.round(this.confidenceScore * 100);
});

// Virtual for primary category
aiDocumentAnalysisSchema.virtual('primaryCategory').get(function() {
  if (!this.detectedCategories || this.detectedCategories.length === 0) {
    return null;
  }
  
  return this.detectedCategories.reduce((prev, current) => {
    return (prev.confidence > current.confidence) ? prev : current;
  });
});

// Virtual for analysis summary
aiDocumentAnalysisSchema.virtual('analysisSummary').get(function() {
  return {
    type: this.analysisType,
    confidence: this.confidenceLevel,
    primaryCategory: this.primaryCategory?.category || 'Unknown',
    extractedFields: Object.keys(this.extractedData || {}).length,
    analysisDate: this.analysisDate
  };
});

// Pre-populate related data
aiDocumentAnalysisSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'documentId',
    select: 'documentName fileName category status'
  }).populate({
    path: 'userId',
    select: 'firstName lastName email'
  }).populate({
    path: 'stepExecutionId',
    select: 'stepName status'
  });
  next();
});

// Method to add extracted field
aiDocumentAnalysisSchema.methods.addExtractedField = async function(fieldName, fieldValue, confidence = 1) {
  if (!this.extractedData) {
    this.extractedData = {};
  }
  
  this.extractedData[fieldName] = {
    value: fieldValue,
    confidence: confidence,
    extractedAt: new Date()
  };
  
  return await this.save();
};

// Method to add detected category
aiDocumentAnalysisSchema.methods.addDetectedCategory = async function(category, confidence, subcategories = []) {
  this.detectedCategories.push({
    category,
    confidence,
    subcategories
  });
  
  return await this.save();
};

// Method to update confidence score
aiDocumentAnalysisSchema.methods.updateConfidence = async function(newScore) {
  if (newScore >= 0 && newScore <= 1) {
    this.confidenceScore = newScore;
    return await this.save();
  }
  throw new Error('Confidence score must be between 0 and 1');
};

// Method to get extracted field
aiDocumentAnalysisSchema.methods.getExtractedField = function(fieldName) {
  return this.extractedData[fieldName] || null;
};

// Method to get all extracted fields with high confidence
aiDocumentAnalysisSchema.methods.getHighConfidenceFields = function(threshold = 0.7) {
  const highConfidenceFields = {};
  
  for (const [fieldName, fieldData] of Object.entries(this.extractedData || {})) {
    if (fieldData.confidence >= threshold) {
      highConfidenceFields[fieldName] = fieldData;
    }
  }
  
  return highConfidenceFields;
};

// Method to get categories above confidence threshold
aiDocumentAnalysisSchema.methods.getCategoriesAboveThreshold = function(threshold = 0.5) {
  return this.detectedCategories.filter(cat => cat.confidence >= threshold);
};

// Method to check if analysis is reliable
aiDocumentAnalysisSchema.methods.isReliable = function(threshold = 0.7) {
  return this.confidenceScore >= threshold;
};

// Method to validate extracted data
aiDocumentAnalysisSchema.methods.validateExtractedData = function(validationRules = {}) {
  const errors = [];
  const warnings = [];
  
  for (const [fieldName, fieldData] of Object.entries(this.extractedData || {})) {
    const rules = validationRules[fieldName];
    if (!rules) continue;
    
    const value = fieldData.value;
    const confidence = fieldData.confidence;
    
    // Check confidence threshold
    if (rules.minConfidence && confidence < rules.minConfidence) {
      warnings.push(`${fieldName} has low confidence (${Math.round(confidence * 100)}%)`);
    }
    
    // Check required fields
    if (rules.required && (!value || value === '')) {
      errors.push(`${fieldName} is required but not extracted`);
    }
    
    // Check data type
    if (rules.type && value && typeof value !== rules.type) {
      errors.push(`${fieldName} should be of type ${rules.type}`);
    }
    
    // Check format (regex)
    if (rules.pattern && value && !new RegExp(rules.pattern).test(value)) {
      errors.push(`${fieldName} format is invalid`);
    }
    
    // Check value range
    if (rules.minValue && value && value < rules.minValue) {
      errors.push(`${fieldName} is below minimum value (${rules.minValue})`);
    }
    
    if (rules.maxValue && value && value > rules.maxValue) {
      errors.push(`${fieldName} exceeds maximum value (${rules.maxValue})`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Method to merge with another analysis
aiDocumentAnalysisSchema.methods.mergeWith = async function(otherAnalysis) {
  // Merge extracted data
  Object.assign(this.extractedData, otherAnalysis.extractedData);
  
  // Merge detected categories
  this.detectedCategories.push(...otherAnalysis.detectedCategories);
  
  // Update confidence score (average)
  this.confidenceScore = (this.confidenceScore + otherAnalysis.confidenceScore) / 2;
  
  // Merge metadata
  Object.assign(this.metadata, otherAnalysis.metadata);
  
  return await this.save();
};

// Static method to get analyses by document
aiDocumentAnalysisSchema.statics.getByDocument = function(documentId, options = {}) {
  const { analysisType, minConfidence } = options;
  const query = { documentId };
  
  if (analysisType) query.analysisType = analysisType;
  if (minConfidence) query.confidenceScore = { $gte: minConfidence };
  
  return this.find(query).sort({ analysisDate: -1 });
};

// Static method to get latest analysis for document
aiDocumentAnalysisSchema.statics.getLatestAnalysis = function(documentId, analysisType) {
  const query = { documentId };
  if (analysisType) query.analysisType = analysisType;
  
  return this.findOne(query).sort({ analysisDate: -1 });
};

// Static method to get user's analysis history
aiDocumentAnalysisSchema.statics.getUserAnalysisHistory = function(userId, options = {}) {
  const { limit = 50, skip = 0, analysisType, minConfidence } = options;
  const query = { userId };
  
  if (analysisType) query.analysisType = analysisType;
  if (minConfidence) query.confidenceScore = { $gte: minConfidence };
  
  return this.find(query)
    .sort({ analysisDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get analysis statistics
aiDocumentAnalysisSchema.statics.getAnalysisStats = function(userId, startDate, endDate) {
  const matchQuery = { userId };
  
  if (startDate || endDate) {
    matchQuery.analysisDate = {};
    if (startDate) matchQuery.analysisDate.$gte = new Date(startDate);
    if (endDate) matchQuery.analysisDate.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$analysisType',
        totalAnalyses: { $sum: 1 },
        avgConfidence: { $avg: '$confidenceScore' },
        highConfidenceCount: {
          $sum: { $cond: [{ $gte: ['$confidenceScore', 0.7] }, 1, 0] }
        },
        lowConfidenceCount: {
          $sum: { $cond: [{ $lt: ['$confidenceScore', 0.5] }, 1, 0] }
        },
        totalExtractedFields: {
          $sum: {
            $size: {
              $objectToArray: { $ifNull: ['$extractedData', {}] }
            }
          }
        }
      }
    },
    {
      $addFields: {
        highConfidenceRate: {
          $cond: {
            if: { $gt: ['$totalAnalyses', 0] },
            then: { $divide: ['$highConfidenceCount', '$totalAnalyses'] },
            else: 0
          }
        },
        lowConfidenceRate: {
          $cond: {
            if: { $gt: ['$totalAnalyses', 0] },
            then: { $divide: ['$lowConfidenceCount', '$totalAnalyses'] },
            else: 0
          }
        },
        avgExtractedFields: {
          $cond: {
            if: { $gt: ['$totalAnalyses', 0] },
            then: { $divide: ['$totalExtractedFields', '$totalAnalyses'] },
            else: 0
          }
        }
      }
    }
  ]);
};

// Static method to get category distribution
aiDocumentAnalysisSchema.statics.getCategoryDistribution = function(analysisType, startDate, endDate) {
  const matchQuery = { analysisType };
  
  if (startDate || endDate) {
    matchQuery.analysisDate = {};
    if (startDate) matchQuery.analysisDate.$gte = new Date(startDate);
    if (endDate) matchQuery.analysisDate.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    { $unwind: '$detectedCategories' },
    {
      $group: {
        _id: '$detectedCategories.category',
        count: { $sum: 1 },
        avgConfidence: { $avg: '$detectedCategories.confidence' },
        highConfidenceCount: {
          $sum: { $cond: [{ $gte: ['$detectedCategories.confidence', 0.7] }, 1, 0] }
        }
      }
    },
    {
      $addFields: {
        highConfidenceRate: {
          $cond: {
            if: { $gt: ['$count', 0] },
            then: { $divide: ['$highConfidenceCount', '$count'] },
            else: 0
          }
        }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Static method to find similar analyses
aiDocumentAnalysisSchema.statics.findSimilarAnalyses = function(documentId, threshold = 0.8) {
  return this.aggregate([
    { $match: { documentId } },
    {
      $lookup: {
        from: 'aidocumentanalyses',
        let: { currentCategories: '$detectedCategories' },
        pipeline: [
          {
            $match: {
              documentId: { $ne: documentId },
              $expr: {
                $gt: [
                  {
                    $size: {
                      $setIntersection: [
                        '$detectedCategories.category',
                        '$$currentCategories.category'
                      ]
                    }
                  },
                  0
                ]
              }
            }
          }
        ],
        as: 'similarAnalyses'
      }
    },
    {
      $addFields: {
        similarAnalyses: {
          $filter: {
            input: '$similarAnalyses',
            cond: { $gte: ['$$this.confidenceScore', threshold] }
          }
        }
      }
    }
  ]);
};

module.exports = mongoose.model('AiDocumentAnalysis', aiDocumentAnalysisSchema);