const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client'
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'entityType'
  },
  entityType: {
    type: String,
    enum: ['Company', 'Llp', 'Partnership']
  },
  reportType: {
    type: String,
    enum: [
      'financial_summary',
      'tax_computation',
      'compliance_status',
      'workflow_progress',
      'audit_trail',
      'user_activity',
      'system_performance',
      'revenue_analysis',
      'expense_analysis',
      'tax_analysis',
      'client_summary',
      'document_status',
      'submission_status',
      'payment_status',
      'custom_report'
    ],
    required: true
  },
  reportCategory: {
    type: String,
    enum: [
      'financial',
      'tax',
      'compliance',
      'operational',
      'administrative',
      'analytical',
      'regulatory',
      'management'
    ],
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  // Report Parameters
  parameters: {
    dateRange: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    period: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom']
    },
    filters: {
      clientIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Client'
      }],
      entityIds: [{ type: mongoose.Schema.Types.ObjectId }],
      userIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }],
      statuses: [{ type: String }],
      categories: [{ type: String }],
      customFilters: { type: mongoose.Schema.Types.Mixed }
    },
    groupBy: [{ type: String }],
    sortBy: {
      field: { type: String },
      order: {
        type: String,
        enum: ['asc', 'desc'],
        default: 'desc'
      }
    },
    includeSubtotals: { type: Boolean, default: false },
    includeCharts: { type: Boolean, default: false },
    includeDetails: { type: Boolean, default: true }
  },
  // Report Data
  data: {
    summary: {
      totalRecords: { type: Number, default: 0 },
      totalAmount: { type: Number, default: 0 },
      averageAmount: { type: Number, default: 0 },
      currency: { type: String, default: 'MYR' },
      keyMetrics: { type: mongoose.Schema.Types.Mixed }
    },
    details: [{
      recordId: { type: mongoose.Schema.Types.ObjectId },
      recordType: { type: String },
      data: { type: mongoose.Schema.Types.Mixed }
    }],
    aggregations: [{
      groupKey: { type: String },
      groupValue: { type: String },
      count: { type: Number },
      sum: { type: Number },
      average: { type: Number },
      min: { type: Number },
      max: { type: Number },
      percentage: { type: Number }
    }],
    charts: [{
      chartType: {
        type: String,
        enum: ['bar', 'line', 'pie', 'doughnut', 'area', 'scatter']
      },
      title: { type: String },
      data: { type: mongoose.Schema.Types.Mixed },
      options: { type: mongoose.Schema.Types.Mixed }
    }],
    tables: [{
      title: { type: String },
      headers: [{ type: String }],
      rows: [{ type: mongoose.Schema.Types.Mixed }],
      totals: { type: mongoose.Schema.Types.Mixed }
    }]
  },
  // Report Status
  status: {
    type: String,
    enum: ['pending', 'generating', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },
  progress: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  // Generation Information
  generation: {
    startTime: { type: Date },
    endTime: { type: Date },
    duration: { type: Number }, // in milliseconds
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    generationMethod: {
      type: String,
      enum: ['manual', 'scheduled', 'api', 'system'],
      default: 'manual'
    },
    dataSource: {
      type: String,
      enum: ['database', 'api', 'file_import', 'manual_entry'],
      default: 'database'
    },
    recordsProcessed: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 },
    warningCount: { type: Number, default: 0 }
  },
  // Output Information
  output: {
    format: {
      type: String,
      enum: ['pdf', 'excel', 'csv', 'json', 'html', 'xml'],
      default: 'pdf'
    },
    fileName: { type: String },
    filePath: { type: String },
    fileSize: { type: Number }, // in bytes
    downloadCount: { type: Number, default: 0 },
    lastDownloaded: { type: Date },
    expiryDate: { type: Date },
    isPublic: { type: Boolean, default: false },
    shareToken: { type: String },
    password: { type: String } // for password-protected reports
  },
  // Scheduling Information
  schedule: {
    isScheduled: { type: Boolean, default: false },
    frequency: {
      type: String,
      enum: ['once', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly']
    },
    cronExpression: { type: String },
    nextRunDate: { type: Date },
    lastRunDate: { type: Date },
    isActive: { type: Boolean, default: true },
    recipients: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      email: { type: String },
      deliveryMethod: {
        type: String,
        enum: ['email', 'notification', 'download_link'],
        default: 'email'
      }
    }]
  },
  // Template Information
  template: {
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReportTemplate'
    },
    templateName: { type: String },
    customTemplate: { type: mongoose.Schema.Types.Mixed },
    styling: {
      theme: {
        type: String,
        enum: ['default', 'corporate', 'modern', 'classic'],
        default: 'default'
      },
      colors: {
        primary: { type: String, default: '#007bff' },
        secondary: { type: String, default: '#6c757d' },
        success: { type: String, default: '#28a745' },
        warning: { type: String, default: '#ffc107' },
        danger: { type: String, default: '#dc3545' }
      },
      fonts: {
        header: { type: String, default: 'Arial' },
        body: { type: String, default: 'Arial' }
      }
    }
  },
  // Access Control
  access: {
    visibility: {
      type: String,
      enum: ['private', 'shared', 'public', 'organization'],
      default: 'private'
    },
    sharedWith: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      permission: {
        type: String,
        enum: ['view', 'download', 'edit'],
        default: 'view'
      },
      sharedDate: { type: Date, default: Date.now }
    }],
    accessLog: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      action: {
        type: String,
        enum: ['view', 'download', 'share', 'edit', 'delete']
      },
      timestamp: { type: Date, default: Date.now },
      ipAddress: { type: String },
      userAgent: { type: String }
    }]
  },
  // Error Information
  errors: [{
    errorCode: { type: String },
    errorMessage: { type: String },
    errorDetails: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    }
  }],
  // Metadata
  metadata: {
    tags: [{ type: String }],
    notes: { type: String },
    version: { type: Number, default: 1 },
    parentReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report'
    },
    customFields: { type: mongoose.Schema.Types.Mixed },
    source: {
      type: String,
      enum: ['web_app', 'mobile_app', 'api', 'system'],
      default: 'web_app'
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
  suppressReservedKeysWarning: true
});

