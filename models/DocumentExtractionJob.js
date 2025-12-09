const mongoose = require('mongoose');

const documentExtractionJobSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    index: true
  },
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    index: true
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
    default: 'pending',
    index: true
  },
  fileName: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number
  },
  mimeType: {
    type: String
  },
  // Store file buffer temporarily (will be cleared after processing)
  fileBuffer: {
    type: Buffer,
    select: false
  },
  // Request metadata
  requestMetadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Extraction result from AI service
  extractionResult: {
    type: mongoose.Schema.Types.Mixed
  },
  // Result metadata for quick access without loading full result
  resultMetadata: {
    totalItems: { type: Number },
    totalSheets: { type: Number },
    itemTypes: [{ type: String }],
    sheetSources: [{ type: String }],
    resultSize: { type: Number }, // Size of result in bytes (approximate)
    hasData: { type: Boolean, default: false }
  },
  // Timestamp when result was stored
  resultStoredAt: {
    type: Date
  },
  // Error information if failed
  error: {
    message: { type: String },
    code: { type: String },
    details: { type: mongoose.Schema.Types.Mixed }
  },
  // Processing timestamps
  startedAt: {
    type: Date
  },
  completedAt: {
    type: Date
  },
  // Retry information
  retryCount: {
    type: Number,
    default: 0
  },
  maxRetries: {
    type: Number,
    default: 3
  },
  // Notification sent flag
  notificationSent: {
    type: Boolean,
    default: false
  },
  // Progress tracking
  progress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  progressMessage: {
    type: String
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
documentExtractionJobSchema.index({ userId: 1, status: 1 });
documentExtractionJobSchema.index({ status: 1, createdAt: 1 });
documentExtractionJobSchema.index({ createdAt: -1 });
documentExtractionJobSchema.index({ completedAt: -1 });

// Virtual for job duration
documentExtractionJobSchema.virtual('duration').get(function() {
  if (this.startedAt && this.completedAt) {
    return this.completedAt - this.startedAt;
  }
  return null;
});

// Method to update progress
documentExtractionJobSchema.methods.updateProgress = function(progress, message) {
  this.progress = Math.min(100, Math.max(0, progress));
  if (message) {
    this.progressMessage = message;
  }
  return this.save();
};

// Method to mark as processing
documentExtractionJobSchema.methods.markAsProcessing = function() {
  this.status = 'processing';
  this.startedAt = new Date();
  this.progress = 10;
  this.progressMessage = 'Starting extraction...';
  return this.save();
};

// Method to mark as completed
documentExtractionJobSchema.methods.markAsCompleted = function(result) {
  this.status = 'completed';
  this.completedAt = new Date();
  this.progress = 100;
  this.progressMessage = 'Extraction completed successfully';
  this.extractionResult = result;
  this.resultStoredAt = new Date();
  
  // Extract and store result metadata for quick access
  if (result) {
    try {
      // Calculate approximate result size
      const resultSize = JSON.stringify(result).length;
      
      // Extract metadata from result structure
      const metadata = {
        resultSize,
        hasData: true
      };
      
      // Extract summary information if available
      if (result.summary) {
        metadata.totalItems = result.summary.totalItems;
        metadata.itemTypes = result.summary.itemTypes || [];
        metadata.sheetSources = result.summary.sheetSources || [];
      } else if (result.extractedItems !== undefined) {
        // Fallback: extract from direct properties
        metadata.totalItems = typeof result.extractedItems === 'number' 
          ? result.extractedItems 
          : (Array.isArray(result.extractedItems) ? result.extractedItems.length : 0);
        
        if (Array.isArray(result.data)) {
          const itemTypes = new Set();
          const sheetSources = new Set();
          result.data.forEach(item => {
            if (item.type) itemTypes.add(item.type);
            if (item.sheet_source) sheetSources.add(item.sheet_source);
          });
          metadata.itemTypes = Array.from(itemTypes);
          metadata.sheetSources = Array.from(sheetSources);
        }
      }
      
      // Extract totalSheets if available
      if (result.totalSheets !== undefined) {
        metadata.totalSheets = result.totalSheets;
      } else if (result.sheetData && typeof result.sheetData === 'object') {
        metadata.totalSheets = Object.keys(result.sheetData).length;
      }
      
      this.resultMetadata = metadata;
    } catch (error) {
      console.error('Error extracting result metadata:', error);
      // Store basic metadata even if extraction fails
      this.resultMetadata = {
        resultSize: JSON.stringify(result).length,
        hasData: true
      };
    }
  } else {
    this.resultMetadata = {
      hasData: false
    };
  }
  
  // Clear file buffer to save memory
  this.fileBuffer = undefined;
  return this.save();
};

// Method to mark as failed
documentExtractionJobSchema.methods.markAsFailed = function(error) {
  this.status = 'failed';
  this.completedAt = new Date();
  this.error = {
    message: error.message || 'Unknown error',
    code: error.code || 'EXTRACTION_ERROR',
    details: error.details || {}
  };
  // Clear file buffer to save memory
  this.fileBuffer = undefined;
  return this.save();
};

// Static method to get pending jobs
documentExtractionJobSchema.statics.getPendingJobs = function(limit = 10) {
  return this.find({ status: 'pending' })
    .sort({ createdAt: 1 })
    .limit(limit);
};

// Static method to get user jobs
documentExtractionJobSchema.statics.getUserJobs = function(userId, options = {}) {
  const { status, limit = 50, skip = 0, taxFilingId } = options;
  const query = { userId };
  
  if (status) {
    query.status = status;
  }
  
  if (taxFilingId) {
    query.taxFilingId = taxFilingId;
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Pre-save middleware to clear file buffer after processing
documentExtractionJobSchema.pre('save', function(next) {
  // Clear file buffer if job is completed or failed
  if ((this.status === 'completed' || this.status === 'failed') && this.fileBuffer) {
    this.fileBuffer = undefined;
  }
  next();
});

module.exports = mongoose.model('DocumentExtractionJob', documentExtractionJobSchema);

