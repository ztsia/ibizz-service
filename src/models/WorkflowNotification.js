const mongoose = require('mongoose');

const workflowNotificationSchema = new mongoose.Schema({
  workflowInstanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowInstance',
    required: true
  },
  workflowStepExecutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowStepExecution'
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client'
  },
  notificationType: {
    type: String,
    enum: [
      'workflow_started',
      'workflow_completed',
      'workflow_failed',
      'workflow_cancelled',
      'workflow_paused',
      'workflow_resumed',
      'step_started',
      'step_completed',
      'step_failed',
      'step_skipped',
      'step_requires_approval',
      'step_approved',
      'step_rejected',
      'step_timeout',
      'step_retry',
      'assignment_created',
      'assignment_updated',
      'assignment_completed',
      'deadline_approaching',
      'deadline_missed',
      'escalation_triggered',
      'manual_intervention_required',
      'data_validation_failed',
      'external_service_error',
      'workflow_milestone_reached'
    ],
    required: true
  },
  eventType: {
    type: String,
    enum: [
      'workflow_event',
      'step_event',
      'approval_event',
      'assignment_event',
      'deadline_event',
      'error_event',
      'system_event'
    ],
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  urgency: {
    type: String,
    enum: ['normal', 'urgent', 'immediate'],
    default: 'normal'
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  shortMessage: {
    type: String,
    trim: true
  },
  // Workflow Context
  workflowContext: {
    workflowName: { type: String },
    workflowVersion: { type: String },
    currentStep: { type: String },
    stepName: { type: String },
    stepType: { type: String },
    stepStatus: { type: String },
    progressPercentage: { type: Number, min: 0, max: 100 },
    estimatedCompletion: { type: Date },
    actualCompletion: { type: Date },
    totalSteps: { type: Number },
    completedSteps: { type: Number },
    failedSteps: { type: Number },
    skippedSteps: { type: Number }
  },
  // Assignment Information
  assignment: {
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    assignmentDate: { type: Date },
    dueDate: { type: Date },
    completedDate: { type: Date },
    assignmentType: {
      type: String,
      enum: ['approval', 'review', 'data_entry', 'verification', 'decision', 'custom']
    },
    assignmentStatus: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'overdue', 'cancelled']
    },
    instructions: { type: String },
    requiredActions: [{ type: String }]
  },
  // Approval Information
  approval: {
    approvalType: {
      type: String,
      enum: ['sequential', 'parallel', 'any_one', 'majority', 'unanimous']
    },
    requiredApprovers: [{
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      role: { type: String },
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'delegated'],
        default: 'pending'
      },
      responseDate: { type: Date },
      comments: { type: String }
    }],
    approvalDeadline: { type: Date },
    escalationRules: [{
      escalationLevel: { type: Number },
      escalationDelay: { type: Number }, // in minutes
      escalateTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      escalationAction: {
        type: String,
        enum: ['notify', 'reassign', 'auto_approve', 'auto_reject']
      }
    }],
    currentApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'escalated', 'expired']
    }
  },
  // Error and Issue Information
  errorInfo: {
    errorCode: { type: String },
    errorMessage: { type: String },
    errorDetails: { type: mongoose.Schema.Types.Mixed },
    errorCategory: {
      type: String,
      enum: ['validation', 'system', 'business_rule', 'external_service', 'timeout', 'permission']
    },
    isRetryable: { type: Boolean, default: false },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    nextRetryAt: { type: Date },
    resolutionRequired: { type: Boolean, default: false },
    resolutionInstructions: { type: String }
  },
  // Deadline Information
  deadlineInfo: {
    originalDeadline: { type: Date },
    currentDeadline: { type: Date },
    timeRemaining: { type: Number }, // in minutes
    isOverdue: { type: Boolean, default: false },
    overdueBy: { type: Number }, // in minutes
    warningThresholds: [{
      threshold: { type: Number }, // in minutes before deadline
      notificationSent: { type: Boolean, default: false },
      sentAt: { type: Date }
    }],
    extensionRequests: [{
      requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      requestedExtension: { type: Number }, // in minutes
      reason: { type: String },
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
      },
      requestDate: { type: Date, default: Date.now }
    }]
  },
  // Data and Context
  contextData: {
    inputData: { type: mongoose.Schema.Types.Mixed },
    outputData: { type: mongoose.Schema.Types.Mixed },
    variables: { type: mongoose.Schema.Types.Mixed },
    metadata: { type: mongoose.Schema.Types.Mixed },
    attachments: [{
      fileName: { type: String },
      filePath: { type: String },
      fileSize: { type: Number },
      mimeType: { type: String },
      uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      uploadedAt: { type: Date, default: Date.now }
    }]
  },
  // Actions and Responses
  availableActions: [{
    actionId: { type: String, required: true },
    actionLabel: { type: String, required: true },
    actionType: {
      type: String,
      enum: ['approve', 'reject', 'delegate', 'request_info', 'escalate', 'retry', 'cancel', 'custom'],
      required: true
    },
    actionUrl: { type: String },
    actionData: { type: mongoose.Schema.Types.Mixed },
    isDestructive: { type: Boolean, default: false },
    requiresConfirmation: { type: Boolean, default: false },
    requiresComment: { type: Boolean, default: false },
    permissions: [{ type: String }]
  }],
  userResponse: {
    action: { type: String },
    responseDate: { type: Date },
    comments: { type: String },
    attachments: [{
      fileName: { type: String },
      filePath: { type: String },
      fileSize: { type: Number }
    }],
    delegatedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    delegationReason: { type: String }
  },
  // Delivery and Status
  deliveryStatus: {
    type: String,
    enum: ['pending', 'sent', 'delivered', 'read', 'responded', 'expired'],
    default: 'pending'
  },
  deliveryChannels: {
    inApp: {
      enabled: { type: Boolean, default: true },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      read: { type: Boolean, default: false },
      readAt: { type: Date }
    },
    email: {
      enabled: { type: Boolean, default: true },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      opened: { type: Boolean, default: false },
      openedAt: { type: Date }
    },
    sms: {
      enabled: { type: Boolean, default: false },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date }
    },
    push: {
      enabled: { type: Boolean, default: true },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date }
    }
  },
  // Escalation and Follow-up
  escalation: {
    isEscalated: { type: Boolean, default: false },
    escalationLevel: { type: Number, default: 0 },
    escalatedAt: { type: Date },
    escalatedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    escalationReason: { type: String },
    maxEscalationLevel: { type: Number, default: 3 },
    nextEscalationAt: { type: Date },
    escalationHistory: [{
      level: { type: Number },
      escalatedAt: { type: Date },
      escalatedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      reason: { type: String }
    }]
  },
  // Reminder and Follow-up
  reminders: {
    enabled: { type: Boolean, default: true },
    frequency: {
      type: String,
      enum: ['once', 'daily', 'hourly', 'custom'],
      default: 'daily'
    },
    customInterval: { type: Number }, // in minutes
    maxReminders: { type: Number, default: 3 },
    remindersSent: { type: Number, default: 0 },
    lastReminderAt: { type: Date },
    nextReminderAt: { type: Date },
    reminderHistory: [{
      sentAt: { type: Date },
      channel: { type: String },
      delivered: { type: Boolean }
    }]
  },
  // Expiry and Lifecycle
  lifecycle: {
    expiresAt: { type: Date },
    autoExpire: { type: Boolean, default: true },
    autoExpireAfterHours: { type: Number, default: 72 },
    isExpired: { type: Boolean, default: false },
    expiredAt: { type: Date },
    retentionPeriod: { type: Number, default: 30 }, // in days
    autoDelete: { type: Boolean, default: false }
  },
  // Metadata and Tracking
  metadata: {
    source: {
      type: String,
      enum: ['workflow_engine', 'step_executor', 'approval_system', 'scheduler', 'manual'],
      default: 'workflow_engine'
    },
    correlationId: { type: String },
    sessionId: { type: String },
    batchId: { type: String },
    tags: [{ type: String }],
    customData: { type: mongoose.Schema.Types.Mixed },
    analytics: {
      responseTime: { type: Number }, // in milliseconds
      viewCount: { type: Number, default: 0 },
      clickCount: { type: Number, default: 0 },
      lastViewedAt: { type: Date },
      lastClickedAt: { type: Date }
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
workflowNotificationSchema.index({ workflowInstanceId: 1 });
workflowNotificationSchema.index({ workflowStepExecutionId: 1 });
workflowNotificationSchema.index({ userId: 1 });
workflowNotificationSchema.index({ clientId: 1 });
workflowNotificationSchema.index({ notificationType: 1 });
workflowNotificationSchema.index({ eventType: 1 });
workflowNotificationSchema.index({ priority: 1 });
workflowNotificationSchema.index({ urgency: 1 });
workflowNotificationSchema.index({ deliveryStatus: 1 });
workflowNotificationSchema.index({ 'assignment.assignedTo': 1 });
workflowNotificationSchema.index({ 'assignment.dueDate': 1 });
workflowNotificationSchema.index({ 'approval.approvalDeadline': 1 });
workflowNotificationSchema.index({ 'escalation.isEscalated': 1 });
workflowNotificationSchema.index({ 'escalation.nextEscalationAt': 1 });
workflowNotificationSchema.index({ 'reminders.nextReminderAt': 1 });
workflowNotificationSchema.index({ 'lifecycle.expiresAt': 1 });
workflowNotificationSchema.index({ createdAt: 1 });
workflowNotificationSchema.index({ isActive: 1 });

// Virtual for notification identifier
workflowNotificationSchema.virtual('notificationId').get(function() {
  return `WF-${this.notificationType.toUpperCase()}-${this._id.toString().slice(-8)}`;
});

// Virtual for time remaining
workflowNotificationSchema.virtual('timeRemaining').get(function() {
  const deadline = this.assignment?.dueDate || this.approval?.approvalDeadline;
  if (!deadline) return null;
  
  const now = new Date();
  const remaining = deadline - now;
  return Math.max(0, Math.floor(remaining / (1000 * 60))); // in minutes
});

// Virtual for is overdue
workflowNotificationSchema.virtual('isOverdue').get(function() {
  const deadline = this.assignment?.dueDate || this.approval?.approvalDeadline;
  if (!deadline) return false;
  
  return new Date() > deadline;
});

// Virtual for workflow progress
workflowNotificationSchema.virtual('workflowProgress').get(function() {
  const context = this.workflowContext;
  if (!context || !context.totalSteps) return 0;
  
  return Math.round((context.completedSteps / context.totalSteps) * 100);
});

// Virtual for notification summary
workflowNotificationSchema.virtual('notificationSummary').get(function() {
  return {
    id: this.notificationId,
    type: this.notificationType,
    eventType: this.eventType,
    priority: this.priority,
    urgency: this.urgency,
    title: this.title,
    shortMessage: this.shortMessage || this.message.substring(0, 100),
    workflowName: this.workflowContext?.workflowName,
    currentStep: this.workflowContext?.stepName,
    progress: this.workflowProgress,
    isOverdue: this.isOverdue,
    timeRemaining: this.timeRemaining,
    deliveryStatus: this.deliveryStatus,
    createdAt: this.createdAt
  };
});

// Pre-populate related data
workflowNotificationSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'workflowInstanceId',
    select: 'workflowName currentStep status'
  }).populate({
    path: 'workflowStepExecutionId',
    select: 'stepName stepType status'
  }).populate({
    path: 'userId',
    select: 'name email role'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail'
  }).populate({
    path: 'assignment.assignedTo assignment.assignedBy',
    select: 'name email role'
  }).populate({
    path: 'approval.requiredApprovers.userId',
    select: 'name email role'
  });
  next();
});