// Indexes for better query performance
reportSchema.index({ userId: 1 });
reportSchema.index({ clientId: 1 });
reportSchema.index({ entityId: 1, entityType: 1 });
reportSchema.index({ reportType: 1 });
reportSchema.index({ reportCategory: 1 });
reportSchema.index({ status: 1 });
reportSchema.index({ createdAt: 1 });
reportSchema.index({ 'schedule.isScheduled': 1, 'schedule.isActive': 1 });
reportSchema.index({ 'schedule.nextRunDate': 1 });
reportSchema.index({ 'output.expiryDate': 1 });
reportSchema.index({ 'access.visibility': 1 });
reportSchema.index({ isActive: 1 });

// Virtual for report identifier
reportSchema.virtual('reportIdentifier').get(function() {
  return `${this.reportType.toUpperCase()}-${this.createdAt.getFullYear()}-${this._id.toString().slice(-6)}`;
});

// Virtual for formatted file size
reportSchema.virtual('formattedFileSize').get(function() {
  if (!this.output?.fileSize) return 'N/A';
  
  const size = this.output.fileSize;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
});

// Virtual for generation duration
reportSchema.virtual('formattedDuration').get(function() {
  if (!this.generation?.duration) return 'N/A';
  
  const duration = this.generation.duration;
  if (duration < 1000) return `${duration} ms`;
  if (duration < 60000) return `${(duration / 1000).toFixed(1)} s`;
  return `${(duration / 60000).toFixed(1)} min`;
});

// Virtual for report summary
reportSchema.virtual('reportSummary').get(function() {
  return {
    identifier: this.reportIdentifier,
    title: this.title,
    type: this.reportType,
    category: this.reportCategory,
    status: this.status,
    progress: this.progress,
    createdAt: this.createdAt,
    fileSize: this.formattedFileSize,
    duration: this.formattedDuration,
    downloadCount: this.output?.downloadCount || 0
  };
});

