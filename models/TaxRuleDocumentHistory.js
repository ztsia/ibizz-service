const mongoose = require('mongoose');

const taxRuleDocumentHistorySchema = new mongoose.Schema({
  documentName: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  section: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  version: {
    type: Number,
    required: true,
    default: 1
  },
  // Store all chunks from this version
  chunks: [{
    chunkIndex: Number,
    chunkText: String,
    embedding: [Number],
    metadata: {
      pageNumber: Number,
      subsection: String,
      paragraph: String,
      paragraphNumber: Number,
      startChar: Number,
      endChar: Number,
      sectionNumber: String,
      subsectionNumber: String,
      history: String,
      effectiveYear: Number,
      entityType: String,
      category: String
    }
  }],
  // Metadata about this version
  totalChunks: {
    type: Number,
    required: true
  },
  documentPath: {
    type: String
  },
  importedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  importedAt: {
    type: Date,
    default: Date.now
  },
  // Reason for import/replacement
  importReason: {
    type: String
  },
  // Whether this version is active (only one active version per documentName+section)
  isActive: {
    type: Boolean,
    default: false,
    index: true
  },
  // Whether this version has been restored
  restoredAt: {
    type: Date
  },
  restoredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound index for document and section lookup
taxRuleDocumentHistorySchema.index({ documentName: 1, section: 1, version: -1 });
taxRuleDocumentHistorySchema.index({ documentName: 1, section: 1, isActive: 1 });

// Static method to get history for a document
taxRuleDocumentHistorySchema.statics.getHistory = function(documentName, section) {
  return this.find({ documentName, section })
    .sort({ version: -1 })
    .populate('importedBy', 'name email')
    .populate('restoredBy', 'name email');
};

// Static method to get latest version
taxRuleDocumentHistorySchema.statics.getLatestVersion = function(documentName, section) {
  return this.findOne({ documentName, section })
    .sort({ version: -1 });
};

// Static method to restore a version
taxRuleDocumentHistorySchema.statics.restoreVersion = async function(versionId, userId) {
  const version = await this.findById(versionId);
  if (!version) {
    throw new Error('Version not found');
  }

  // Mark this version as restored
  version.restoredAt = new Date();
  version.restoredBy = userId;
  await version.save();

  return version;
};

module.exports = mongoose.model('TaxRuleDocumentHistory', taxRuleDocumentHistorySchema);