// Pre-save middleware
workflowNotificationSchema.pre('save', function(next) {
  // Set expiry date if not set
  if (!this.lifecycle?.expiresAt && this.lifecycle?.autoExpire) {
    const hours = this.lifecycle.autoExpireAfterHours || 72;
    this.lifecycle.expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
  }
  
  // Update deadline info
  if (this.assignment?.dueDate || this.approval?.approvalDeadline) {
    const deadline = this.assignment?.dueDate || this.approval?.approvalDeadline;
    const now = new Date();
    const timeRemaining = Math.max(0, Math.floor((deadline - now) / (1000 * 60)));
    
    if (!this.deadlineInfo) this.deadlineInfo = {};
    this.deadlineInfo.currentDeadline = deadline;
    this.deadlineInfo.timeRemaining = timeRemaining;
    this.deadlineInfo.isOverdue = now > deadline;
    
    if (this.deadlineInfo.isOverdue) {
      this.deadlineInfo.overdueBy = Math.floor((now - deadline) / (1000 * 60));
    }
  }
  
  // Set short message if not provided
  if (!this.shortMessage && this.message) {
    this.shortMessage = this.message.length > 100 ? 
      this.message.substring(0, 97) + '...' : this.message;
  }
  
  // Calculate next reminder time
  if (this.reminders?.enabled && !this.reminders.nextReminderAt) {
    this.calculateNextReminder();
  }
  
  next();
});

