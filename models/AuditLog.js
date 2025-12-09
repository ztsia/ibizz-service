const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  // Core Identification
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client'
  },
  sessionId: {
    type: String,
    required: true
  },
  // Action Information
  action: {
    type: String,
    required: true,
    enum: [
      'create',
      'read',
      'update',
      'delete',
      'login',
      'logout',
      'access',
      'download',
      'upload',
      'submit',
      'approve',
      'reject',
      'cancel',
      'export',
      'import',
      'share',
      'unshare',
      'assign',
      'unassign',
      'escalate',
      'delegate',
      'restore',
      'archive',
      'publish',
      'unpublish',
      'execute',
      'schedule',
      'configure',
      'backup',
      'restore_backup',
      'system_action',
      'api_call',
      'bulk_operation',
      'data_migration',
      'security_event',
      'compliance_check',
      'other'
    ]
  },
  actionCategory: {
    type: String,
    required: true,
    enum: [
      'authentication',
      'authorization',
      'data_access',
      'data_modification',
      'file_operation',
      'workflow_operation',
      'system_operation',
      'security_operation',
      'compliance_operation',
      'administrative_operation',
      'api_operation',
      'bulk_operation',
      'reporting_operation',
      'configuration_change',
      'user_management',
      'client_management',
      'document_management',
      'tax_operation',
      'financial_operation',
      'notification_operation',
      'integration_operation'
    ]
  },
  actionDescription: {
    type: String,
    required: true,
    trim: true
  },
  // Target Resource Information
  resource: {
    resourceType: {
      type: String,
      required: true,
      enum: [
        'User',
        'Client',
        'TaxFiling',
        'WorkflowInstance',
        'WorkflowStepExecution',
        'Document',
        'Report',
        'Notification',
        'Company',
        'Llp',
        'Partnership',
        'EInvoice',
        'LhdnSubmission',
        'CreditTransaction',
        'FinancialStatement',
        'SsmDocument',
        'Asset',
        'Income',
        'Deduction',
        'Dependent',
        'TaxForm',
        'FormField',
        'TaxRules',
        'FormC',
        'TaxCalculation',
        'System',
        'Configuration',
        'Database',
        'File',
        'API',
        'Other'
      ]
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId
    },
    resourceName: {
      type: String,
      trim: true
    },
    resourceIdentifier: {
      type: String,
      trim: true
    },
    parentResource: {
      resourceType: { type: String },
      resourceId: { type: mongoose.Schema.Types.ObjectId },
      resourceName: { type: String }
    }
  },
  // Change Information
  changes: {
    changeType: {
      type: String,
      enum: ['field_update', 'status_change', 'relationship_change', 'bulk_update', 'full_replacement', 'partial_update'],
      default: 'field_update'
    },
    fieldsChanged: [{
      fieldName: { type: String, required: true },
      fieldPath: { type: String },
      oldValue: { type: mongoose.Schema.Types.Mixed },
      newValue: { type: mongoose.Schema.Types.Mixed },
      dataType: {
        type: String,
        enum: ['string', 'number', 'boolean', 'date', 'object', 'array', 'null']
      },
      isEncrypted: { type: Boolean, default: false },
      isSensitive: { type: Boolean, default: false }
    }],
    previousState: {
      type: mongoose.Schema.Types.Mixed
    },
    newState: {
      type: mongoose.Schema.Types.Mixed
    },
    changeReason: {
      type: String,
      trim: true
    },
    changeSource: {
      type: String,
      enum: ['user_action', 'system_action', 'api_call', 'scheduled_task', 'workflow_action', 'bulk_operation'],
      default: 'user_action'
    }
  },
  // Request Information
  request: {
    method: {
      type: String,
      enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
      uppercase: true
    },
    url: {
      type: String,
      trim: true
    },
    endpoint: {
      type: String,
      trim: true
    },
    apiVersion: {
      type: String
    },
    requestId: {
      type: String
    },
    correlationId: {
      type: String
    },
    userAgent: {
      type: String,
      trim: true
    },
    ipAddress: {
      type: String,
      required: true
    },
    geolocation: {
      country: { type: String },
      region: { type: String },
      city: { type: String },
      latitude: { type: Number },
      longitude: { type: Number }
    },
    headers: {
      type: mongoose.Schema.Types.Mixed
    },
    queryParameters: {
      type: mongoose.Schema.Types.Mixed
    },
    requestBody: {
      type: mongoose.Schema.Types.Mixed
    },
    requestSize: {
      type: Number // in bytes
    }
  },
  // Response Information
  response: {
    statusCode: {
      type: Number
    },
    statusMessage: {
      type: String
    },
    responseBody: {
      type: mongoose.Schema.Types.Mixed
    },
    responseSize: {
      type: Number // in bytes
    },
    responseTime: {
      type: Number // in milliseconds
    },
    headers: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  // Result and Status
  result: {
    type: String,
    required: true,
    enum: ['success', 'failure', 'partial_success', 'warning', 'error', 'unauthorized', 'forbidden', 'not_found'],
    default: 'success'
  },
  severity: {
    type: String,
    required: true,
    enum: ['info', 'low', 'medium', 'high', 'critical'],
    default: 'info'
  },
  // Error Information
  error: {
    errorCode: {
      type: String
    },
    errorMessage: {
      type: String
    },
    errorType: {
      type: String,
      enum: ['validation_error', 'business_error', 'system_error', 'network_error', 'database_error', 'authentication_error', 'authorization_error', 'not_found_error', 'conflict_error', 'rate_limit_error']
    },
    stackTrace: {
      type: String
    },
    errorDetails: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  // Security Information
  security: {
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low'
    },
    securityFlags: [{
      type: String,
      enum: [
        'suspicious_activity',
        'multiple_failed_attempts',
        'unusual_location',
        'unusual_time',
        'privilege_escalation',
        'data_exfiltration',
        'unauthorized_access',
        'brute_force_attempt',
        'sql_injection_attempt',
        'xss_attempt',
        'csrf_attempt',
        'malicious_payload',
        'rate_limit_exceeded'
      ]
    }],
    threatIndicators: [{
      indicator: { type: String },
      severity: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical']
      },
      description: { type: String }
    }],
    complianceFlags: [{
      regulation: {
        type: String,
        enum: ['GDPR', 'PDPA', 'SOX', 'HIPAA', 'PCI_DSS', 'ISO27001', 'NIST']
      },
      requirement: { type: String },
      status: {
        type: String,
        enum: ['compliant', 'non_compliant', 'warning']
      }
    }]
  },
  // Performance Information
  performance: {
    executionTime: {
      type: Number // in milliseconds
    },
    databaseQueries: {
      type: Number,
      default: 0
    },
    databaseTime: {
      type: Number // in milliseconds
    },
    externalApiCalls: {
      type: Number,
      default: 0
    },
    externalApiTime: {
      type: Number // in milliseconds
    },
    memoryUsage: {
      type: Number // in bytes
    },
    cpuUsage: {
      type: Number // percentage
    }
  },
  // Business Context
  businessContext: {
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkflowInstance'
    },
    workflowStep: {
      type: String
    },
    businessProcess: {
      type: String,
      enum: [
        'tax_filing',
        'document_processing',
        'client_onboarding',
        'compliance_check',
        'financial_reporting',
        'invoice_processing',
        'payment_processing',
        'user_management',
        'system_administration',
        'data_migration',
        'backup_restore',
        'security_audit',
        'performance_monitoring'
      ]
    },
    businessImpact: {
      type: String,
      enum: ['none', 'low', 'medium', 'high', 'critical']
    },
    affectedUsers: {
      type: Number,
      default: 0
    },
    affectedClients: {
      type: Number,
      default: 0
    },
    financialImpact: {
      amount: { type: Number },
      currency: { type: String, default: 'MYR' }
    }
  },
  // Data Classification
  dataClassification: {
    confidentialityLevel: {
      type: String,
      enum: ['public', 'internal', 'confidential', 'restricted', 'top_secret'],
      default: 'internal'
    },
    dataTypes: [{
      type: String,
      enum: [
        'personal_data',
        'financial_data',
        'tax_data',
        'business_data',
        'system_data',
        'configuration_data',
        'log_data',
        'metadata',
        'authentication_data',
        'payment_data',
        'document_data'
      ]
    }],
    containsPII: {
      type: Boolean,
      default: false
    },
    containsFinancialData: {
      type: Boolean,
      default: false
    },
    retentionPeriod: {
      type: Number, // in days
      default: 2555 // 7 years default for tax-related data
    },
    dataResidency: {
      type: String,
      default: 'Malaysia'
    }
  },
  // Metadata and Tags
  metadata: {
    source: {
      type: String,
      enum: ['web_app', 'mobile_app', 'api', 'system', 'batch_job', 'webhook', 'scheduler'],
      default: 'web_app'
    },
    environment: {
      type: String,
      enum: ['development', 'staging', 'production'],
      default: 'production'
    },
    version: {
      application: { type: String },
      api: { type: String },
      database: { type: String }
    },
    tags: [{ type: String }],
    customFields: {
      type: mongoose.Schema.Types.Mixed
    },
    batchId: {
      type: String
    },
    transactionId: {
      type: String
    }
  },
  // Retention and Archival
  retention: {
    archiveDate: {
      type: Date
    },
    deleteDate: {
      type: Date
    },
    isArchived: {
      type: Boolean,
      default: false
    },
    archiveLocation: {
      type: String
    },
    legalHold: {
      type: Boolean,
      default: false
    },
    legalHoldReason: {
      type: String
    }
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
auditLogSchema.index({ userId: 1 });
auditLogSchema.index({ clientId: 1 });
auditLogSchema.index({ sessionId: 1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ actionCategory: 1 });
auditLogSchema.index({ 'resource.resourceType': 1 });
auditLogSchema.index({ 'resource.resourceId': 1 });
auditLogSchema.index({ result: 1 });
auditLogSchema.index({ severity: 1 });
auditLogSchema.index({ 'request.ipAddress': 1 });
auditLogSchema.index({ 'security.riskLevel': 1 });
auditLogSchema.index({ 'security.securityFlags': 1 });
auditLogSchema.index({ 'businessContext.businessProcess': 1 });
auditLogSchema.index({ 'dataClassification.confidentialityLevel': 1 });
auditLogSchema.index({ 'dataClassification.containsPII': 1 });
auditLogSchema.index({ createdAt: 1 });
auditLogSchema.index({ isActive: 1 });

// Compound indexes for common queries
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ clientId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, result: 1, createdAt: -1 });
auditLogSchema.index({ 'resource.resourceType': 1, 'resource.resourceId': 1, createdAt: -1 });
auditLogSchema.index({ 'security.riskLevel': 1, createdAt: -1 });

