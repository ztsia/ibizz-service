const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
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
      'system',
      'workflow',
      'compliance',
      'payment',
      'document',
      'tax_filing',
      'reminder',
      'alert',
      'announcement',
      'security',
      'maintenance',
      'feature_update',
      'promotional'
    ],
    required: true
  },
  category: {
    type: String,
    enum: [
      'info',
      'warning',
      'error',
      'success',
      'urgent',
      'reminder',
      'update'
    ],
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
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
  // Rich Content
  content: {
    html: { type: String },
    markdown: { type: String },
    attachments: [{
      fileName: { type: String },
      filePath: { type: String },
      fileSize: { type: Number },
      mimeType: { type: String }
    }],
    links: [{
      text: { type: String },
      url: { type: String },
      action: { type: String }
    }],
    buttons: [{
      text: { type: String },
      action: { type: String },
      url: { type: String },
      style: {
        type: String,
        enum: ['primary', 'secondary', 'success', 'warning', 'danger'],
        default: 'primary'
      }
    }]
  },
  // Related Entity Information
  relatedEntity: {
    entityType: {
      type: String,
      enum: [
        'TaxFiling',
        'WorkflowInstance',
        'Document',
        'Payment',
        'Report',
        'User',
        'Client',
        'Company',
        'Llp',
        'Partnership',
        'EInvoice',
        'LhdnSubmission',
        'Other'
      ]
    },
    entityId: { type: mongoose.Schema.Types.ObjectId },
    entityName: { type: String },
    entityDescription: { type: String }
  },
  // Delivery Channels
  channels: {
    inApp: {
      enabled: { type: Boolean, default: true },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      read: { type: Boolean, default: false },
      readAt: { type: Date }
    },
    email: {
      enabled: { type: Boolean, default: false },
      emailAddress: { type: String },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      opened: { type: Boolean, default: false },
      openedAt: { type: Date },
      clicked: { type: Boolean, default: false },
      clickedAt: { type: Date },
      bounced: { type: Boolean, default: false },
      bouncedAt: { type: Date },
      emailId: { type: String },
      emailProvider: { type: String }
    },
    sms: {
      enabled: { type: Boolean, default: false },
      phoneNumber: { type: String },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      failed: { type: Boolean, default: false },
      failedAt: { type: Date },
      smsId: { type: String },
      smsProvider: { type: String }
    },
    push: {
      enabled: { type: Boolean, default: false },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      clicked: { type: Boolean, default: false },
      clickedAt: { type: Date },
      pushId: { type: String },
      deviceTokens: [{ type: String }]
    },
    webhook: {
      enabled: { type: Boolean, default: false },
      url: { type: String },
      delivered: { type: Boolean, default: false },
      deliveredAt: { type: Date },
      responseCode: { type: Number },
      responseBody: { type: String }
    }
  },
  // Scheduling
  scheduling: {
    scheduledFor: { type: Date },
    isScheduled: { type: Boolean, default: false },
    timezone: { type: String, default: 'Asia/Kuala_Lumpur' },
    recurring: {
      enabled: { type: Boolean, default: false },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly', 'yearly']
      },
      interval: { type: Number, default: 1 },
      endDate: { type: Date },
      nextOccurrence: { type: Date }
    }
  },
  // Targeting and Conditions
  targeting: {
    userRoles: [{ type: String }],
    userTags: [{ type: String }],
    clientTypes: [{ type: String }],
    conditions: {
      minCreditBalance: { type: Number },
      maxCreditBalance: { type: Number },
      hasActiveSubscription: { type: Boolean },
      lastLoginBefore: { type: Date },
      lastLoginAfter: { type: Date },
      customConditions: { type: mongoose.Schema.Types.Mixed }
    }
  },
  // Status and Tracking
  status: {
    type: String,
    enum: ['draft', 'scheduled', 'sent', 'delivered', 'failed', 'cancelled'],
    default: 'draft'
  },
  deliveryStatus: {
    type: String,
    enum: ['pending', 'processing', 'delivered', 'partially_delivered', 'failed'],
    default: 'pending'
  },
  // Actions and Responses
  actions: [{
    actionType: {
      type: String,
      enum: ['dismiss', 'acknowledge', 'approve', 'reject', 'view', 'download', 'custom']
    },
    actionLabel: { type: String },
    actionUrl: { type: String },
    actionData: { type: mongoose.Schema.Types.Mixed },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  // User Interactions
  interactions: {
    views: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    dismissals: { type: Number, default: 0 },
    lastInteraction: { type: Date },
    interactionHistory: [{
      action: {
        type: String,
        enum: ['view', 'click', 'share', 'dismiss', 'action']
      },
      timestamp: { type: Date, default: Date.now },
      metadata: { type: mongoose.Schema.Types.Mixed }
    }]
  },
  // Expiry and Lifecycle
  lifecycle: {
    expiresAt: { type: Date },
    autoDelete: { type: Boolean, default: false },
    autoDeleteAfterDays: { type: Number, default: 30 },
    isDismissible: { type: Boolean, default: true },
    isPersistent: { type: Boolean, default: false },
    maxViews: { type: Number },
    maxAge: { type: Number } // in milliseconds
  },
  // Template and Personalization
  template: {
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NotificationTemplate'
    },
    templateName: { type: String },
    variables: { type: mongoose.Schema.Types.Mixed },
    personalization: {
      userName: { type: String },
      userPreferences: { type: mongoose.Schema.Types.Mixed },
      customData: { type: mongoose.Schema.Types.Mixed }
    }
  },
  // Metadata and Tracking
  metadata: {
    source: {
      type: String,
      enum: ['system', 'user', 'api', 'workflow', 'scheduler'],
      default: 'system'
    },
    sourceId: { type: String },
    campaignId: { type: String },
    batchId: { type: String },
    tags: [{ type: String }],
    customData: { type: mongoose.Schema.Types.Mixed },
    analytics: {
      trackingId: { type: String },
      utmSource: { type: String },
      utmMedium: { type: String },
      utmCampaign: { type: String },
      utmContent: { type: String }
    }
  },
  // Error Handling
  errors: [{
    channel: {
      type: String,
      enum: ['inApp', 'email', 'sms', 'push', 'webhook']
    },
    errorCode: { type: String },
    errorMessage: { type: String },
    errorDetails: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 }
  }],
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
notificationSchema.index({ userId: 1 });
notificationSchema.index({ clientId: 1 });
notificationSchema.index({ notificationType: 1 });
notificationSchema.index({ category: 1 });
notificationSchema.index({ priority: 1 });
notificationSchema.index({ status: 1 });
notificationSchema.index({ deliveryStatus: 1 });
notificationSchema.index({ 'channels.inApp.read': 1 });
notificationSchema.index({ 'scheduling.scheduledFor': 1 });
notificationSchema.index({ 'scheduling.isScheduled': 1 });
notificationSchema.index({ 'lifecycle.expiresAt': 1 });
notificationSchema.index({ 'relatedEntity.entityType': 1, 'relatedEntity.entityId': 1 });
notificationSchema.index({ createdAt: 1 });
notificationSchema.index({ isActive: 1 });