// Method to mark as read
workflowNotificationSchema.methods.markAsRead = function(readAt = new Date()) {
  this.deliveryChannels.inApp.read = true;
  this.deliveryChannels.inApp.readAt = readAt;
  this.deliveryStatus = 'read';
  
  this.metadata.analytics.viewCount++;
  this.metadata.analytics.lastViewedAt = readAt;
  
  return this.save();
};

// Method to respond to notification
workflowNotificationSchema.methods.respond = function(action, responseData = {}) {
  this.userResponse = {
    action,
    responseDate: new Date(),
    ...responseData
  };
  
  this.deliveryStatus = 'responded';
  this.metadata.analytics.clickCount++;
  this.metadata.analytics.lastClickedAt = new Date();
  
  return this.save();
};

// Method to escalate notification
workflowNotificationSchema.methods.escalate = function(escalateTo, reason) {
  this.escalation.isEscalated = true;
  this.escalation.escalationLevel++;
  this.escalation.escalatedAt = new Date();
  this.escalation.escalatedTo = escalateTo;
  this.escalation.escalationReason = reason;
  
  this.escalation.escalationHistory.push({
    level: this.escalation.escalationLevel,
    escalatedAt: new Date(),
    escalatedTo,
    reason
  });
  
  // Calculate next escalation time if not at max level
  if (this.escalation.escalationLevel < this.escalation.maxEscalationLevel) {
    const escalationDelay = this.approval?.escalationRules?.[this.escalation.escalationLevel]?.escalationDelay || 60;
    this.escalation.nextEscalationAt = new Date(Date.now() + escalationDelay * 60 * 1000);
  }
  
  return this.save();
};

