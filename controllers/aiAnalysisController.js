const axios = require('axios');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get AI service URL from environment
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';

/**
 * Proxy request to AI service
 */
const proxyToAIService = async (req, res, endpoint, method = 'POST') => {
  try {
    const url = `${AI_SERVICE_URL}/api/ai${endpoint}`;
    
    // Prepare headers
    const headers = {
      'Content-Type': 'application/json',
    };

    // Forward authorization header if present
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    // Prepare request config
    const config = {
      method,
      url,
      headers,
      timeout: 300000, // 5 minutes timeout for AI operations
    };

    // Add body for POST/PUT/PATCH requests
    if (['POST', 'PUT', 'PATCH'].includes(method) && req.body) {
      config.data = req.body;
    }

    // Add query params for GET requests
    if (method === 'GET' && Object.keys(req.query).length > 0) {
      config.params = req.query;
    }

    // Make request to AI service
    const response = await axios(config);

    // Return the response from AI service
    return ApiResponse.success(res, response.data.data || response.data, response.data.message || 'Request successful');
  } catch (error) {
    console.error('Error proxying to AI service:', error.message);
    
    if (error.response) {
      // AI service returned an error response
      const status = error.response.status;
      const errorData = error.response.data;
      
      return ApiResponse.error(
        res,
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        errorData.message || errorData.error?.message || 'AI service error',
        status
      );
    } else if (error.request) {
      // Request was made but no response received
      return ApiResponse.error(
        res,
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'AI service is not available. Please try again later.'
      );
    } else {
      // Error setting up the request
      return ApiResponse.error(
        res,
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        `Failed to connect to AI service: ${error.message}`
      );
    }
  }
};

/**
 * Analyze tax items
 * POST /api/ai/analysis/tax
 */
const analyzeTax = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/tax', 'POST');
};

/**
 * Analyze balance sheet
 * POST /api/ai/analysis/balance-sheet
 */
const analyzeBalanceSheet = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/balance-sheet', 'POST');
};

/**
 * Check Section 39 eligibility
 * POST /api/ai/analysis/section39
 */
const checkSection39 = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/section39', 'POST');
};

/**
 * Query RAG engine
 * POST /api/ai/analysis/rag
 */
const queryRAG = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/rag', 'POST');
};

/**
 * Perform batch analysis
 * POST /api/ai/analysis/batch
 */
const performBatchAnalysis = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/batch', 'POST');
};

/**
 * Get analysis history
 * GET /api/ai/analysis/history
 */
const getAnalysisHistory = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/history', 'GET');
};

/**
 * Get analysis by ID
 * GET /api/ai/analysis/:analysisId
 */
const getAnalysisById = async (req, res) => {
  const { analysisId } = req.params;
  return proxyToAIService(req, res, `/analysis/${analysisId}`, 'GET');
};

/**
 * Delete analysis
 * DELETE /api/ai/analysis/:analysisId
 */
const deleteAnalysis = async (req, res) => {
  const { analysisId } = req.params;
  return proxyToAIService(req, res, `/analysis/${analysisId}`, 'DELETE');
};

/**
 * Export analysis results
 * POST /api/ai/analysis/:analysisId/export
 */
const exportAnalysisResults = async (req, res) => {
  const { analysisId } = req.params;
  return proxyToAIService(req, res, `/analysis/${analysisId}/export`, 'POST');
};

/**
 * Get analysis statistics
 * GET /api/ai/analysis/stats/summary
 */
const getAnalysisStats = async (req, res) => {
  return proxyToAIService(req, res, '/analysis/stats/summary', 'GET');
};

module.exports = {
  analyzeTax,
  analyzeBalanceSheet,
  checkSection39,
  queryRAG,
  performBatchAnalysis,
  getAnalysisHistory,
  getAnalysisById,
  deleteAnalysis,
  exportAnalysisResults,
  getAnalysisStats,
};

