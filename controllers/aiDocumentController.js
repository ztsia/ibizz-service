const axios = require('axios');
const FormData = require('form-data');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');
const DocumentExtractionJobService = require('../services/documentExtractionJobService');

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
        // Validate file buffer is present and not empty
        if (!req.file.buffer || req.file.buffer.length === 0) {
          console.error('File buffer is empty or missing:', {
            fileName: req.file.originalname,
            hasBuffer: !!req.file.buffer,
            bufferLength: req.file.buffer?.length || 0,
            fileSize: req.file.size
          });
          return ApiResponse.error(
            res,
            ERROR_CODES.BAD_REQUEST,
            'File buffer is empty or corrupted. Please re-upload the file.'
          );
        }

        // Log file info for debugging
        console.log('Forwarding file to AI service:', {
          fileName: req.file.originalname,
          fileSize: req.file.size,
          bufferLength: req.file.buffer.length,
          mimetype: req.file.mimetype,
          endpoint
        });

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
 * Extract text from document (background job)
 * POST /api/ai/documents/extract
 * Creates a background job and returns immediately
 */
const extractText = async (req, res) => {
  try {
    // Validate file is present
    if (!req.file) {
      return ApiResponse.error(
        res,
        ERROR_CODES.BAD_REQUEST,
        'Document file is required'
      );
    }

    // Get user ID from request (set by auth middleware)
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    // Extract metadata from request body
    const { clientId, taxFilingId, ...otherMetadata } = req.body;

    // Include authorization header in metadata for background processing
    const requestMetadata = {
      ...otherMetadata,
      authorization: req.headers.authorization
    };

    // Create extraction job (this will process in background)
    const job = await DocumentExtractionJobService.createJob({
      file: req.file,
      clientId,
      taxFilingId,
      requestMetadata
    }, userId);

    // Return success immediately with job information
    return ApiResponse.success(
      res,
      {
        jobId: job._id,
        status: job.status,
        fileName: job.fileName,
        message: 'Document extraction job created successfully. You will be notified when processing is complete.'
      },
      'Extraction job created successfully'
    );
  } catch (error) {
    console.error('Error creating extraction job:', error);
    return ApiResponse.error(
      res,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      error.message || 'Failed to create extraction job'
    );
  }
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

/**
 * Get extraction job by ID
 * GET /api/ai/documents/extraction-jobs/:jobId
 */
const getExtractionJob = async (req, res) => {
  try {
    const { jobId } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    const job = await DocumentExtractionJobService.getJobById(jobId, userId);

    return ApiResponse.success(
      res,
      {
        jobId: job._id,
        status: job.status,
        fileName: job.fileName,
        fileSize: job.fileSize,
        mimeType: job.mimeType,
        progress: job.progress,
        progressMessage: job.progressMessage,
        extractionResult: job.extractionResult,
        resultMetadata: job.resultMetadata,
        error: job.error,
        taxFilingId: job.taxFilingId?.toString(),
        clientId: job.clientId?.toString(),
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        resultStoredAt: job.resultStoredAt,
        duration: job.duration
      },
      'Job retrieved successfully'
    );
  } catch (error) {
    console.error('Error getting extraction job:', error);
    return ApiResponse.error(
      res,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      error.message || 'Failed to get extraction job'
    );
  }
};

/**
 * Get user's extraction jobs
 * GET /api/ai/documents/extraction-jobs
 */
const getExtractionJobs = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    const { status, limit = 50, skip = 0, taxFilingId } = req.query;

    const jobs = await DocumentExtractionJobService.getUserJobs(userId, {
      status,
      limit: parseInt(limit),
      skip: parseInt(skip),
      taxFilingId: taxFilingId || undefined
    });

    return ApiResponse.success(
      res,
      jobs.map(job => ({
        jobId: job._id,
        status: job.status,
        fileName: job.fileName,
        fileSize: job.fileSize,
        progress: job.progress,
        progressMessage: job.progressMessage,
        extractionResult: job.extractionResult,
        resultMetadata: job.resultMetadata,
        error: job.error,
        taxFilingId: job.taxFilingId?.toString(),
        clientId: job.clientId?.toString(),
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        resultStoredAt: job.resultStoredAt
      })),
      'Jobs retrieved successfully'
    );
  } catch (error) {
    console.error('Error getting extraction jobs:', error);
    return ApiResponse.error(
      res,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      error.message || 'Failed to get extraction jobs'
    );
  }
};

/**
 * Cancel extraction job
 * POST /api/ai/documents/extraction-jobs/:jobId/cancel
 */
const cancelExtractionJob = async (req, res) => {
  try {
    const { jobId } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    const job = await DocumentExtractionJobService.cancelJob(jobId, userId);

    return ApiResponse.success(
      res,
      {
        jobId: job._id,
        status: job.status,
        message: 'Job cancelled successfully'
      },
      'Job cancelled successfully'
    );
  } catch (error) {
    console.error('Error cancelling extraction job:', error);
    return ApiResponse.error(
      res,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      error.message || 'Failed to cancel extraction job'
    );
  }
};

