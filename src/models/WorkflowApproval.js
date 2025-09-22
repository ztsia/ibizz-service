const mongoose = require('mongoose');

const workflowApprovalSchema = new mongoose.Schema({
  workflowInstanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowInstance',
    required: true
  },
  stepExecutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowStepExecution',
    required: true
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  approver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending'
  },
  approvalType: {
    type: String,
    required: true
  },
  approvalData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  comments: {
    type: String,
    trim: true
  },
  requestedAt: {
    type: Date,
    default: Date.now
  },
  respondedAt: {
    type: Date
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
workflowApprovalSchema.index({ workflowInstanceId: 1 });
workflowApprovalSchema.index({ stepExecutionId: 1 });
workflowApprovalSchema.index({ requestedBy: 1 });
workflowApprovalSchema.index({ approver: 1 });
workflowApprovalSchema.index({ status: 1 });
workflowApprovalSchema.index({ requestedAt: -1 });
workflowApprovalSchema.index({ approvalType: 1 });

// Virtual for response time
workflowApprovalSchema.virtual('responseTime').get(function() {
  if (!this.respondedAt) {
    return null;
  }
  
  const responseTimeMs = this.respondedAt - this.requestedAt;
  return Math.round(responseTimeMs / (1000 * 60)); // in minutes
});

// Virtual for response time display
workflowApprovalSchema.virtual('responseTimeDisplay').get(function() {
  const minutes = this.responseTime;
  
  if (!minutes) {
    return 'Pending';
  }
  
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (hours > 24) {
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return `${days}d ${remainingHours}h`;
  } else if (hours > 0) {
    return `${hours}h ${remainingMinutes}m`;
  }
  return `${minutes}m`;
});

// Virtual for status display
workflowApprovalSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    pending: 'Pending Approval',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled'
  };
  return statusMap[this.status] || this.status;
});

// Virtual for approval summary
workflowApprovalSchema.virtual('approvalSummary').get(function() {
  let summary = `${this.approvalType} - ${this.statusDisplay}`;
  
  if (this.approver && this.approver.firstName) {
    summary += ` by ${this.approver.firstName} ${this.approver.lastName}`;
  }
  
  if (this.responseTime) {
    summary += ` (Response time: ${this.responseTimeDisplay})`;
  }
  
  return summary;
});

// Pre-populate related data
workflowApprovalSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'workflowInstanceId',
    select: 'entityId entityType status'
  }).populate({
    path: 'stepExecutionId',
    select: 'stepName status'
  }).populate({
    path: 'requestedBy',
    select: 'firstName lastName email'
  }).populate({
    path: 'approver',
    select: 'firstName lastName email'
  });
  next();
});

// Method to approve
workflowApprovalSchema.methods.approve = async function(comments = '') {
  this.status = 'approved';
  this.respondedAt = new Date();
  this.comments = comments;
  
  // Update the related step execution
  const WorkflowStepExecution = require('./WorkflowStepExecution');
  const stepExecution = await WorkflowStepExecution.findById(this.stepExecutionId);
  
  if (stepExecution && stepExecution.status === 'waiting_approval') {
    await stepExecution.complete(this.approvalData, `Approved: ${comments}`);
  }
  
  return await this.save();
};

// Method to reject
workflowApprovalSchema.methods.reject = async function(comments = '') {
  this.status = 'rejected';
  this.respondedAt = new Date();
  this.comments = comments;
  
  // Update the related step execution
  const WorkflowStepExecution = require('./WorkflowStepExecution');
  const stepExecution = await WorkflowStepExecution.findById(this.stepExecutionId);
  
  if (stepExecution && stepExecution.status === 'waiting_approval') {
    await stepExecution.fail(`Rejected: ${comments}`, false);
  }
  
  return await this.save();
};

// Method to cancel
workflowApprovalSchema.methods.cancel = async function(reason = '') {
  this.status = 'cancelled';
  this.respondedAt = new Date();
  this.comments = reason;
  
  return await this.save();
};

// Method to check if approval is overdue
workflowApprovalSchema.methods.isOverdue = function(hoursThreshold = 24) {
  if (this.status !== 'pending') {
    return false;
  }
  
  const now = new Date();
  const hoursSinceRequest = (now - this.requestedAt) / (1000 * 60 * 60);
  
  return hoursSinceRequest > hoursThreshold;
};

// Method to send reminder
workflowApprovalSchema.methods.sendReminder = async function() {
  // This would integrate with notification system
  // For now, just update metadata
  if (!this.approvalData.reminders) {
    this.approvalData.reminders = [];
  }
  
  this.approvalData.reminders.push({
    sentAt: new Date(),
    type: 'reminder'
  });
  
  return await this.save();
};

// Method to escalate approval
workflowApprovalSchema.methods.escalate = async function(newApprover, reason = '') {
  // Create escalation record
  if (!this.approvalData.escalations) {
    this.approvalData.escalations = [];
  }
  
  this.approvalData.escalations.push({
    fromApprover: this.approver,
    toApprover: newApprover,
    escalatedAt: new Date(),
    reason: reason
  });
  
  // Update approver
  this.approver = newApprover;
  
  return await this.save();
};

// Static method to get pending approvals for user
workflowApprovalSchema.statics.getPendingForApprover = function(approverId, options = {}) {
  const { limit = 50, skip = 0, approvalType } = options;
  const query = {
    approver: approverId,
    status: 'pending'
  };
  
  if (approvalType) query.approvalType = approvalType;
  
  return this.find(query)
    .sort({ requestedAt: 1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get overdue approvals
workflowApprovalSchema.statics.getOverdueApprovals = function(hoursThreshold = 24, options = {}) {
  const { limit = 50, skip = 0 } = options;
  const cutoffDate = new Date(Date.now() - (hoursThreshold * 60 * 60 * 1000));
  
  return this.find({
    status: 'pending',
    requestedAt: { $lt: cutoffDate }
  })
  .sort({ requestedAt: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get approval statistics
workflowApprovalSchema.statics.getApprovalStats = function(approverId, startDate, endDate) {
  const matchQuery = { approver: approverId };
  
  if (startDate || endDate) {
    matchQuery.requestedAt = {};
    if (startDate) matchQuery.requestedAt.$gte = new Date(startDate);
    if (endDate) matchQuery.requestedAt.$lte = new Date(endDate);
  }
  
  return this.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        avgResponseTime: {
          $avg: {
            $cond: {
              if: { $ne: ['$respondedAt', null] },
              then: {
                $divide: [
                  { $subtract: ['$respondedAt', '$requestedAt'] },
                  1000 * 60 // Convert to minutes
                ]
              },
              else: null
            }
          }
        }
      }
    }
  ]);
};

// Static method to get approvals by workflow instance
workflowApprovalSchema.statics.getByWorkflowInstance = function(workflowInstanceId, options = {}) {
  const { status } = options;
  const query = { workflowInstanceId };
  
  if (status) query.status = status;
  
  return this.find(query).sort({ requestedAt: -1 });
};

module.exports = mongoose.model('WorkflowApproval', workflowApprovalSchema);