// Virtual for audit log identifier
auditLogSchema.virtual('auditId').get(function() {
  return `AUDIT-${this.createdAt.getFullYear()}-${this._id.toString().slice(-8).toUpperCase()}`;
});

// Virtual for formatted execution time
auditLogSchema.virtual('formattedExecutionTime').get(function() {
  if (!this.performance?.executionTime) return 'N/A';
  
  const time = this.performance.executionTime;
  if (time < 1000) return `${time} ms`;
  if (time < 60000) return `${(time / 1000).toFixed(2)} s`;
  return `${(time / 60000).toFixed(2)} min`;
});

// Virtual for risk assessment
auditLogSchema.virtual('riskAssessment').get(function() {
  let riskScore = 0;
  
  // Base risk from severity
  switch (this.severity) {
    case 'critical': riskScore += 50; break;
    case 'high': riskScore += 40; break;
    case 'medium': riskScore += 20; break;
    case 'low': riskScore += 10; break;
    default: riskScore += 5;
  }
  
  // Additional risk from security flags
  if (this.security?.securityFlags?.length > 0) {
    riskScore += this.security.securityFlags.length * 10;
  }
  
  // Risk from failed actions
  if (this.result === 'failure' || this.result === 'error') {
    riskScore += 15;
  }
  
  // Risk from sensitive data
  if (this.dataClassification?.containsPII || this.dataClassification?.containsFinancialData) {
    riskScore += 10;
  }
  
  // Determine risk level
  if (riskScore >= 70) return 'critical';
  if (riskScore >= 50) return 'high';
  if (riskScore >= 30) return 'medium';
  return 'low';
});

