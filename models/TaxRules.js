const mongoose = require('mongoose');

const taxRulesSchema = new mongoose.Schema({
  ruleId: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  section: {
    type: String,
    required: true,
    trim: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  // Note: MongoDB doesn't have vector type like PostgreSQL
  // This would be handled by a separate vector database or service
  embedding: {
    type: [Number], // Array of numbers to represent vector
    default: []
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: false },
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
taxRulesSchema.index({ ruleId: 1 });
taxRulesSchema.index({ section: 1 });
taxRulesSchema.index({ title: 'text', content: 'text' }); // Text search index
taxRulesSchema.index({ 'metadata.category': 1 });
taxRulesSchema.index({ 'metadata.applicableYear': 1 });
taxRulesSchema.index({ 'metadata.entityType': 1 });

// Virtual for rule summary
taxRulesSchema.virtual('ruleSummary').get(function() {
  return {
    ruleId: this.ruleId,
    section: this.section,
    title: this.title,
    category: this.metadata.category || 'General',
    applicableYear: this.metadata.applicableYear,
    entityType: this.metadata.entityType
  };
});

// Virtual for content preview
taxRulesSchema.virtual('contentPreview').get(function() {
  if (this.content.length <= 200) {
    return this.content;
  }
  return this.content.substring(0, 197) + '...';
});

// Virtual for search relevance (when used with text search)
taxRulesSchema.virtual('searchScore').get(function() {
  return this._score || 0;
});

// Method to check if rule applies to entity type
taxRulesSchema.methods.appliesTo = function(entityType, taxYear) {
  const metadata = this.metadata || {};
  
  // Check entity type
  if (metadata.entityType && metadata.entityType !== entityType) {
    return false;
  }
  
  // Check applicable year
  if (metadata.applicableYear && metadata.applicableYear !== taxYear) {
    return false;
  }
  
  // Check if rule is active
  if (metadata.isActive === false) {
    return false;
  }
  
  return true;
};

// Method to get related rules
taxRulesSchema.methods.getRelatedRules = async function(limit = 5) {
  // Find rules in the same section or with similar keywords
  const relatedBySection = await this.constructor.find({
    _id: { $ne: this._id },
    section: this.section
  }).limit(limit);
  
  if (relatedBySection.length >= limit) {
    return relatedBySection;
  }
  
  // If not enough rules in same section, find by similar metadata
  const category = this.metadata.category;
  if (category) {
    const relatedByCategory = await this.constructor.find({
      _id: { $ne: this._id },
      'metadata.category': category
    }).limit(limit - relatedBySection.length);
    
    return [...relatedBySection, ...relatedByCategory];
  }
  
  return relatedBySection;
};

// Method to update embedding
taxRulesSchema.methods.updateEmbedding = async function(embeddingVector) {
  this.embedding = embeddingVector;
  return await this.save();
};

// Method to add metadata
taxRulesSchema.methods.addMetadata = async function(key, value) {
  if (!this.metadata) {
    this.metadata = {};
  }
  
  this.metadata[key] = value;
  return await this.save();
};

// Method to check if rule is current
taxRulesSchema.methods.isCurrent = function(taxYear) {
  const metadata = this.metadata || {};
  
  // Check if rule has expiry date
  if (metadata.expiryDate && new Date(metadata.expiryDate) < new Date()) {
    return false;
  }
  
  // Check if rule is applicable for the tax year
  if (metadata.applicableYear && metadata.applicableYear !== taxYear) {
    return false;
  }
  
  // Check if rule is superseded
  if (metadata.supersededBy) {
    return false;
  }
  
  return true;
};

// Method to format content for display
taxRulesSchema.methods.formatContent = function() {
  // Basic formatting - can be enhanced
  return this.content
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>')
    .replace(/^/, '<p>')
    .replace(/$/, '</p>');
};

// Static method to search rules by text
taxRulesSchema.statics.searchByText = function(searchTerm, options = {}) {
  const { limit = 20, skip = 0, section, entityType, taxYear } = options;
  
  const query = {
    $text: { $search: searchTerm }
  };
  
  if (section) query.section = section;
  if (entityType) query['metadata.entityType'] = entityType;
  if (taxYear) query['metadata.applicableYear'] = taxYear;
  
  return this.find(query, { score: { $meta: 'textScore' } })
    .sort({ score: { $meta: 'textScore' } })
    .limit(limit)
    .skip(skip);
};

// Static method to get rules by section
taxRulesSchema.statics.getBySection = function(section, options = {}) {
  const { entityType, taxYear, isActive = true } = options;
  const query = { section };
  
  if (entityType) query['metadata.entityType'] = entityType;
  if (taxYear) query['metadata.applicableYear'] = taxYear;
  if (isActive) query['metadata.isActive'] = { $ne: false };
  
  return this.find(query).sort({ ruleId: 1 });
};

// Static method to get applicable rules
taxRulesSchema.statics.getApplicableRules = function(entityType, taxYear, options = {}) {
  const { section, category, limit = 50, skip = 0 } = options;
  
  const query = {
    $or: [
      { 'metadata.entityType': entityType },
      { 'metadata.entityType': { $exists: false } }
    ],
    $or: [
      { 'metadata.applicableYear': taxYear },
      { 'metadata.applicableYear': { $exists: false } }
    ],
    'metadata.isActive': { $ne: false }
  };
  
  if (section) query.section = section;
  if (category) query['metadata.category'] = category;
  
  return this.find(query)
    .sort({ section: 1, ruleId: 1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get rules by category
taxRulesSchema.statics.getByCategory = function(category, options = {}) {
  const { entityType, taxYear } = options;
  const query = { 'metadata.category': category };
  
  if (entityType) query['metadata.entityType'] = entityType;
  if (taxYear) query['metadata.applicableYear'] = taxYear;
  
  return this.find(query).sort({ section: 1, ruleId: 1 });
};

// Static method to find similar rules (using embedding if available)
taxRulesSchema.statics.findSimilar = function(ruleId, limit = 5) {
  // This would typically use vector similarity search
  // For now, we'll use section and category similarity
  return this.findById(ruleId).then(rule => {
    if (!rule) return [];
    
    return this.find({
      _id: { $ne: rule._id },
      $or: [
        { section: rule.section },
        { 'metadata.category': rule.metadata.category }
      ]
    }).limit(limit);
  });
};

// Static method to get rule statistics
taxRulesSchema.statics.getRuleStats = function() {
  return this.aggregate([
    {
      $group: {
        _id: '$section',
        totalRules: { $sum: 1 },
        categories: { $addToSet: '$metadata.category' },
        entityTypes: { $addToSet: '$metadata.entityType' },
        applicableYears: { $addToSet: '$metadata.applicableYear' }
      }
    },
    {
      $addFields: {
        categoryCount: { $size: { $ifNull: ['$categories', []] } },
        entityTypeCount: { $size: { $ifNull: ['$entityTypes', []] } },
        yearCount: { $size: { $ifNull: ['$applicableYears', []] } }
      }
    },
    { $sort: { totalRules: -1 } }
  ]);
};

// Static method to validate rule references
taxRulesSchema.statics.validateReferences = async function(content) {
  // Extract rule references from content (e.g., "Section 123", "Rule ABC")
  const ruleReferences = content.match(/(?:Section|Rule)\s+([A-Z0-9]+)/gi) || [];
  const validReferences = [];
  const invalidReferences = [];
  
  for (const ref of ruleReferences) {
    const ruleId = ref.split(/\s+/)[1];
    const existingRule = await this.findOne({ ruleId });
    
    if (existingRule) {
      validReferences.push(ref);
    } else {
      invalidReferences.push(ref);
    }
  }
  
  return {
    validReferences,
    invalidReferences,
    totalReferences: ruleReferences.length
  };
};

// Static method to get recent updates
taxRulesSchema.statics.getRecentUpdates = function(days = 30) {
  const cutoffDate = new Date(Date.now() - (days * 24 * 60 * 60 * 1000));
  
  return this.find({
    created_at: { $gte: cutoffDate }
  }).sort({ created_at: -1 });
};

// Static method to export rules
taxRulesSchema.statics.exportRules = function(filters = {}) {
  const query = {};
  
  if (filters.section) query.section = filters.section;
  if (filters.entityType) query['metadata.entityType'] = filters.entityType;
  if (filters.taxYear) query['metadata.applicableYear'] = filters.taxYear;
  if (filters.category) query['metadata.category'] = filters.category;
  
  return this.find(query)
    .select('ruleId section title content metadata created_at')
    .sort({ section: 1, ruleId: 1 });
};

module.exports = mongoose.model('TaxRules', taxRulesSchema);