// Virtual for notification identifier
notificationSchema.virtual('notificationId').get(function() {
  return `${this.notificationType.toUpperCase()}-${this._id.toString().slice(-8)}`;
});

// Virtual for delivery summary
notificationSchema.virtual('deliverySummary').get(function() {
  const channels = this.channels;
  const summary = {
    total: 0,
    delivered: 0,
    failed: 0,
    pending: 0
  };
  
  Object.keys(channels).forEach(channel => {
    if (channels[channel].enabled) {
      summary.total++;
      if (channels[channel].delivered) {
        summary.delivered++;
      } else if (channels[channel].failed || channels[channel].bounced) {
        summary.failed++;
      } else {
        summary.pending++;
      }
    }
  });
  
  return summary;
});

// Virtual for read status
notificationSchema.virtual('isRead').get(function() {
  return this.channels?.inApp?.read || false;
});

// Virtual for notification summary
notificationSchema.virtual('notificationSummary').get(function() {
  return {
    id: this.notificationId,
    type: this.notificationType,
    category: this.category,
    priority: this.priority,
    title: this.title,
    shortMessage: this.shortMessage || this.message.substring(0, 100),
    isRead: this.isRead,
    status: this.status,
    createdAt: this.createdAt,
    expiresAt: this.lifecycle?.expiresAt
  };
});

// Virtual for interaction summary
notificationSchema.virtual('interactionSummary').get(function() {
  return {
    views: this.interactions.views,
    clicks: this.interactions.clicks,
    shares: this.interactions.shares,
    dismissals: this.interactions.dismissals,
    lastInteraction: this.interactions.lastInteraction,
    engagementRate: this.interactions.views > 0 ? 
      ((this.interactions.clicks + this.interactions.shares) / this.interactions.views * 100).toFixed(2) + '%' : '0%'
  };
});

