const { body, param, query, validationResult } = require('express-validator');
const AiDocumentAnalysisService = require('../services/aiDocumentAnalysisService');
const { ApiResponse, ERROR_CODES } = require('../utils/apiResponse');

const aiDocumentAnalysisService = new AiDocumentAnalysisService();

/**
 * Get all AI document analyses
 * @route GET /api/ai-document-analyses
 * @access Private
 */
const getAiDocumentAnalyses = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, documentId, userId, analysisType, aiModel, documentType, status } = req.query;
    const filters = {};
    
    if (documentId) filters.documentId = documentId;
    if (userId) filters.userId = userId;
    if (analysisType) filters.analysisType = analysisType;
    if (aiModel) filters.aiModel = aiModel;
    if (documentType) filters.documentType = documentType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const analyses = await aiDocumentAnalysisService.getAiDocumentAnalyses(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI document analyses retrieved successfully.', analyses);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI document analysis by ID
 * @route GET /api/ai-document-analyses/:id
 * @access Private
 */
const getAiDocumentAnalysis = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const analysis = await aiDocumentAnalysisService.getAiDocumentAnalysisById(req.params.id, req.user.role, req.user.id);
    if (!analysis) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI document analysis not found.');
    }

    return ApiResponse.success(res, 'AI document analysis retrieved successfully.', analysis);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Create new AI document analysis
 * @route POST /api/ai-document-analyses
 * @access Private
 */
const createAiDocumentAnalysis = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const analysisData = {
      ...req.body,
      userId: req.user.id
    };

    const analysis = await aiDocumentAnalysisService.createAiDocumentAnalysis(analysisData);
    return ApiResponse.success(res, 'AI document analysis created successfully.', analysis);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Update AI document analysis
 * @route PUT /api/ai-document-analyses/:id
 * @access Private
 */
const updateAiDocumentAnalysis = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const analysis = await aiDocumentAnalysisService.updateAiDocumentAnalysis(req.params.id, req.body, req.user.role, req.user.id);
    if (!analysis) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI document analysis not found.');
    }

    return ApiResponse.success(res, 'AI document analysis updated successfully.', analysis);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Delete AI document analysis
 * @route DELETE /api/ai-document-analyses/:id
 * @access Private
 */
const deleteAiDocumentAnalysis = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const analysis = await aiDocumentAnalysisService.deleteAiDocumentAnalysis(req.params.id, req.user.role, req.user.id);
    if (!analysis) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI document analysis not found.');
    }

    return ApiResponse.success(res, 'AI document analysis deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Analyze document
 * @route POST /api/ai-document-analyses/analyze
 * @access Private
 */
const analyzeDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const analysisData = {
      ...req.body,
      userId: req.user.id
    };

    const analysis = await aiDocumentAnalysisService.analyzeDocument(analysisData);
    return ApiResponse.success(res, 'Document analysis initiated successfully.', analysis);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Reanalyze document
 * @route POST /api/ai-document-analyses/:id/reanalyze
 * @access Private
 */
const reanalyzeDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const analysis = await aiDocumentAnalysisService.reanalyzeDocument(req.params.id, req.body, req.user.id);
    if (!analysis) {
      return ApiResponse.error(res, ERROR_CODES.NOT_FOUND, 'AI document analysis not found.');
    }

    return ApiResponse.success(res, 'Document reanalysis initiated successfully.', analysis);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get analysis by document
 * @route GET /api/ai-document-analyses/document/:documentId
 * @access Private
 */
const getAnalysisByDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { page = 1, limit = 10, analysisType, status } = req.query;
    const filters = { documentId: req.params.documentId };
    
    if (analysisType) filters.analysisType = analysisType;
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { createdAt: -1 }
    };

    const analyses = await aiDocumentAnalysisService.getAiDocumentAnalyses(filters, options, req.user.role, req.user.id);
    return ApiResponse.success(res, 'Document analyses retrieved successfully.', analyses);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

/**
 * Get AI document analysis statistics
 * @route GET /api/ai-document-analyses/statistics
 * @access Private
 */
const getAiDocumentAnalysisStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, 'Validation Error.', errors.array());
    }

    const { userId, analysisType, aiModel, documentType, startDate, endDate } = req.query;
    const filters = {};
    
    if (userId) filters.userId = userId;
    if (analysisType) filters.analysisType = analysisType;
    if (aiModel) filters.aiModel = aiModel;
    if (documentType) filters.documentType = documentType;
    if (startDate && endDate) {
      filters.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const stats = await aiDocumentAnalysisService.getAiDocumentAnalysisStatistics(filters, req.user.role, req.user.id);
    return ApiResponse.success(res, 'AI document analysis statistics retrieved successfully.', stats);
  } catch (error) {
    return ApiResponse.error(res, ERROR_CODES.INTERNAL_SERVER_ERROR, error.message);
  }
};

module.exports = {
  createAiDocumentAnalysis,
  getAiDocumentAnalyses,
  getAiDocumentAnalysis,
  updateAiDocumentAnalysis,
  deleteAiDocumentAnalysis,
  analyzeDocument,
  reanalyzeDocument,
  getAnalysisByDocument,
  getAiDocumentAnalysisStatistics
};