// Virtual for schedule summary
reportSchema.virtual('scheduleSummary').get(function() {
  if (!this.schedule?.isScheduled) return null;
  
  return {
    frequency: this.schedule.frequency,
    nextRun: this.schedule.nextRunDate,
    lastRun: this.schedule.lastRunDate,
    isActive: this.schedule.isActive,
    recipientCount: this.schedule.recipients?.length || 0
  };
});

// Pre-populate related data
reportSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'userId',
    select: 'name email role'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'generation.generatedBy',
    select: 'name email'
  });
  next();
});

// Pre-save middleware
reportSchema.pre('save', function(next) {
  // Calculate generation duration
  if (this.generation?.startTime && this.generation?.endTime) {
    this.generation.duration = this.generation.endTime - this.generation.startTime;
  }
  
  // Set expiry date if not set
  if (!this.output?.expiryDate && this.status === 'completed') {
    const expiryDays = this.schedule?.isScheduled ? 30 : 7; // Scheduled reports expire in 30 days, others in 7 days
    this.output.expiryDate = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);
  }
  
  // Generate share token if public
  if (this.access?.visibility === 'public' && !this.output?.shareToken) {
    this.output.shareToken = require('crypto').randomBytes(32).toString('hex');
  }
  
  next();
});

// Method to start generation
reportSchema.methods.startGeneration = function(generatedBy) {
  this.status = 'generating';
  this.progress = 0;
  this.generation.startTime = new Date();
  this.generation.generatedBy = generatedBy;
  this.errors = [];
  
  return this.save();
};

// Method to update progress
reportSchema.methods.updateProgress = function(progress, recordsProcessed = 0) {
  this.progress = Math.min(Math.max(progress, 0), 100);
  if (recordsProcessed > 0) {
    this.generation.recordsProcessed = recordsProcessed;
  }
  
  return this.save();
};

// Method to complete generation
reportSchema.methods.completeGeneration = function(outputData) {
  this.status = 'completed';
  this.progress = 100;
  this.generation.endTime = new Date();
  
  if (outputData) {
    Object.assign(this.output, outputData);
  }
  
  return this.save();
};

// Method to fail generation
reportSchema.methods.failGeneration = function(error) {
  this.status = 'failed';
  this.generation.endTime = new Date();
  
  this.errors.push({
    errorMessage: error.message || error,
    errorDetails: error.stack || error,
    severity: 'high'
  });
  
  return this.save();
};

// Method to add error
reportSchema.methods.addError = function(errorData) {
  this.errors.push({
    ...errorData,
    timestamp: new Date()
  });
  
  this.generation.errorCount = (this.generation.errorCount || 0) + 1;
  
  return this.save();
};

// Method to add warning
reportSchema.methods.addWarning = function(warningData) {
  this.errors.push({
    ...warningData,
    severity: 'low',
    timestamp: new Date()
  });
  
  this.generation.warningCount = (this.generation.warningCount || 0) + 1;
  
  return this.save();
};

// Method to share report
reportSchema.methods.shareWith = function(userId, permission = 'view') {
  const existingShare = this.access.sharedWith.find(share => 
    share.userId.toString() === userId.toString()
  );
  
  if (existingShare) {
    existingShare.permission = permission;
    existingShare.sharedDate = new Date();
  } else {
    this.access.sharedWith.push({
      userId,
      permission,
      sharedDate: new Date()
    });
  }
  
  return this.save();
};

// Method to log access
reportSchema.methods.logAccess = function(userId, action, metadata = {}) {
  this.access.accessLog.push({
    userId,
    action,
    timestamp: new Date(),
    ipAddress: metadata.ipAddress,
    userAgent: metadata.userAgent
  });
  
  if (action === 'download') {
    this.output.downloadCount = (this.output.downloadCount || 0) + 1;
    this.output.lastDownloaded = new Date();
  }
  
  return this.save();
};

// Method to schedule report
reportSchema.methods.scheduleReport = function(scheduleData) {
  this.schedule = {
    ...this.schedule,
    ...scheduleData,
    isScheduled: true,
    isActive: true
  };
  
  // Calculate next run date based on frequency
  this.calculateNextRunDate();
  
  return this.save();
};