// Method to send reminder
workflowNotificationSchema.methods.sendReminder = function(channel = 'email') {
  this.reminders.remindersSent++;
  this.reminders.lastReminderAt = new Date();
  
  this.reminders.reminderHistory.push({
    sentAt: new Date(),
    channel,
    delivered: true
  });
  
  // Calculate next reminder time
  this.calculateNextReminder();
  
  return this.save();
};

// Method to calculate next reminder
workflowNotificationSchema.methods.calculateNextReminder = function() {
  if (!this.reminders?.enabled || 
      this.reminders.remindersSent >= this.reminders.maxReminders) {
    this.reminders.nextReminderAt = null;
    return;
  }
  
  let interval;
  switch (this.reminders.frequency) {
    case 'hourly':
      interval = 60; // 1 hour
      break;
    case 'daily':
      interval = 24 * 60; // 24 hours
      break;
    case 'custom':
      interval = this.reminders.customInterval || 60;
      break;
    default:
      interval = 24 * 60; // default to daily
  }
  
  this.reminders.nextReminderAt = new Date(Date.now() + interval * 60 * 1000);
};

// Method to expire notification
workflowNotificationSchema.methods.expire = function() {
  this.lifecycle.isExpired = true;
  this.lifecycle.expiredAt = new Date();
  this.deliveryStatus = 'expired';
  
  return this.save();
};

// Method to extend deadline
workflowNotificationSchema.methods.extendDeadline = function(extensionMinutes, reason, requestedBy) {
  if (!this.deadlineInfo) this.deadlineInfo = {};
  
  this.deadlineInfo.extensionRequests.push({
    requestedBy,
    requestedExtension: extensionMinutes,
    reason,
    status: 'pending',
    requestDate: new Date()
  });
  
  return this.save();
};

// Method to approve deadline extension
workflowNotificationSchema.methods.approveExtension = function(requestIndex) {
  const request = this.deadlineInfo?.extensionRequests?.[requestIndex];
  if (!request) return this;
  
  request.status = 'approved';
  
  // Update deadline
  const currentDeadline = this.deadlineInfo.currentDeadline || this.assignment?.dueDate || this.approval?.approvalDeadline;
  if (currentDeadline) {
    const newDeadline = new Date(currentDeadline.getTime() + request.requestedExtension * 60 * 1000);
    this.deadlineInfo.currentDeadline = newDeadline;
    
    // Update assignment or approval deadline
    if (this.assignment?.dueDate) {
      this.assignment.dueDate = newDeadline;
    }
    if (this.approval?.approvalDeadline) {
      this.approval.approvalDeadline = newDeadline;
    }
  }
  
  return this.save();
};

