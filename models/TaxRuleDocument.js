const mongoose = require('mongoose');

const taxRuleDocumentSchema = new mongoose.Schema({
  documentName: {
    type: String,
    required: true,
    trim: true
  },
  documentPath: {
    type: String,
    required: false,
    default: null
  },
  section: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  chunkIndex: {
    type: Number,
    required: true
  },
  chunkText: {
    type: String,
    required: true
  },
  embedding: {
    type: [Number], // Array of numbers representing the embedding vector
    default: []
  },
  metadata: {
    pageNumber: Number,
    subsection: String,
    paragraph: String, // Changed from Number to String to support Roman numerals and letters (e.g., "i", "a", "iv")
    paragraphNumber: Number, // Numeric paragraph number if available
    startChar: Number,
    endChar: Number,
    sectionNumber: String,
    subsectionNumber: String,
    history: String,
    effectiveYear: Number,
    entityType: String,
    category: String,
    keywords: [String], // AI-extracted keywords
    summary: String, // AI-generated summary
    isHistory: Boolean, // Whether this is a history/amendment note
    isMainContent: Boolean // Whether this is main section content (not subsection)
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
taxRuleDocumentSchema.index({ documentName: 1 });
taxRuleDocumentSchema.index({ section: 1 });
taxRuleDocumentSchema.index({ 'metadata.sectionNumber': 1 });
taxRuleDocumentSchema.index({ 'metadata.subsectionNumber': 1 });
taxRuleDocumentSchema.index({ chunkText: 'text' }); // Text search index
taxRuleDocumentSchema.index({ 'metadata.category': 1 });
taxRuleDocumentSchema.index({ 'metadata.effectiveYear': 1 });
taxRuleDocumentSchema.index({ createdBy: 1 });

// Compound index for section, document and chunk lookup (allows multiple documents per section)
taxRuleDocumentSchema.index({ section: 1, documentName: 1, chunkIndex: 1 }, { unique: true });

// Virtual for chunk summary
taxRuleDocumentSchema.virtual('chunkSummary').get(function() {
  return {
    documentName: this.documentName,
    section: this.section,
    chunkIndex: this.chunkIndex,
    preview: this.chunkText.substring(0, 200) + (this.chunkText.length > 200 ? '...' : ''),
    metadata: this.metadata
  };
});

// Static method to find similar chunks using embedding similarity
taxRuleDocumentSchema.statics.findSimilar = async function(queryEmbedding, options = {}) {
  const {
    limit = 10,
    section,
    minSimilarity = 0.7,
    metadata = {}
  } = options;

  // Build query
  const query = {};
  if (section) query.section = section;
  if (metadata.sectionNumber) query['metadata.sectionNumber'] = metadata.sectionNumber;
  if (metadata.category) query['metadata.category'] = metadata.category;
  if (metadata.effectiveYear) query['metadata.effectiveYear'] = metadata.effectiveYear;

  // Get all chunks matching the filters
  const chunks = await this.find(query).lean();

  // Calculate cosine similarity for each chunk
  const chunksWithSimilarity = chunks
    .filter(chunk => chunk.embedding && chunk.embedding.length > 0)
    .map(chunk => {
      const similarity = this.cosineSimilarity(queryEmbedding, chunk.embedding);
      return {
        ...chunk,
        similarity
      };
    })
    .filter(chunk => chunk.similarity >= minSimilarity)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);

  return chunksWithSimilarity;
};

// Static method to calculate cosine similarity
taxRuleDocumentSchema.statics.cosineSimilarity = function(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

// Static method to get chunks by document
taxRuleDocumentSchema.statics.getByDocument = function(documentName, options = {}) {
  const { section, limit, skip = 0 } = options;
  const query = { documentName };
  
  if (section) query.section = section;

  let queryBuilder = this.find(query).sort({ chunkIndex: 1 });

  if (limit) queryBuilder = queryBuilder.limit(limit);
  if (skip) queryBuilder = queryBuilder.skip(skip);

  return queryBuilder;
};

// Static method to get chunks by section
taxRuleDocumentSchema.statics.getBySection = function(section, options = {}) {
  const { limit, skip = 0, metadata = {} } = options;
  const query = { section };

  if (metadata.sectionNumber) query['metadata.sectionNumber'] = metadata.sectionNumber;
  if (metadata.subsectionNumber) query['metadata.subsectionNumber'] = metadata.subsectionNumber;

  let queryBuilder = this.find(query).sort({ chunkIndex: 1 });

  if (limit) queryBuilder = queryBuilder.limit(limit);
  if (skip) queryBuilder = queryBuilder.skip(skip);

  return queryBuilder;
};

// Static method to delete all chunks for a document
taxRuleDocumentSchema.statics.deleteByDocument = function(documentName) {
  return this.deleteMany({ documentName });
};

// Static method to get document statistics
taxRuleDocumentSchema.statics.getDocumentStats = function(documentName) {
  return this.aggregate([
    { $match: { documentName } },
    {
      $group: {
        _id: '$section',
        chunkCount: { $sum: 1 },
        sections: { $addToSet: '$metadata.sectionNumber' },
        hasEmbeddings: {
          $sum: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ['$embedding', []] } }, 0] },
              1,
              0
            ]
          }
        }
      }
    },
    {
      $project: {
        section: '$_id',
        chunkCount: 1,
        sectionCount: { $size: '$sections' },
        hasEmbeddings: 1,
        _id: 0
      }
    },
    { $sort: { section: 1 } }
  ]);
};

module.exports = mongoose.model('TaxRuleDocument', taxRuleDocumentSchema);