// Virtual for audit summary
auditLogSchema.virtual('auditSummary').get(function() {
  return {
    auditId: this.auditId,
    action: this.action,
    actionCategory: this.actionCategory,
    resourceType: this.resource?.resourceType,
    resourceName: this.resource?.resourceName,
    result: this.result,
    severity: this.severity,
    riskLevel: this.riskAssessment,
    user: this.userId,
    client: this.clientId,
    timestamp: this.createdAt,
    ipAddress: this.request?.ipAddress,
    executionTime: this.formattedExecutionTime
  };
});

// Pre-populate related data
auditLogSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'userId',
    select: 'name email role'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'businessContext.workflowId',
    select: 'workflowName currentStep status'
  });
  next();
});

// Pre-save middleware
auditLogSchema.pre('save', function(next) {
  // Set retention dates based on data classification
  if (!this.retention?.deleteDate && this.dataClassification?.retentionPeriod) {
    const retentionDays = this.dataClassification.retentionPeriod;
    this.retention.deleteDate = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);
  }
  
  // Set archive date (typically 1 year for active access)
  if (!this.retention?.archiveDate) {
    this.retention.archiveDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  }
  
  // Automatically detect PII and financial data
  if (this.changes?.fieldsChanged) {
    const sensitiveFields = ['email', 'phone', 'ic', 'passport', 'address', 'salary', 'income', 'tax', 'bank', 'account'];
    const hasPII = this.changes.fieldsChanged.some(field => 
      sensitiveFields.some(sensitive => 
        field.fieldName.toLowerCase().includes(sensitive) ||
        field.fieldPath?.toLowerCase().includes(sensitive)
      )
    );
    
    if (hasPII) {
      this.dataClassification.containsPII = true;
      if (['salary', 'income', 'tax', 'bank', 'account'].some(financial => 
          this.changes.fieldsChanged.some(field => 
            field.fieldName.toLowerCase().includes(financial)
          )
        )) {
        this.dataClassification.containsFinancialData = true;
      }
    }
  }
  
  // Set confidentiality level based on data types
  if (this.dataClassification?.containsPII || this.dataClassification?.containsFinancialData) {
    if (this.dataClassification.confidentialityLevel === 'internal') {
      this.dataClassification.confidentialityLevel = 'confidential';
    }
  }
  
  next();
});

