const { AiDocumentAnalysisRepository, ClientDocumentRepository, UserRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * AI Document Analysis Service
 * Handles business logic for AI document analysis operations
 */
class AiDocumentAnalysisService {
  /**
   * Create a new AI document analysis
   * @param {Object} analysisData - AI document analysis data
   * @param {string} userId - User ID creating the analysis
   * @returns {Promise<Object>} Created AI document analysis
   */
  static async createAiDocumentAnalysis(analysisData, userId) {
    const {
      documentId,
      analysisType,
      aiModel,
      documentType,
      extractedData,
      confidence,
      processingTime,
      cost,
      validationResults,
      metadata
    } = analysisData;

    // Verify document exists
    const documentRepo = new ClientDocumentRepository();
    const document = await documentRepo.findById(documentId);
    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    // Verify user exists
    const userRepo = new UserRepository();
    const user = await userRepo.findById(userId);
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // Create AI document analysis
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const aiDocumentAnalysis = await aiDocumentAnalysisRepo.create({
      documentId,
      userId,
      analysisType,
      aiModel,
      documentType: documentType || document.documentType || 'unknown',
      extractedData: extractedData || {},
      confidence: confidence || null,
      status: 'pending',
      errorMessage: null,
      processingTime: processingTime || null,
      cost: cost || 0,
      validationResults: validationResults || {},
      metadata: metadata || {},
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return aiDocumentAnalysis;
  }

  /**
   * Get AI document analyses with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI document analyses and pagination info
   */
  static async getAiDocumentAnalyses(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query based on user role
    let query = {};
    
    // Role-based filtering
    if (userRole === 'tax_preparer') {
      query.userId = userId; // Tax preparers can only see their own analyses
    }
    // Admin can see all analyses

    // Apply additional filters
    if (filters.documentId) query.documentId = filters.documentId;
    if (filters.userId && userRole === 'admin') query.userId = filters.userId;
    if (filters.analysisType) query.analysisType = filters.analysisType;
    if (filters.aiModel) query.aiModel = filters.aiModel;
    if (filters.documentType) query.documentType = filters.documentType;
    if (filters.status) query.status = filters.status;

    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const result = await aiDocumentAnalysisRepo.paginate(query, {
      page,
      limit,
      sort: { createdAt: -1 },
      populate: [
        { path: 'documentId', select: 'fileName documentType fileSize uploadedAt' },
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return {
      aiDocumentAnalyses: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get AI document analysis by ID
   * @param {string} analysisId - AI document analysis ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} AI document analysis
   */
  static async getAiDocumentAnalysisById(analysisId, userRole, userId) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const aiDocumentAnalysis = await aiDocumentAnalysisRepo.findById(analysisId, {
      populate: [
        { path: 'documentId', select: 'fileName documentType fileSize uploadedAt filePath' },
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    if (!aiDocumentAnalysis) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiDocumentAnalysis.userId._id.toString() !== userId) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    return aiDocumentAnalysis;
  }

  /**
   * Update AI document analysis
   * @param {string} analysisId - AI document analysis ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI document analysis
   */
  static async updateAiDocumentAnalysis(analysisId, updateData, userRole, userId) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const aiDocumentAnalysis = await aiDocumentAnalysisRepo.findById(analysisId);

    if (!aiDocumentAnalysis) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiDocumentAnalysis.userId.toString() !== userId) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Update timestamp
    updateData.updatedAt = new Date();

    // Update AI document analysis
    const updatedAnalysis = await aiDocumentAnalysisRepo.update(analysisId, updateData);
    return updatedAnalysis;
  }

  /**
   * Delete AI document analysis
   * @param {string} analysisId - AI document analysis ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteAiDocumentAnalysis(analysisId, userRole) {
    // Only admin can delete AI document analyses
    if (userRole !== 'admin') {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const aiDocumentAnalysis = await aiDocumentAnalysisRepo.findById(analysisId);

    if (!aiDocumentAnalysis) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Delete AI document analysis
    await aiDocumentAnalysisRepo.delete(analysisId);
    return true;
  }

  /**
   * Reprocess AI document analysis
   * @param {string} analysisId - AI document analysis ID
   * @param {Object} reprocessData - Reprocess configuration
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI document analysis
   */
  static async reprocessAiDocumentAnalysis(analysisId, reprocessData, userRole, userId) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const aiDocumentAnalysis = await aiDocumentAnalysisRepo.findById(analysisId);

    if (!aiDocumentAnalysis) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiDocumentAnalysis.userId.toString() !== userId) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Reset analysis for reprocessing
    const updateData = {
      status: 'pending',
      extractedData: {},
      confidence: null,
      errorMessage: null,
      processingTime: null,
      validationResults: {},
      updatedAt: new Date()
    };

    // Update AI model if provided
    if (reprocessData.aiModel) {
      updateData.aiModel = reprocessData.aiModel;
    }

    // Update analysis type if provided
    if (reprocessData.analysisType) {
      updateData.analysisType = reprocessData.analysisType;
    }

    // Update AI document analysis
    const updatedAnalysis = await aiDocumentAnalysisRepo.update(analysisId, updateData);
    
    // TODO: Trigger actual reprocessing job here
    // This would typically involve queuing a background job
    
    return updatedAnalysis;
  }

  /**
   * Get AI document analyses by document ID
   * @param {string} documentId - Document ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Array>} AI document analyses
   */
  static async getAiDocumentAnalysesByDocument(documentId, userRole, userId) {
    // Verify document exists and user has access
    const documentRepo = new ClientDocumentRepository();
    const document = await documentRepo.findById(documentId);
    if (!document) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    // Check access permissions for the document
    if (userRole === 'tax_preparer' && document.uploadedBy.toString() !== userId) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    
    // Build query based on user role
    let query = { documentId };
    if (userRole === 'tax_preparer') {
      query.userId = userId;
    }

    const aiDocumentAnalyses = await aiDocumentAnalysisRepo.find(query, {
      sort: { createdAt: -1 },
      populate: [
        { path: 'userId', select: 'firstName lastName email' }
      ]
    });

    return aiDocumentAnalyses;
  }

  /**
   * Get AI document analysis statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getAiDocumentAnalysisStatistics(filters, userRole, userId) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.analysisType) baseQuery.analysisType = filters.analysisType;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.documentType) baseQuery.documentType = filters.documentType;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.createdAt = {};
      if (filters.dateRange.start) {
        baseQuery.createdAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.createdAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const statistics = await aiDocumentAnalysisRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Validate AI document analysis results
   * @param {string} analysisId - AI document analysis ID
   * @param {Object} validationRules - Validation rules
   * @param {Object} correctedData - Manually corrected data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated AI document analysis
   */
  static async validateAiDocumentAnalysis(analysisId, validationRules, correctedData, userRole, userId) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    const aiDocumentAnalysis = await aiDocumentAnalysisRepo.findById(analysisId);

    if (!aiDocumentAnalysis) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && aiDocumentAnalysis.userId.toString() !== userId) {
      throw new Error('AI_DOCUMENT_ANALYSIS_NOT_FOUND');
    }

    // Perform validation
    const validationResults = this.performValidation(aiDocumentAnalysis.extractedData, validationRules);
    
    // Apply corrections if provided
    let finalExtractedData = aiDocumentAnalysis.extractedData;
    if (correctedData) {
      finalExtractedData = { ...aiDocumentAnalysis.extractedData, ...correctedData };
    }

    // Update analysis with validation results
    const updateData = {
      extractedData: finalExtractedData,
      validationResults,
      status: validationResults.isValid ? 'completed' : 'failed',
      updatedAt: new Date()
    };

    const updatedAnalysis = await aiDocumentAnalysisRepo.update(analysisId, updateData);
    return updatedAnalysis;
  }

  /**
   * Perform validation on extracted data
   * @param {Object} extractedData - Extracted data to validate
   * @param {Object} validationRules - Validation rules to apply
   * @returns {Object} Validation results
   */
  static performValidation(extractedData, validationRules) {
    const results = {
      isValid: true,
      errors: [],
      warnings: [],
      validatedFields: []
    };

    // Iterate through validation rules
    for (const [field, rules] of Object.entries(validationRules)) {
      const value = extractedData[field];
      const fieldResult = {
        field,
        value,
        isValid: true,
        errors: [],
        warnings: []
      };

      // Required field validation
      if (rules.required && (value === undefined || value === null || value === '')) {
        fieldResult.isValid = false;
        fieldResult.errors.push(`${field} is required`);
        results.isValid = false;
      }

      // Type validation
      if (value !== undefined && value !== null && rules.type) {
        const actualType = typeof value;
        if (actualType !== rules.type) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${field} should be of type ${rules.type}, got ${actualType}`);
          results.isValid = false;
        }
      }

      // Format validation (e.g., email, phone, date)
      if (value && rules.format) {
        const isValidFormat = this.validateFormat(value, rules.format);
        if (!isValidFormat) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${field} has invalid format for ${rules.format}`);
          results.isValid = false;
        }
      }

      // Range validation for numbers
      if (value !== undefined && value !== null && rules.range && typeof value === 'number') {
        if (rules.range.min !== undefined && value < rules.range.min) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${field} should be at least ${rules.range.min}`);
          results.isValid = false;
        }
        if (rules.range.max !== undefined && value > rules.range.max) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${field} should be at most ${rules.range.max}`);
          results.isValid = false;
        }
      }

      // Custom validation function
      if (value !== undefined && value !== null && rules.customValidator) {
        try {
          const customResult = rules.customValidator(value);
          if (!customResult.isValid) {
            fieldResult.isValid = false;
            fieldResult.errors.push(customResult.message || `${field} failed custom validation`);
            results.isValid = false;
          }
        } catch (error) {
          fieldResult.warnings.push(`Custom validation failed for ${field}: ${error.message}`);
        }
      }

      results.validatedFields.push(fieldResult);
      results.errors.push(...fieldResult.errors);
      results.warnings.push(...fieldResult.warnings);
    }

    return results;
  }

  /**
   * Validate format of a value
   * @param {any} value - Value to validate
   * @param {string} format - Format type
   * @returns {boolean} Whether the format is valid
   */
  static validateFormat(value, format) {
    const stringValue = String(value);
    
    switch (format) {
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stringValue);
      case 'phone':
        return /^[\+]?[1-9][\d]{0,15}$/.test(stringValue.replace(/[\s\-\(\)]/g, ''));
      case 'date':
        return !isNaN(Date.parse(stringValue));
      case 'currency':
        return /^\d+(\.\d{1,2})?$/.test(stringValue);
      case 'percentage':
        return /^\d+(\.\d+)?%?$/.test(stringValue);
      case 'alphanumeric':
        return /^[a-zA-Z0-9]+$/.test(stringValue);
      case 'numeric':
        return /^\d+$/.test(stringValue);
      default:
        return true; // Unknown format, assume valid
    }
  }

  /**
   * Get analysis accuracy metrics
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Accuracy metrics
   */
  static async getAnalysisAccuracyMetrics(userRole, userId, filters = {}) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    
    // Build base query based on user role
    let baseQuery = { status: 'completed' };
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.analysisType) baseQuery.analysisType = filters.analysisType;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.documentType) baseQuery.documentType = filters.documentType;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.createdAt = {};
      if (filters.dateRange.start) {
        baseQuery.createdAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.createdAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const accuracyMetrics = await aiDocumentAnalysisRepo.getAccuracyMetrics(baseQuery);
    return accuracyMetrics;
  }

  /**
   * Get processing time analytics
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Processing time analytics
   */
  static async getProcessingTimeAnalytics(userRole, userId, filters = {}) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    
    // Build base query based on user role
    let baseQuery = { processingTime: { $ne: null } };
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.analysisType) baseQuery.analysisType = filters.analysisType;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.documentType) baseQuery.documentType = filters.documentType;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.createdAt = {};
      if (filters.dateRange.start) {
        baseQuery.createdAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.createdAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const processingTimeAnalytics = await aiDocumentAnalysisRepo.getProcessingTimeAnalytics(baseQuery);
    return processingTimeAnalytics;
  }

  /**
   * Get cost analysis for document processing
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Cost analysis
   */
  static async getDocumentProcessingCostAnalysis(userRole, userId, filters = {}) {
    const aiDocumentAnalysisRepo = new AiDocumentAnalysisRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.userId && userRole === 'admin') baseQuery.userId = filters.userId;
    if (filters.analysisType) baseQuery.analysisType = filters.analysisType;
    if (filters.aiModel) baseQuery.aiModel = filters.aiModel;
    if (filters.documentType) baseQuery.documentType = filters.documentType;
    
    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.createdAt = {};
      if (filters.dateRange.start) {
        baseQuery.createdAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.createdAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const costAnalysis = await aiDocumentAnalysisRepo.getCostAnalysis(baseQuery);
    return costAnalysis;
  }
}

module.exports = AiDocumentAnalysisService;