/**
 * Get active extraction job by tax filing ID
 * GET /api/ai/documents/extraction-jobs/tax-filing/:taxFilingId/active
 */
const getActiveJobByTaxFilingId = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    const job = await DocumentExtractionJobService.getActiveJobByTaxFilingId(taxFilingId, userId);

    if (!job) {
      return ApiResponse.success(
        res,
        { hasActiveJob: false, job: null },
        'No active job found'
      );
    }

    return ApiResponse.success(
      res,
      {
        hasActiveJob: true,
        job: {
          jobId: job._id,
          status: job.status,
          fileName: job.fileName,
          fileSize: job.fileSize,
          progress: job.progress,
          progressMessage: job.progressMessage,
          createdAt: job.createdAt,
          startedAt: job.startedAt
        }
      },
      'Active job found'
    );
  } catch (error) {
    console.error('Error getting active job:', error);
    return ApiResponse.error(
      res,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      error.message || 'Failed to get active job'
    );
  }
};

/**
 * Cancel active extraction job by tax filing ID
 * POST /api/ai/documents/extraction-jobs/tax-filing/:taxFilingId/cancel
 */
const cancelJobByTaxFilingId = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    const job = await DocumentExtractionJobService.cancelJobByTaxFilingId(taxFilingId, userId);

    if (!job) {
      return ApiResponse.success(
        res,
        { cancelled: false, message: 'No active job to cancel' },
        'No active job found'
      );
    }

    return ApiResponse.success(
      res,
      {
        cancelled: true,
        jobId: job._id,
        status: job.status,
        message: 'Job cancelled successfully'
      },
      'Job cancelled successfully'
    );
  } catch (error) {
    console.error('Error cancelling job by tax filing ID:', error);
    return ApiResponse.error(
      res,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      error.message || 'Failed to cancel job'
    );
  }
};

/**
 * Stream extraction job progress via SSE
 * GET /api/ai/documents/extraction-jobs/:jobId/stream
 */
const streamJobProgress = async (req, res) => {
  try {
    const { jobId } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return ApiResponse.error(
        res,
        ERROR_CODES.UNAUTHORIZED,
        'User authentication required'
      );
    }

    // Verify job exists and user has access
    const job = await DocumentExtractionJobService.getJobById(jobId, userId);

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.status(200);

    // Send initial connection message
    res.write(`event: connected\n`);
    res.write(`data: ${JSON.stringify({
      message: 'Connected to extraction job stream',
      jobId: job._id.toString(),
      fileName: job.fileName
    })}\n\n`);

    // Poll for job updates
    const pollInterval = setInterval(async () => {
      try {
        const updatedJob = await DocumentExtractionJobService.getJobById(jobId, userId);

        // Send progress update
        res.write(`event: progress\n`);
        res.write(`data: ${JSON.stringify({
          jobId: updatedJob._id.toString(),
          status: updatedJob.status,
          progress: updatedJob.progress,
          progressMessage: updatedJob.progressMessage,
          startedAt: updatedJob.startedAt,
          completedAt: updatedJob.completedAt
        })}\n\n`);

        // If job is completed or failed, send final event and close
        if (updatedJob.status === 'completed') {
          res.write(`event: complete\n`);
          res.write(`data: ${JSON.stringify({
            success: true,
            jobId: updatedJob._id.toString(),
            status: updatedJob.status,
            extractionResult: updatedJob.extractionResult,
            message: 'Extraction completed successfully'
          })}\n\n`);
          clearInterval(pollInterval);
          res.end();
        } else if (updatedJob.status === 'failed' || updatedJob.status === 'cancelled') {
          res.write(`event: ${updatedJob.status}\n`);
          res.write(`data: ${JSON.stringify({
            success: false,
            jobId: updatedJob._id.toString(),
            status: updatedJob.status,
            error: updatedJob.error,
            message: updatedJob.status === 'cancelled' 
              ? 'Job cancelled' 
              : 'Extraction failed'
          })}\n\n`);
          clearInterval(pollInterval);
          res.end();
        }
      } catch (error) {
        console.error('Error polling job status:', error);
        res.write(`event: error\n`);
        res.write(`data: ${JSON.stringify({
          success: false,
          error: { message: error.message },
          message: 'Error checking job status'
        })}\n\n`);
        clearInterval(pollInterval);
        res.end();
      }
    }, 1000); // Poll every second

    // Clean up on client disconnect
    req.on('close', () => {
      clearInterval(pollInterval);
      res.end();
    });
  } catch (error) {
    console.error('Error streaming job progress:', error);
    
    if (!res.headersSent) {
      return ApiResponse.error(
        res,
        ERROR_CODES.INTERNAL_SERVER_ERROR,
        error.message || 'Failed to stream job progress'
      );
    }

    try {
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify({
        success: false,
        error: { message: error.message },
        message: 'Failed to stream job progress'
      })}\n\n`);
      res.end();
    } catch (e) {
      // Connection already closed
    }
  }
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
  getExtractionJob,
  getExtractionJobs,
  cancelExtractionJob,
  getActiveJobByTaxFilingId,
  cancelJobByTaxFilingId,
  streamJobProgress,
};