// Pre-populate related data
notificationSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'userId',
    select: 'name email role preferences'
  }).populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  });
  next();
});

// Pre-save middleware
notificationSchema.pre('save', function(next) {
  // Set expiry date if not set
  if (!this.lifecycle?.expiresAt && this.lifecycle?.autoDeleteAfterDays) {
    this.lifecycle.expiresAt = new Date(Date.now() + this.lifecycle.autoDeleteAfterDays * 24 * 60 * 60 * 1000);
  }
  
  // Set short message if not provided
  if (!this.shortMessage && this.message) {
    this.shortMessage = this.message.length > 100 ? 
      this.message.substring(0, 97) + '...' : this.message;
  }
  
  // Update delivery status based on channel statuses
  const delivery = this.deliverySummary;
  if (delivery.total === 0) {
    this.deliveryStatus = 'pending';
  } else if (delivery.delivered === delivery.total) {
    this.deliveryStatus = 'delivered';
  } else if (delivery.failed === delivery.total) {
    this.deliveryStatus = 'failed';
  } else if (delivery.delivered > 0) {
    this.deliveryStatus = 'partially_delivered';
  } else {
    this.deliveryStatus = 'processing';
  }
  
  next();
});

// Method to mark as read
notificationSchema.methods.markAsRead = function(readAt = new Date()) {
  this.channels.inApp.read = true;
  this.channels.inApp.readAt = readAt;
  this.addInteraction('view');
  
  return this.save();
};

// Method to mark as delivered for a channel
notificationSchema.methods.markAsDelivered = function(channel, deliveryData = {}) {
  if (this.channels[channel]) {
    this.channels[channel].delivered = true;
    this.channels[channel].deliveredAt = new Date();
    
    // Channel-specific data
    Object.assign(this.channels[channel], deliveryData);
  }
  
  return this.save();
};

// Method to mark as failed for a channel
notificationSchema.methods.markAsFailed = function(channel, errorData) {
  if (this.channels[channel]) {
    this.channels[channel].failed = true;
    this.channels[channel].failedAt = new Date();
  }
  
  this.errors.push({
    channel,
    ...errorData,
    timestamp: new Date()
  });
  
  return this.save();
};

// Method to add interaction
notificationSchema.methods.addInteraction = function(action, metadata = {}) {
  this.interactions[action + 's'] = (this.interactions[action + 's'] || 0) + 1;
  this.interactions.lastInteraction = new Date();
  
  this.interactions.interactionHistory.push({
    action,
    timestamp: new Date(),
    metadata
  });
  
  return this.save();
};

// Method to dismiss notification
notificationSchema.methods.dismiss = function(userId) {
  this.addInteraction('dismiss', { dismissedBy: userId });
  
  if (!this.lifecycle?.isPersistent) {
    this.isActive = false;
  }
  
  return this.save();
};

// Method to execute action
notificationSchema.methods.executeAction = function(actionIndex, userId, metadata = {}) {
  if (this.actions[actionIndex]) {
    this.actions[actionIndex].isCompleted = true;
    this.actions[actionIndex].completedAt = new Date();
    this.actions[actionIndex].completedBy = userId;
    
    this.addInteraction('action', {
      actionIndex,
      actionType: this.actions[actionIndex].actionType,
      ...metadata
    });
  }
  
  return this.save();
};

// Method to schedule notification
notificationSchema.methods.schedule = function(scheduledFor, timezone = 'Asia/Kuala_Lumpur') {
  this.scheduling.scheduledFor = scheduledFor;
  this.scheduling.isScheduled = true;
  this.scheduling.timezone = timezone;
  this.status = 'scheduled';
  
  return this.save();
};

// Method to send notification
notificationSchema.methods.send = function() {
  this.status = 'sent';
  this.deliveryStatus = 'processing';
  
  // Mark in-app as delivered immediately
  if (this.channels.inApp.enabled) {
    this.markAsDelivered('inApp');
  }
  
  return this.save();
};

// Method to retry failed delivery
notificationSchema.methods.retryDelivery = function(channel) {
  const error = this.errors.find(e => e.channel === channel && e.retryCount < e.maxRetries);
  
  if (error) {
    error.retryCount++;
    
    // Reset channel status
    if (this.channels[channel]) {
      this.channels[channel].failed = false;
      this.channels[channel].failedAt = undefined;
    }
  }
  
  return this.save();
};

