const mongoose = require('mongoose');

const workflowStepExecutionSchema = new mongoose.Schema({
  workflowInstanceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowInstance',
    required: true
  },
  stepDefinitionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowStepDefinition',
    required: true
  },
  stepId: {
    type: String,
    required: true
  },
  stepName: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'skipped', 'failed', 'waiting_approval'],
    default: 'pending'
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  executedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  inputData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  outputData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  validationResults: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  notes: {
    type: String,
    trim: true
  },
  attachments: {
    type: [{
      fileName: String,
      filePath: String,
      fileSize: Number,
      mimeType: String,
      uploadedAt: { type: Date, default: Date.now },
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
    }],
    default: []
  },
  startedAt: {
    type: Date
  },
  completedAt: {
    type: Date
  },
  durationMinutes: {
    type: Number,
    default: 0
  },
  retryCount: {
    type: Number,
    default: 0
  },
  errorMessage: {
    type: String
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
workflowStepExecutionSchema.index({ workflowInstanceId: 1 });
workflowStepExecutionSchema.index({ stepDefinitionId: 1 });
workflowStepExecutionSchema.index({ status: 1 });
workflowStepExecutionSchema.index({ assignedTo: 1 });
workflowStepExecutionSchema.index({ executedBy: 1 });
workflowStepExecutionSchema.index({ startedAt: -1 });
workflowStepExecutionSchema.index({ stepId: 1 });

// Virtual for duration display
workflowStepExecutionSchema.virtual('durationDisplay').get(function() {
  if (this.durationMinutes === 0) {
    return 'N/A';
  }
  
  const hours = Math.floor(this.durationMinutes / 60);
  const minutes = this.durationMinutes % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
});

// Virtual for status display
workflowStepExecutionSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    pending: 'Pending',
    in_progress: 'In Progress',
    completed: 'Completed',
    skipped: 'Skipped',
    failed: 'Failed',
    waiting_approval: 'Waiting for Approval'
  };
  return statusMap[this.status] || this.status;
});

// Virtual for execution summary
workflowStepExecutionSchema.virtual('executionSummary').get(function() {
  let summary = `${this.stepName} - ${this.statusDisplay}`;
  
  if (this.assignedTo && this.assignedTo.firstName) {
    summary += ` (Assigned to: ${this.assignedTo.firstName} ${this.assignedTo.lastName})`;
  }
  
  if (this.durationMinutes > 0) {
    summary += ` - Duration: ${this.durationDisplay}`;
  }
  
  return summary;
});

// Pre-populate related data
workflowStepExecutionSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'workflowInstanceId',
    select: 'entityId entityType status progressPercentage'
  }).populate({
    path: 'stepDefinitionId',
    select: 'stepName stepType estimatedDuration'
  }).populate({
    path: 'assignedTo',
    select: 'firstName lastName email'
  }).populate({
    path: 'executedBy',
    select: 'firstName lastName email'
  }).populate({
    path: 'attachments.uploadedBy',
    select: 'firstName lastName email'
  });
  next();
});

// Method to start execution
workflowStepExecutionSchema.methods.start = async function(executedBy, inputData = {}) {
  this.status = 'in_progress';
  this.executedBy = executedBy;
  this.startedAt = new Date();
  this.inputData = { ...this.inputData, ...inputData };
  
  return await this.save();
};

// Method to complete execution
workflowStepExecutionSchema.methods.complete = async function(outputData = {}, notes = '') {
  this.status = 'completed';
  this.completedAt = new Date();
  this.outputData = { ...this.outputData, ...outputData };
  
  if (notes) {
    this.notes = notes;
  }
  
  // Calculate duration
  if (this.startedAt) {
    const durationMs = this.completedAt - this.startedAt;
    this.durationMinutes = Math.round(durationMs / (1000 * 60));
  }
  
  return await this.save();
};

// Method to fail execution
workflowStepExecutionSchema.methods.fail = async function(errorMessage, canRetry = true) {
  this.status = 'failed';
  this.errorMessage = errorMessage;
  this.completedAt = new Date();
  
  // Calculate duration
  if (this.startedAt) {
    const durationMs = this.completedAt - this.startedAt;
    this.durationMinutes = Math.round(durationMs / (1000 * 60));
  }
  
  if (canRetry) {
    this.retryCount += 1;
  }
  
  return await this.save();
};

// Method to skip execution
workflowStepExecutionSchema.methods.skip = async function(reason = '') {
  this.status = 'skipped';
  this.completedAt = new Date();
  
  if (reason) {
    this.notes = reason;
  }
  
  return await this.save();
};

// Method to request approval
workflowStepExecutionSchema.methods.requestApproval = async function(approver, approvalData = {}) {
  this.status = 'waiting_approval';
  this.metadata.approvalRequested = {
    requestedAt: new Date(),
    approver: approver,
    approvalData: approvalData
  };
  
  return await this.save();
};

// Method to add attachment
workflowStepExecutionSchema.methods.addAttachment = async function(attachment) {
  this.attachments.push({
    fileName: attachment.fileName,
    filePath: attachment.filePath,
    fileSize: attachment.fileSize,
    mimeType: attachment.mimeType,
    uploadedBy: attachment.uploadedBy
  });
  
  return await this.save();
};

// Method to validate inputs
workflowStepExecutionSchema.methods.validateInputs = async function() {
  try {
    const stepDefinition = await this.populate('stepDefinitionId');
    
    if (stepDefinition.stepDefinitionId && stepDefinition.stepDefinitionId.validateInputs) {
      return stepDefinition.stepDefinitionId.validateInputs(this.inputData);
    }
    
    return { isValid: true, errors: [] };
  } catch (error) {
    return { isValid: false, errors: [error.message] };
  }
};

// Method to check if can retry
workflowStepExecutionSchema.methods.canRetry = function(maxRetries = 3) {
  return this.status === 'failed' && this.retryCount < maxRetries;
};

// Method to retry execution
workflowStepExecutionSchema.methods.retry = async function() {
  if (!this.canRetry()) {
    throw new Error('Cannot retry this execution');
  }
  
  this.status = 'pending';
  this.errorMessage = null;
  this.completedAt = null;
  this.startedAt = null;
  this.durationMinutes = 0;
  
  return await this.save();
};

// Static method to get executions by workflow instance
workflowStepExecutionSchema.statics.getByWorkflowInstance = function(workflowInstanceId, options = {}) {
  const { status, assignedTo } = options;
  const query = { workflowInstanceId };
  
  if (status) query.status = status;
  if (assignedTo) query.assignedTo = assignedTo;
  
  return this.find(query).sort({ createdAt: 1 });
};

// Static method to get pending executions for user
workflowStepExecutionSchema.statics.getPendingForUser = function(userId, options = {}) {
  const { limit = 50, skip = 0 } = options;
  
  return this.find({
    assignedTo: userId,
    status: { $in: ['pending', 'in_progress'] }
  })
  .sort({ createdAt: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get executions requiring approval
workflowStepExecutionSchema.statics.getAwaitingApproval = function(options = {}) {
  const { limit = 50, skip = 0, approver } = options;
  const query = { status: 'waiting_approval' };
  
  if (approver) {
    query['metadata.approvalRequested.approver'] = approver;
  }
  
  return this.find(query)
    .sort({ 'metadata.approvalRequested.requestedAt': 1 })
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('WorkflowStepExecution', workflowStepExecutionSchema);