// Method to calculate next run date
reportSchema.methods.calculateNextRunDate = function() {
  if (!this.schedule?.frequency) return;
  
  const now = new Date();
  let nextRun = new Date(now);
  
  switch (this.schedule.frequency) {
    case 'daily':
      nextRun.setDate(nextRun.getDate() + 1);
      break;
    case 'weekly':
      nextRun.setDate(nextRun.getDate() + 7);
      break;
    case 'monthly':
      nextRun.setMonth(nextRun.getMonth() + 1);
      break;
    case 'quarterly':
      nextRun.setMonth(nextRun.getMonth() + 3);
      break;
    case 'yearly':
      nextRun.setFullYear(nextRun.getFullYear() + 1);
      break;
  }
  
  this.schedule.nextRunDate = nextRun;
};

// Method to validate report
reportSchema.methods.validateReport = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.userId) errors.push('User ID is required');
  if (!this.reportType) errors.push('Report type is required');
  if (!this.reportCategory) errors.push('Report category is required');
  if (!this.title) errors.push('Report title is required');
  
  // Parameter validation
  if (this.parameters?.dateRange) {
    const { startDate, endDate } = this.parameters.dateRange;
    if (startDate && endDate && startDate > endDate) {
      errors.push('Start date cannot be after end date');
    }
  }
  
  // Schedule validation
  if (this.schedule?.isScheduled) {
    if (!this.schedule.frequency) {
      errors.push('Frequency is required for scheduled reports');
    }
    if (!this.schedule.recipients || this.schedule.recipients.length === 0) {
      warnings.push('No recipients specified for scheduled report');
    }
  }
  
  // Output validation
  if (this.status === 'completed' && !this.output?.filePath) {
    errors.push('File path is required for completed reports');
  }
  
  // Warning validations
  if (this.output?.expiryDate && this.output.expiryDate < new Date()) {
    warnings.push('Report has expired');
  }
  
  if (this.generation?.errorCount > 0) {
    warnings.push(`Report generation had ${this.generation.errorCount} errors`);
  }
  
  if (this.data?.summary?.totalRecords === 0) {
    warnings.push('Report contains no data');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get reports by user
reportSchema.statics.getByUser = function(userId, options = {}) {
  const { reportType, status, limit = 50, skip = 0 } = options;
  const query = { userId, isActive: true };
  
  if (reportType) query.reportType = reportType;
  if (status) query.status = status;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get scheduled reports
reportSchema.statics.getScheduledReports = function(dueDate = new Date()) {
  return this.find({
    'schedule.isScheduled': true,
    'schedule.isActive': true,
    'schedule.nextRunDate': { $lte: dueDate },
    isActive: true
  }).sort({ 'schedule.nextRunDate': 1 });
};

// Static method to get expired reports
reportSchema.statics.getExpiredReports = function() {
  return this.find({
    'output.expiryDate': { $lt: new Date() },
    status: 'completed',
    isActive: true
  });
};

// Static method to get report statistics
reportSchema.statics.getReportStats = function(userId, period = 'month') {
  const now = new Date();
  let startDate;
  
  switch (period) {
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  
  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        createdAt: { $gte: startDate },
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          type: '$reportType',
          status: '$status'
        },
        count: { $sum: 1 },
        totalSize: { $sum: '$output.fileSize' },
        totalDownloads: { $sum: '$output.downloadCount' },
        avgDuration: { $avg: '$generation.duration' }
      }
    },
    {
      $group: {
        _id: '$_id.type',
        statuses: {
          $push: {
            status: '$_id.status',
            count: '$count',
            totalSize: '$totalSize',
            totalDownloads: '$totalDownloads',
            avgDuration: '$avgDuration'
          }
        },
        totalReports: { $sum: '$count' },
        totalSize: { $sum: '$totalSize' },
        totalDownloads: { $sum: '$totalDownloads' }
      }
    },
    { $sort: { totalReports: -1 } }
  ]);
};

module.exports = mongoose.model('Report', reportSchema);