// Method to validate notification
notificationSchema.methods.validateNotification = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.userId) errors.push('User ID is required');
  if (!this.notificationType) errors.push('Notification type is required');
  if (!this.category) errors.push('Category is required');
  if (!this.title) errors.push('Title is required');
  if (!this.message) errors.push('Message is required');
  
  // Channel validation
  const enabledChannels = Object.keys(this.channels).filter(channel => 
    this.channels[channel].enabled
  );
  
  if (enabledChannels.length === 0) {
    errors.push('At least one delivery channel must be enabled');
  }
  
  // Email validation
  if (this.channels.email?.enabled && !this.channels.email?.emailAddress) {
    errors.push('Email address is required when email channel is enabled');
  }
  
  // SMS validation
  if (this.channels.sms?.enabled && !this.channels.sms?.phoneNumber) {
    errors.push('Phone number is required when SMS channel is enabled');
  }
  
  // Scheduling validation
  if (this.scheduling?.isScheduled && !this.scheduling?.scheduledFor) {
    errors.push('Scheduled date is required for scheduled notifications');
  }
  
  if (this.scheduling?.scheduledFor && this.scheduling.scheduledFor < new Date()) {
    warnings.push('Scheduled date is in the past');
  }
  
  // Expiry validation
  if (this.lifecycle?.expiresAt && this.lifecycle.expiresAt < new Date()) {
    warnings.push('Notification has expired');
  }
  
  // Content validation
  if (this.message.length > 1000) {
    warnings.push('Message is very long and may be truncated in some channels');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get notifications by user
notificationSchema.statics.getByUser = function(userId, options = {}) {
  const { 
    notificationType, 
    category, 
    priority, 
    isRead, 
    limit = 50, 
    skip = 0,
    includeExpired = false
  } = options;
  
  const query = { userId, isActive: true };
  
  if (notificationType) query.notificationType = notificationType;
  if (category) query.category = category;
  if (priority) query.priority = priority;
  if (isRead !== undefined) query['channels.inApp.read'] = isRead;
  
  if (!includeExpired) {
    query.$or = [
      { 'lifecycle.expiresAt': { $exists: false } },
      { 'lifecycle.expiresAt': { $gte: new Date() } }
    ];
  }
  
  return this.find(query)
    .sort({ priority: -1, createdAt: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get unread count
notificationSchema.statics.getUnreadCount = function(userId) {
  return this.countDocuments({
    userId,
    'channels.inApp.read': false,
    isActive: true,
    $or: [
      { 'lifecycle.expiresAt': { $exists: false } },
      { 'lifecycle.expiresAt': { $gte: new Date() } }
    ]
  });
};

// Static method to get scheduled notifications
notificationSchema.statics.getScheduledNotifications = function(dueDate = new Date()) {
  return this.find({
    'scheduling.isScheduled': true,
    'scheduling.scheduledFor': { $lte: dueDate },
    status: 'scheduled',
    isActive: true
  }).sort({ 'scheduling.scheduledFor': 1 });
};

// Static method to get expired notifications
notificationSchema.statics.getExpiredNotifications = function() {
  return this.find({
    'lifecycle.expiresAt': { $lt: new Date() },
    'lifecycle.autoDelete': true,
    isActive: true
  });
};

// Static method to get notification statistics
notificationSchema.statics.getNotificationStats = function(userId, period = 'month') {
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
          type: '$notificationType',
          category: '$category'
        },
        count: { $sum: 1 },
        readCount: {
          $sum: { $cond: [{ $eq: ['$channels.inApp.read', true] }, 1, 0] }
        },
        totalViews: { $sum: '$interactions.views' },
        totalClicks: { $sum: '$interactions.clicks' }
      }
    },
    {
      $addFields: {
        readRate: {
          $cond: {
            if: { $gt: ['$count', 0] },
            then: { $multiply: [{ $divide: ['$readCount', '$count'] }, 100] },
            else: 0
          }
        },
        clickRate: {
          $cond: {
            if: { $gt: ['$totalViews', 0] },
            then: { $multiply: [{ $divide: ['$totalClicks', '$totalViews'] }, 100] },
            else: 0
          }
        }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

module.exports = mongoose.model('Notification', notificationSchema);