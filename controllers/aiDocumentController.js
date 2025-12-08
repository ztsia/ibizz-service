const axios = require('axios');
const FormData = require('form-data');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

// Get AI service URL from environment
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';

/**
 * Proxy request to AI service with file upload support
 */
const proxyToAIServiceWithFile = async (req, res, endpoint, method = 'POST') => {
  try {
    const url = `${AI_SERVICE_URL}/api/ai${endpoint}`;
    
    // Prepare headers
    const headers = {};

    // Forward authorization header if present
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    // Prepare request config
    const config = {
      method,
      url,
      headers,
      timeout: 600000, // 10 minutes timeout for document operations
    };

    // Handle file uploads
    if (req.file || req.files) {
      const formData = new FormData();
      
      // Add single file
      if (req.file) {
        formData.append('document', req.file.buffer, {
          filename: req.file.originalname,
          contentType: req.file.mimetype,
        });
      }
      
      // Add multiple files
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((file) => {
          formData.append('documents', file.buffer, {
            filename: file.originalname,
            contentType: file.mimetype,
          });
        });
      }
      
      // Add other form fields
      if (req.body) {
        Object.keys(req.body).forEach((key) => {
          if (key !== 'document' && key !== 'documents') {
            formData.append(key, req.body[key]);
          }
        });
      }
      
      config.data = formData;
      config.headers = {
        ...headers,
        ...formData.getHeaders(),
      };
    } else {
      // Regular JSON request
      headers['Content-Type'] = 'application/json';
      config.headers = headers;
      
      if (['POST', 'PUT', 'PATCH'].includes(method) && req.body) {
        config.data = req.body;
      }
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
 * Proxy SSE stream from AI service
 */
const proxySSEStream = async (req, res, endpoint) => {
  try {
    const url = `${AI_SERVICE_URL}/api/ai${endpoint}`;
    
    // Prepare headers
    const headers = {
      'Accept': 'text/event-stream',
    };

    // Forward authorization header if present
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    // Handle file upload for SSE
    const formData = new FormData();
    
    if (req.file) {
      formData.append('document', req.file.buffer, {
        filename: req.file.originalname,
        contentType: req.file.mimetype,
      });
    }
    
    // Add other form fields
    if (req.body) {
      Object.keys(req.body).forEach((key) => {
        if (key !== 'document') {
          formData.append(key, req.body[key]);
        }
      });
    }

    // Set up SSE response headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.status(200);

    // Make request to AI service with streaming
    const response = await axios({
      method: 'POST',
      url,
      data: formData,
      headers: {
        ...headers,
        ...formData.getHeaders(),
      },
      responseType: 'stream',
      timeout: 600000, // 10 minutes
    });

    // Pipe the stream from AI service to client
    response.data.pipe(res);

    // Handle errors
    response.data.on('error', (error) => {
      console.error('SSE stream error:', error);
      if (!res.headersSent) {
        res.write(`event: error\n`);
        res.write(`data: ${JSON.stringify({
          success: false,
          error: { message: error.message },
          message: 'Stream error occurred'
        })}\n\n`);
        res.end();
      }
    });

  } catch (error) {
    console.error('Error proxying SSE stream:', error.message);
    
    if (!res.headersSent) {
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify({
        success: false,
        error: {
          message: error.message || 'Failed to connect to AI service',
          code: 'STREAM_ERROR'
        },
        message: 'Failed to establish stream connection'
      })}\n\n`);
      res.end();
    }
  }
};

/**
 * Classify document
 * POST /api/ai/documents/classify
 */
const classifyDocument = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/classify', 'POST');
};

/**
 * Classify batch documents
 * POST /api/ai/documents/classify/batch
 */
const classifyBatchDocuments = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/classify/batch', 'POST');
};

/**
 * Extract text from document
 * POST /api/ai/documents/extract
 */
const extractText = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/extract', 'POST');
};

/**
 * Get supported document types
 * GET /api/ai/documents/types
 */
const getSupportedTypes = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/types', 'GET');
};

/**
 * Get document history
 * GET /api/ai/documents/history
 */
const getDocumentHistory = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/history', 'GET');
};

/**
 * Get document by ID
 * GET /api/ai/documents/:documentId
 */
const getDocumentById = async (req, res) => {
  const { documentId } = req.params;
  return proxyToAIServiceWithFile(req, res, `/documents/${documentId}`, 'GET');
};

/**
 * Delete document
 * DELETE /api/ai/documents/:documentId
 */
const deleteDocument = async (req, res) => {
  const { documentId } = req.params;
  return proxyToAIServiceWithFile(req, res, `/documents/${documentId}`, 'DELETE');
};

/**
 * Reprocess document
 * POST /api/ai/documents/:documentId/reprocess
 */
const reprocessDocument = async (req, res) => {
  const { documentId } = req.params;
  return proxyToAIServiceWithFile(req, res, `/documents/${documentId}/reprocess`, 'POST');
};

/**
 * Analyze document
 * POST /api/ai/documents/analyze
 */
const analyzeDocument = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/analyze', 'POST');
};

/**
 * Compare documents
 * POST /api/ai/documents/compare
 */
const compareDocuments = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/compare', 'POST');
};

/**
 * Get document statistics
 * GET /api/ai/documents/stats/summary
 */
const getDocumentStats = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/stats/summary', 'GET');
};

/**
 * Validate document
 * POST /api/ai/documents/validate
 */
const validateDocument = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/validate', 'POST');
};

/**
 * Classify Excel sheets
 * POST /api/ai/documents/classify-excel-sheets
 */
const classifyExcelSheets = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/classify-excel-sheets', 'POST');
};

/**
 * Extract Excel data
 * POST /api/ai/documents/extract-excel-data
 */
const extractExcelData = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/extract-excel-data', 'POST');
};

/**
 * Extract Excel data with SSE streaming
 * POST /api/ai/documents/extract-excel-data-stream
 */
const extractExcelDataStream = async (req, res) => {
  return proxySSEStream(req, res, '/documents/extract-excel-data-stream');
};

/**
 * Extract dividend income data
 * POST /api/ai/documents/extract-dividend-income
 */
const extractDividendIncome = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/extract-dividend-income', 'POST');
};

/**
 * Extract interest income data
 * POST /api/ai/documents/extract-interest-income
 */
const extractInterestIncome = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/extract-interest-income', 'POST');
};

/**
 * Extract rental income data
 * POST /api/ai/documents/extract-rental-income
 */
const extractRentalIncome = async (req, res) => {
  return proxyToAIServiceWithFile(req, res, '/documents/extract-rental-income', 'POST');
};

module.exports = {
  classifyDocument,
  classifyBatchDocuments,
  extractText,
  getSupportedTypes,
  getDocumentHistory,
  getDocumentById,
  deleteDocument,
  reprocessDocument,
  analyzeDocument,
  compareDocuments,
  getDocumentStats,
  validateDocument,
  classifyExcelSheets,
  extractExcelData,
  extractExcelDataStream,
  extractDividendIncome,
  extractInterestIncome,
  extractRentalIncome,
};