// Method to add security flag
auditLogSchema.methods.addSecurityFlag = function(flag, description) {
  if (!this.security.securityFlags.includes(flag)) {
    this.security.securityFlags.push(flag);
  }
  
  if (description) {
    this.security.threatIndicators.push({
      indicator: flag,
      severity: 'medium',
      description
    });
  }
  
  // Update risk level
  const criticalFlags = ['data_exfiltration', 'unauthorized_access', 'privilege_escalation'];
  const highFlags = ['suspicious_activity', 'brute_force_attempt', 'malicious_payload'];
  
  if (criticalFlags.includes(flag)) {
    this.security.riskLevel = 'critical';
    this.severity = 'critical';
  } else if (highFlags.includes(flag)) {
    this.security.riskLevel = 'high';
    if (this.severity === 'info' || this.severity === 'low') {
      this.severity = 'high';
    }
  }
  
  return this.save();
};

// Method to add compliance flag
auditLogSchema.methods.addComplianceFlag = function(regulation, requirement, status) {
  this.security.complianceFlags.push({
    regulation,
    requirement,
    status
  });
  
  if (status === 'non_compliant') {
    this.severity = 'high';
  }
  
  return this.save();
};

// Method to archive audit log
auditLogSchema.methods.archive = function(location) {
  this.retention.isArchived = true;
  this.retention.archiveDate = new Date();
  if (location) {
    this.retention.archiveLocation = location;
  }
  
  return this.save();
};

// Method to place legal hold
auditLogSchema.methods.placeLegalHold = function(reason) {
  this.retention.legalHold = true;
  this.retention.legalHoldReason = reason;
  this.retention.deleteDate = null; // Remove delete date while on legal hold
  
  return this.save();
};

// Method to release legal hold
auditLogSchema.methods.releaseLegalHold = function() {
  this.retention.legalHold = false;
  this.retention.legalHoldReason = null;
  
  // Recalculate delete date
  if (this.dataClassification?.retentionPeriod) {
    const retentionDays = this.dataClassification.retentionPeriod;
    this.retention.deleteDate = new Date(this.createdAt.getTime() + retentionDays * 24 * 60 * 60 * 1000);
  }
  
  return this.save();
};