// Method to validate notification
workflowNotificationSchema.methods.validateNotification = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.workflowInstanceId) errors.push('Workflow instance ID is required');
  if (!this.userId) errors.push('User ID is required');
  if (!this.notificationType) errors.push('Notification type is required');
  if (!this.eventType) errors.push('Event type is required');
  if (!this.title) errors.push('Title is required');
  if (!this.message) errors.push('Message is required');
  
  // Assignment validation
  if (this.assignment?.assignedTo && !this.assignment?.dueDate) {
    warnings.push('Assignment has no due date');
  }
  
  // Approval validation
  if (this.approval?.requiredApprovers?.length > 0 && !this.approval?.approvalDeadline) {
    warnings.push('Approval has no deadline');
  }
  
  // Escalation validation
  if (this.escalation?.isEscalated && !this.escalation?.escalatedTo) {
    errors.push('Escalated notification must have escalation target');
  }
  
  // Deadline validation
  if (this.deadlineInfo?.currentDeadline && this.deadlineInfo.currentDeadline < new Date()) {
    warnings.push('Deadline has passed');
  }
  
  // Reminder validation
  if (this.reminders?.enabled && this.reminders?.remindersSent >= this.reminders?.maxReminders) {
    warnings.push('Maximum reminders reached');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get notifications by workflow
workflowNotificationSchema.statics.getByWorkflow = function(workflowInstanceId, options = {}) {
  const { notificationType, eventType, deliveryStatus, limit = 50, skip = 0 } = options;
  const query = { workflowInstanceId, isActive: true };
  
  if (notificationType) query.notificationType = notificationType;
  if (eventType) query.eventType = eventType;
  if (deliveryStatus) query.deliveryStatus = deliveryStatus;
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get pending assignments
workflowNotificationSchema.statics.getPendingAssignments = function(userId) {
  return this.find({
    'assignment.assignedTo': userId,
    'assignment.assignmentStatus': 'pending',
    deliveryStatus: { $in: ['sent', 'delivered', 'read'] },
    isActive: true
  }).sort({ 'assignment.dueDate': 1 });
};

// Static method to get pending approvals
workflowNotificationSchema.statics.getPendingApprovals = function(userId) {
  return this.find({
    'approval.requiredApprovers.userId': userId,
    'approval.requiredApprovers.status': 'pending',
    'approval.currentApprovalStatus': 'pending',
    deliveryStatus: { $in: ['sent', 'delivered', 'read'] },
    isActive: true
  }).sort({ 'approval.approvalDeadline': 1 });
};

// Static method to get overdue notifications
workflowNotificationSchema.statics.getOverdueNotifications = function() {
  const now = new Date();
  
  return this.find({
    $or: [
      {
        'assignment.dueDate': { $lt: now },
        'assignment.assignmentStatus': { $in: ['pending', 'in_progress'] }
      },
      {
        'approval.approvalDeadline': { $lt: now },
        'approval.currentApprovalStatus': 'pending'
      }
    ],
    isActive: true
  }).sort({ createdAt: 1 });
};

// Static method to get notifications requiring escalation
workflowNotificationSchema.statics.getNotificationsForEscalation = function() {
  return this.find({
    'escalation.nextEscalationAt': { $lte: new Date() },
    'escalation.isEscalated': false,
    deliveryStatus: { $in: ['sent', 'delivered', 'read'] },
    isActive: true
  }).sort({ 'escalation.nextEscalationAt': 1 });
};

// Static method to get notifications requiring reminders
workflowNotificationSchema.statics.getNotificationsForReminder = function() {
  return this.find({
    'reminders.enabled': true,
    'reminders.nextReminderAt': { $lte: new Date() },
    deliveryStatus: { $in: ['sent', 'delivered', 'read'] },
    isActive: true
  }).sort({ 'reminders.nextReminderAt': 1 });
};

// Static method to get expired notifications
workflowNotificationSchema.statics.getExpiredNotifications = function() {
  return this.find({
    'lifecycle.expiresAt': { $lt: new Date() },
    'lifecycle.isExpired': false,
    isActive: true
  });
};

module.exports = mongoose.model('WorkflowNotification', workflowNotificationSchema);