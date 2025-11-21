const BaseRepository = require('./BaseRepository');
const TaxRules = require('../models/TaxRules');

/**
 * Tax Rules Repository
 * Handles all database operations for TaxRules model
 */
class TaxRulesRepository extends BaseRepository {
  constructor() {
    super(TaxRules);
  }

  /**
   * Find tax rule by rule ID
   * @param {string} ruleId - Rule ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Tax rule or null
   */
  async findByRuleId(ruleId, options = {}) {
    try {
      return await this.findOne({ rule_id: ruleId }, options);
    } catch (error) {
      throw new Error(`Failed to find tax rule by rule ID: ${error.message}`);
    }
  }

  /**
   * Find tax rules by section
   * @param {string} section - Tax rule section
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async findBySection(section, options = {}) {
    try {
      return await this.find({ section }, options);
    } catch (error) {
      throw new Error(`Failed to find tax rules by section: ${error.message}`);
    }
  }

  /**
   * Search tax rules by title
   * @param {string} titleQuery - Title search query
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async searchByTitle(titleQuery, options = {}) {
    try {
      return await this.find({
        title: { $regex: titleQuery, $options: 'i' }
      }, options);
    } catch (error) {
      throw new Error(`Failed to search tax rules by title: ${error.message}`);
    }
  }

  /**
   * Search tax rules by content
   * @param {string} contentQuery - Content search query
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async searchByContent(contentQuery, options = {}) {
    try {
      return await this.find({
        content: { $regex: contentQuery, $options: 'i' }
      }, options);
    } catch (error) {
      throw new Error(`Failed to search tax rules by content: ${error.message}`);
    }
  }

  /**
   * Full text search across title and content
   * @param {string} searchQuery - Search query
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async fullTextSearch(searchQuery, options = {}) {
    try {
      return await this.find({
        $or: [
          { title: { $regex: searchQuery, $options: 'i' } },
          { content: { $regex: searchQuery, $options: 'i' } }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to perform full text search: ${error.message}`);
    }
  }

  /**
   * Find tax rules by metadata criteria
   * @param {Object} metadataQuery - Metadata query object
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async findByMetadata(metadataQuery, options = {}) {
    try {
      const query = {};
      
      // Build query for metadata fields
      Object.keys(metadataQuery).forEach(key => {
        query[`metadata.${key}`] = metadataQuery[key];
      });
      
      return await this.find(query, options);
    } catch (error) {
      throw new Error(`Failed to find tax rules by metadata: ${error.message}`);
    }
  }

  /**
   * Find tax rules by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        created_at: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find tax rules by date range: ${error.message}`);
    }
  }

  /**
   * Find recent tax rules
   * @param {number} days - Number of days to look back
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent tax rules
   */
  async findRecentRules(days = 30, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return await this.find({
        created_at: { $gte: cutoffDate }
      }, {
        sort: { created_at: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find recent tax rules: ${error.message}`);
    }
  }

  /**
   * Get all unique sections
   * @returns {Promise<Array>} Array of unique sections
   */
  async getUniqueSections() {
    try {
      return await this.model.distinct('section');
    } catch (error) {
      throw new Error(`Failed to get unique sections: ${error.message}`);
    }
  }

  /**
   * Get tax rules statistics
   * @returns {Promise<Object>} Tax rules statistics
   */
  async getRulesStatistics() {
    try {
      const result = await this.model.aggregate([
        {
          $group: {
            _id: null,
            totalRules: { $sum: 1 },
            uniqueSections: { $addToSet: '$section' },
            averageContentLength: { $avg: { $strLenCP: '$content' } },
            maxContentLength: { $max: { $strLenCP: '$content' } },
            minContentLength: { $min: { $strLenCP: '$content' } },
            oldestRule: { $min: '$created_at' },
            newestRule: { $max: '$created_at' }
          }
        },
        {
          $addFields: {
            uniqueSectionsCount: { $size: '$uniqueSections' }
          }
        }
      ]);
      
      return result[0] || {
        totalRules: 0,
        uniqueSectionsCount: 0,
        uniqueSections: [],
        averageContentLength: 0,
        maxContentLength: 0,
        minContentLength: 0,
        oldestRule: null,
        newestRule: null
      };
    } catch (error) {
      throw new Error(`Failed to get rules statistics: ${error.message}`);
    }
  }

  /**
   * Get section statistics
   * @returns {Promise<Array>} Array of section statistics
   */
  async getSectionStatistics() {
    try {
      return await this.model.aggregate([
        {
          $group: {
            _id: '$section',
            ruleCount: { $sum: 1 },
            averageContentLength: { $avg: { $strLenCP: '$content' } },
            totalContentLength: { $sum: { $strLenCP: '$content' } },
            oldestRule: { $min: '$created_at' },
            newestRule: { $max: '$created_at' }
          }
        },
        { $sort: { ruleCount: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get section statistics: ${error.message}`);
    }
  }

  /**
   * Find similar tax rules using vector similarity (if embeddings are available)
   * @param {Array} queryEmbedding - Query embedding vector
   * @param {number} limit - Number of similar rules to return
   * @param {number} threshold - Similarity threshold
   * @returns {Promise<Array>} Array of similar tax rules
   */
  async findSimilarRules(queryEmbedding, limit = 10, threshold = 0.7) {
    try {
      // This would require vector similarity search capabilities
      // For now, we'll implement a basic text-based similarity
      // In a production environment, you might use MongoDB Atlas Vector Search
      // or integrate with a vector database like Pinecone or Weaviate
      
      // Placeholder implementation - would need actual vector search
      return await this.find({}, {
        limit,
        sort: { created_at: -1 }
      });
    } catch (error) {
      throw new Error(`Failed to find similar tax rules: ${error.message}`);
    }
  }

  /**
   * Find tax rules applicable to specific deduction types
   * @param {string} deductionType - Type of deduction
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of applicable tax rules
   */
  async findRulesForDeductionType(deductionType, options = {}) {
    try {
      return await this.find({
        $or: [
          { 'metadata.applicableDeductions': { $in: [deductionType] } },
          { content: { $regex: deductionType, $options: 'i' } },
          { title: { $regex: deductionType, $options: 'i' } }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to find rules for deduction type: ${error.message}`);
    }
  }

  /**
   * Find tax rules by entity type
   * @param {string} entityType - Entity type (corporate, individual, partnership)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of applicable tax rules
   */
  async findRulesForEntityType(entityType, options = {}) {
    try {
      return await this.find({
        $or: [
          { 'metadata.applicableEntityTypes': { $in: [entityType] } },
          { 'metadata.entityType': entityType },
          { content: { $regex: entityType, $options: 'i' } }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to find rules for entity type: ${error.message}`);
    }
  }

  /**
   * Find tax rules by tax year
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of applicable tax rules
   */
  async findRulesForTaxYear(taxYear, options = {}) {
    try {
      return await this.find({
        $or: [
          { 'metadata.applicableTaxYears': { $in: [taxYear] } },
          { 'metadata.taxYear': taxYear },
          { 'metadata.effectiveFrom': { $lte: new Date(`${taxYear}-12-31`) } }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to find rules for tax year: ${error.message}`);
    }
  }

  /**
   * Find tax rules with specific tags
   * @param {Array} tags - Array of tags to search for
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async findRulesWithTags(tags, options = {}) {
    try {
      return await this.find({
        'metadata.tags': { $in: tags }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find rules with tags: ${error.message}`);
    }
  }

  /**
   * Get most referenced tax rules
   * @param {number} limit - Number of rules to return
   * @returns {Promise<Array>} Array of most referenced tax rules
   */
  async getMostReferencedRules(limit = 10) {
    try {
      return await this.model.aggregate([
        {
          $addFields: {
            referenceCount: {
              $ifNull: ['$metadata.referenceCount', 0]
            }
          }
        },
        { $sort: { referenceCount: -1 } },
        { $limit: limit }
      ]);
    } catch (error) {
      throw new Error(`Failed to get most referenced rules: ${error.message}`);
    }
  }

  /**
   * Update rule reference count
   * @param {string} ruleId - Rule ID
   * @returns {Promise<Object>} Updated tax rule
   */
  async incrementReferenceCount(ruleId) {
    try {
      return await this.model.findOneAndUpdate(
        { rule_id: ruleId },
        { $inc: { 'metadata.referenceCount': 1 } },
        { new: true, upsert: false }
      );
    } catch (error) {
      throw new Error(`Failed to increment reference count: ${error.message}`);
    }
  }

  /**
   * Find tax rules by complexity level
   * @param {string} complexityLevel - Complexity level (simple, moderate, complex)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules
   */
  async findRulesByComplexity(complexityLevel, options = {}) {
    try {
      return await this.find({
        'metadata.complexityLevel': complexityLevel
      }, options);
    } catch (error) {
      throw new Error(`Failed to find rules by complexity: ${error.message}`);
    }
  }

  /**
   * Find tax rules requiring professional review
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax rules requiring professional review
   */
  async findRulesRequiringProfessionalReview(options = {}) {
    try {
      return await this.find({
        'metadata.requiresProfessionalReview': true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find rules requiring professional review: ${error.message}`);
    }
  }
}

module.exports = TaxRulesRepository;