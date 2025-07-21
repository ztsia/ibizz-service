const mongoose = require('mongoose');

const clientDocumentSchema = new mongoose.Schema({
  client: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Document Information
  documentName: {
    type: String,
    required: true
  },
  fileName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  // Document Categories
  category: {
    type: String,
    enum: [
      'Group Information',
      'Company Information', 
      'Completed Transactions',
      'Associated Persons',
      'Functions, Assets & Risks',
      'Additional Documents Required For Full TPD'
    ],
    required: true
  },
  subCategory: {
    type: String
  },
  // Document Status
  status: {
    type: String,
    enum: ['Pending', 'Available', 'Completed', 'In Progress'],
    default: 'Pending'
  },
  // Document Details
  description: {
    type: String
  },
  taxYear: {
    type: String
  },
  isRequired: {
    type: Boolean,
    default: false
  },
  dueDate: {
    type: Date
  },
  completedDate: {
    type: Date
  },
  // Document Metadata
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  },
  // Document Tags and Notes
  tags: [{
    type: String
  }],
  notes: {
    type: String
  },
  // Version Control
  version: {
    type: Number,
    default: 1
  },
  previousVersions: [{
    version: Number,
    filePath: String,
    uploadedAt: Date,
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  // Document Security
  isConfidential: {
    type: Boolean,
    default: false
  },
  accessLevel: {
    type: String,
    enum: ['public', 'internal', 'confidential', 'restricted'],
    default: 'internal'
  },
  // Document Processing
  isProcessed: {
    type: Boolean,
    default: false
  },
  processedAt: {
    type: Date
  },
  extractedData: {
    type: mongoose.Schema.Types.Mixed
  },
  // Audit Trail
  isActive: {
    type: Boolean,
    default: true
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  },
  deletedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for file URL
clientDocumentSchema.virtual('fileUrl').get(function() {
  return `/api/documents/${this._id}/download`;
});

// Virtual for human readable file size
clientDocumentSchema.virtual('fileSizeFormatted').get(function() {
  const bytes = this.fileSize;
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
});

// Indexes for better query performance
clientDocumentSchema.index({ client: 1 });
clientDocumentSchema.index({ category: 1 });
clientDocumentSchema.index({ status: 1 });
clientDocumentSchema.index({ uploadedBy: 1 });
clientDocumentSchema.index({ taxYear: 1 });
clientDocumentSchema.index({ isActive: 1, isDeleted: 1 });
clientDocumentSchema.index({ createdAt: -1 });

// Pre-populate related data
clientDocumentSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'client',
    select: 'name contactEmail'
  }).populate({
    path: 'uploadedBy',
    select: 'firstName lastName email'
  }).populate({
    path: 'reviewedBy',
    select: 'firstName lastName email'
  });
  next();
});

// Middleware to handle soft delete
clientDocumentSchema.pre(/^find/, function(next) {
  // Only find documents that are not deleted
  this.find({ isDeleted: { $ne: true } });
  next();
});

// Method to soft delete document
clientDocumentSchema.methods.softDelete = function(deletedBy) {
  this.isDeleted = true;
  this.deletedAt = new Date();
  this.deletedBy = deletedBy;
  this.isActive = false;
  return this.save();
};

// Method to restore document
clientDocumentSchema.methods.restore = function() {
  this.isDeleted = false;
  this.deletedAt = undefined;
  this.deletedBy = undefined;
  this.isActive = true;
  return this.save();
};

// Method to update status
clientDocumentSchema.methods.updateStatus = function(status, reviewedBy = null) {
  this.status = status;
  if (status === 'Completed') {
    this.completedDate = new Date();
  }
  if (reviewedBy) {
    this.reviewedBy = reviewedBy;
    this.reviewedAt = new Date();
  }
  return this.save();
};

// Static method to get documents by category
clientDocumentSchema.statics.getByCategory = function(clientId, category) {
  return this.find({ client: clientId, category: category });
};

// Static method to get pending documents
clientDocumentSchema.statics.getPendingDocuments = function(clientId) {
  return this.find({ client: clientId, status: 'Pending' });
};

module.exports = mongoose.model('ClientDocument', clientDocumentSchema);