// Static method to get audit logs by user
auditLogSchema.statics.getByUser = function(userId, options = {}) {
  const { action, actionCategory, startDate, endDate, limit = 100, skip = 0 } = options;
  const query = { userId, isActive: true };
  
  if (action) query.action = action;
  if (actionCategory) query.actionCategory = actionCategory;
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get audit logs by resource
auditLogSchema.statics.getByResource = function(resourceType, resourceId, options = {}) {
  const { action, limit = 50, skip = 0 } = options;
  const query = {
    'resource.resourceType': resourceType,
    'resource.resourceId': resourceId,
    isActive: true
  };
  
  if (action) query.action = action;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get security events
auditLogSchema.statics.getSecurityEvents = function(options = {}) {
  const { riskLevel, securityFlag, limit = 100, skip = 0 } = options;
  const query = {
    $or: [
      { 'security.riskLevel': { $in: ['high', 'critical'] } },
      { 'security.securityFlags': { $exists: true, $ne: [] } },
      { severity: { $in: ['high', 'critical'] } },
      { result: { $in: ['failure', 'error', 'unauthorized', 'forbidden'] } }
    ],
    isActive: true
  };
  
  if (riskLevel) query['security.riskLevel'] = riskLevel;
  if (securityFlag) query['security.securityFlags'] = securityFlag;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get compliance audit trail
auditLogSchema.statics.getComplianceAuditTrail = function(regulation, options = {}) {
  const { startDate, endDate, status, limit = 200, skip = 0 } = options;
  const query = {
    $or: [
      { 'security.complianceFlags.regulation': regulation },
      { 'dataClassification.containsPII': true },
      { 'dataClassification.containsFinancialData': true }
    ],
    isActive: true
  };
  
  if (status) query['security.complianceFlags.status'] = status;
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get performance statistics
auditLogSchema.statics.getPerformanceStats = function(period = 'day') {
  const now = new Date();
  let startDate;
  
  switch (period) {
    case 'hour':
      startDate = new Date(now.getTime() - 60 * 60 * 1000);
      break;
    case 'day':
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    default:
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  }
  
  return this.aggregate([
    {
      $match: {
        createdAt: { $gte: startDate },
        'performance.executionTime': { $exists: true },
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          action: '$action',
          result: '$result'
        },
        count: { $sum: 1 },
        avgExecutionTime: { $avg: '$performance.executionTime' },
        maxExecutionTime: { $max: '$performance.executionTime' },
        minExecutionTime: { $min: '$performance.executionTime' },
        totalDatabaseQueries: { $sum: '$performance.databaseQueries' },
        avgDatabaseTime: { $avg: '$performance.databaseTime' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Static method to get audit statistics
auditLogSchema.statics.getAuditStats = function(period = 'day') {
  const now = new Date();
  let startDate;
  
  switch (period) {
    case 'day':
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    default:
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  }
  
  return this.aggregate([
    {
      $match: {
        createdAt: { $gte: startDate },
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          actionCategory: '$actionCategory',
          result: '$result',
          severity: '$severity'
        },
        count: { $sum: 1 },
        uniqueUsers: { $addToSet: '$userId' },
        uniqueClients: { $addToSet: '$clientId' },
        uniqueIPs: { $addToSet: '$request.ipAddress' }
      }
    },
    {
      $addFields: {
        uniqueUserCount: { $size: '$uniqueUsers' },
        uniqueClientCount: { $size: '$uniqueClients' },
        uniqueIPCount: { $size: '$uniqueIPs' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Static method to get logs for deletion (past retention period)
auditLogSchema.statics.getLogsForDeletion = function() {
  return this.find({
    'retention.deleteDate': { $lt: new Date() },
    'retention.legalHold': { $ne: true },
    isActive: true
  });
};

// Static method to get logs for archival
auditLogSchema.statics.getLogsForArchival = function() {
  return this.find({
    'retention.archiveDate': { $lt: new Date() },
    'retention.isArchived': false,
    isActive: true
  });
};

module.exports = mongoose.model('AuditLog', auditLogSchema);