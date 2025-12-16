const express = require('express');
const axios = require('axios');
const FormData = require('form-data');
const multer = require('multer');
const { auth } = require('../middleware/auth');
const ApiResponse = require('../utils/apiResponse');
const DocumentExtractionService = require('../services/documentExtractionService');

const router = express.Router();

// AI Service Configuration
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3002';
const AI_SERVICE_TIMEOUT = parseInt(process.env.AI_SERVICE_TIMEOUT) || 300000; // 5 minutes default

// Configure multer for file uploads (memory storage)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5, // Maximum 5 files
  },
});

/**
 * Proxy middleware to forward requests to AI service
 * All routes require authentication
 * 
 * Security: The auth middleware ensures:
 * - User has valid JWT token
 * - User exists in database (User model)
 * - User is active (isActive === true)
 * Only authenticated, active users can access the AI service
 */
router.use(auth);

/**
 * Helper function to create axios instance with user token
 */
function createAIRequest(req) {
  const token = req.header('Authorization');
  
  return axios.create({
    baseURL: AI_SERVICE_URL,
    timeout: AI_SERVICE_TIMEOUT,
    headers: {
      'Authorization': token, // Forward the user's token to AI service
      'Content-Type': req.headers['content-type'] || 'application/json',
      'X-User-Id': req.user.id, // Add user ID for tracking
      'X-Request-ID': req.headers['x-request-id'] || `req-${Date.now()}`
    }
  });
}

/**
 * Helper function to handle file uploads with FormData
 */
async function handleFileUpload(aiRequest, url, req) {
  const formData = new FormData();
  
  // Copy all fields from req.body
  if (req.body) {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'object' && !Array.isArray(req.body[key])) {
        formData.append(key, JSON.stringify(req.body[key]));
      } else if (Array.isArray(req.body[key])) {
        // Handle arrays
        req.body[key].forEach((item, index) => {
          if (typeof item === 'object') {
            formData.append(`${key}[${index}]`, JSON.stringify(item));
          } else {
            formData.append(`${key}[${index}]`, item);
          }
        });
      } else {
        formData.append(key, req.body[key]);
      }
    });
  }
  
  // Copy files from req.files, using the expected field name based on endpoint
  // AI service expects: 'file' for single uploads, 'files' for batch uploads
  // This normalizes field names from frontend (e.g., 'document') to what AI service expects
  const fieldName = url.includes('/batch') ? 'files' : 'file';
  req.files.forEach((file) => {
    formData.append(fieldName, file.buffer, {
      filename: file.originalname,
      contentType: file.mimetype
    });
  });
  
  // Update headers for form data
  const headers = {
    ...aiRequest.defaults.headers,
    ...formData.getHeaders()
  };
  
  // Remove Content-Type from default headers to let form-data set it
  delete headers['Content-Type'];
  
  return await aiRequest.post(url, formData, { headers });
}

/**
 * Helper function to handle proxy request errors
 */
function handleProxyError(error, res) {
  if (error.response) {
    // AI service returned an error
    return res.status(error.response.status).json(error.response.data);
  } else if (error.request) {
    // Request was made but no response received
    return ApiResponse.error(res, 'AI_SERVICE_UNAVAILABLE', 'AI service is not available');
  } else {
    // Error setting up request
    return ApiResponse.error(res, 'INTERNAL_SERVER_ERROR', error.message);
  }
}

/**
 * Helper function to send success response
 */
function sendSuccessResponse(res, response) {
  return ApiResponse.success(res, response.data.data || response.data, response.data.message);
}

// ============================================================================
// INTENTION ROUTES
// ============================================================================

/**
 * @route POST /api/ai/intention
 * @desc Analyze user intention
 */
router.post('/intention', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/intention', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// CLASSIFICATION ROUTES
// ============================================================================

/**
 * @route POST /api/ai/classification
 * @desc Classify a single document
 */
router.post('/classification', upload.any(), async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    let response;
    
    if (req.files && req.files.length > 0) {
      response = await handleFileUpload(aiRequest, '/api/ai/classification', req);
    } else {
      response = await aiRequest.post('/api/ai/classification', req.body);
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/classification/batch
 * @desc Classify multiple documents
 */
router.post('/classification/batch', upload.any(), async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    let response;
    
    if (req.files && req.files.length > 0) {
      response = await handleFileUpload(aiRequest, '/api/ai/classification/batch', req);
    } else {
      response = await aiRequest.post('/api/ai/classification/batch', req.body);
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// EXTRACTION ROUTES
// ============================================================================

/**
 * @route POST /api/ai/extraction
 * @desc Extract data from a document
 * @body {string} taxFilingId - Tax filing ID (optional, for saving to DocumentExtraction)
 * @body {boolean} saveToDocumentExtraction - Whether to save result to DocumentExtraction (default: true if taxFilingId  provided)
 */
router.post('/extraction', upload.any(), async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    let { taxFilingId } = req.body;
    const userId = req.user?.id || req.user?._id;
    const userIdString = userId ? String(userId) : null;


    
    // Ensure taxFilingId is a string, not an object
    if (taxFilingId && typeof taxFilingId === 'object') {
      taxFilingId = taxFilingId.toString ? taxFilingId.toString() : String(taxFilingId);
    } else if (taxFilingId) {
      taxFilingId = String(taxFilingId);
    }
    
    // Add taxFilingId  to request body for AI service to store in job metadata
    const requestBody = {
      ...req.body,
      useJob: req.body.useJob !== 'false', // Default to using job mode
      taxFilingId: taxFilingId, 
      userId: userIdString // Store in metadata (as string)
    };
    
    let response;
    if (req.files && req.files.length > 0) {
      // Add metadata to form data
      if (taxFilingId) {
        req.body.taxFilingId = taxFilingId;
      }
     
      if (userIdString) {
        req.body.userId = userIdString;
      }
      response = await handleFileUpload(aiRequest, '/api/ai/extraction', req);
    } else {
      response = await aiRequest.post('/api/ai/extraction', requestBody);
    }
    
    // Save to DocumentExtraction if taxFilingId  are provided
    const { saveToDocumentExtraction } = req.body;
    const shouldSave = saveToDocumentExtraction !== false && taxFilingId  && userIdString;
    
    if (shouldSave && response.data) {
      try {
        // Extract the full result (may be nested in response.data.data or response.data)
        const extractionResult = response.data.data || response.data;
        
        // Get file info from request
        const fileInfo = req.files && req.files.length > 0 ? {
          fileName: req.files[0].originalname,
          fileSize: req.files[0].size,
          mimeType: req.files[0].mimetype,
          fileType: req.files[0].mimetype?.split('/')[1] || 'unknown',
          fileFormat: req.files[0].mimetype?.includes('spreadsheet') ? 'excel' : 
                     req.files[0].mimetype?.includes('pdf') ? 'pdf' : 'unknown'
        } : {};
        
        // Save to DocumentExtraction (don't await to avoid blocking response)
        DocumentExtractionService.saveExtractionResultAsync(extractionResult, {
          taxFilingId,
          userId: userIdString,
          fileInfo
        });

        // Dynamically save each document type found in the extraction result
        // This will save to FinancialStatement for financial documents and DocumentExtraction for others
        // Also creates notifications for each saved document type
        const DocumentTypeSaveService = require('../services/documentTypeSaveService');
        DocumentTypeSaveService.saveByDocumentTypes(extractionResult, {
          taxFilingId,
          userId: userIdString,
          fileInfo
        }).catch(error => {
          // Log error but don't fail the request
          // eslint-disable-next-line no-console
          console.error('Error saving document types dynamically:', error);
        });
      } catch (saveError) {
        // Error already logged in service, just continue
        // Don't fail the request if save fails - log error and continue
        // eslint-disable-next-line no-console
        console.error('Error in save process:', saveError);
      }
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/extraction/job/:jobId
 * @desc Get extraction job status
 */
router.get('/extraction/job/:jobId', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get(`/api/ai/extraction/job/${req.params.jobId}`, {
      params: req.query
    });
    
    // Transform AI engine response to match frontend expectations
    if (response.data && response.data.data) {
      const job = response.data.data;
      const transformedJob = {
        jobId: job.jobId,
        status: job.status,
        fileName: job.fileName,
        fileSize: job.fileSize || 0,
        mimeType: job.fileType || 'unknown',
        progress: job.progress || 0,
        progressMessage: job.status === 'processing' ? 'Processing...' : 
                        job.status === 'pending' ? 'Pending...' : 
                        job.status === 'completed' ? 'Completed' : 
                        job.status === 'failed' ? 'Failed' : 'Unknown',
        extractionResult: job.result || null,
        error: job.error || null,
        taxFilingId: job.metadata?.taxFilingId,
        createdAt: job.startedAt || new Date().toISOString(),
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        duration: job.processingTime,
        totalItems: job.totalItems,
        processedItems: job.processedItems,
        items: job.items || []
      };
      
      return ApiResponse.success(res, transformedJob, response.data.message || 'Job retrieved successfully');
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/extraction/jobs
 * @desc Get user's extraction jobs
 */
router.get('/extraction/jobs', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/extraction/jobs', {
      params: req.query
    });
    
    // Transform AI engine response: jobs -> items to match frontend expectations
    if (response.data && response.data.data) {
      const aiData = response.data.data;
      if (aiData.jobs && Array.isArray(aiData.jobs)) {
        // Map jobs to items format expected by frontend
        const items = aiData.jobs.map(job => ({
          jobId: job.jobId,
          status: job.status,
          fileName: job.fileName,
          fileSize: job.fileSize || 0,
          mimeType: job.fileType || 'unknown',
          progress: job.progress || 0,
          progressMessage: job.status === 'processing' ? 'Processing...' : 
                          job.status === 'pending' ? 'Pending...' : 
                          job.status === 'completed' ? 'Completed' : 
                          job.status === 'failed' ? 'Failed' : 'Unknown',
          processedItems: job.processedItems || 0,
          totalItems: job.totalItems || 0,
          items: job.items || [],
          extractionResult: job.result || null,
          error: job.error || null,
          taxFilingId: job.metadata?.taxFilingId,
          createdAt: job.startedAt || new Date().toISOString(),
          startedAt: job.startedAt,
          completedAt: job.completedAt,
          duration: job.processingTime
        }));
        
        // ApiResponse.success puts data into 'items' field, so pass array directly
        // Use meta parameter for total count if needed
        return ApiResponse.success(
          res, 
          items, 
          response.data.message || 'Jobs retrieved successfully',
          200,
          { total: items.length }
        );
      }
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/documents/extraction-jobs/tax-filing/:taxFilingId/active
 * @desc Get active extraction job by tax filing ID
 */
router.get('/documents/extraction-jobs/tax-filing/:taxFilingId/active', async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const userId = req.user?.id || req.user?._id;
    const authToken = req.header('Authorization');
    
    // Use DocumentExtractionService to get active job
    const result = await DocumentExtractionService.getActiveJobByTaxFilingId(taxFilingId, userId, authToken);
    
    if (result) {
      return ApiResponse.success(res, {
        hasActiveJob: true,
        job: result
      }, 'Active job found');
    } else {
      return ApiResponse.success(res, {
        hasActiveJob: false,
        job: null
      }, 'No active job found');
    }
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/documents/extraction-jobs/tax-filing/:taxFilingId/cancel
 * @desc Cancel active extraction job by tax filing ID
 */
router.post('/documents/extraction-jobs/tax-filing/:taxFilingId/cancel', async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const userId = req.user?.id || req.user?._id;
    
    // Use DocumentExtractionService to cancel job
    const authToken = req.header('Authorization');
    const result = await DocumentExtractionService.cancelJobByTaxFilingId(taxFilingId, userId, authToken);
    
    if (result) {
      return ApiResponse.success(res, {
        cancelled: true,
        message: 'Job cancelled successfully'
      }, 'Job cancelled');
    } else {
      return ApiResponse.success(res, {
        cancelled: false,
        message: 'No active job found to cancel'
      }, 'No job to cancel');
    }
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/documents/extraction-jobs/:jobId/stream
 * @desc Stream extraction job progress via SSE
 */
router.get('/documents/extraction-jobs/:jobId/stream', async (req, res) => {
  try {
    const { jobId } = req.params;
    const userId = req.user?.id || req.user?._id;
    
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    
    // Stream job progress
    const authToken = req.header('Authorization');
    await DocumentExtractionService.streamJobProgress(jobId, userId, (event, data) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }, authToken);
    
    // Send completion event
    res.write(`event: complete\n`);
    res.write(`data: ${JSON.stringify({ message: 'Stream completed' })}\n\n`);
    res.end();
  } catch (error) {
    if (!res.headersSent) {
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify({ error: { message: error.message } })}\n\n`);
      res.end();
    }
  }
});
    
// ============================================================================
// RAG ROUTES
// ============================================================================

/**
 * @route POST /api/ai/rag/search
 * @desc Perform RAG search
 */
router.post('/rag/search', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/rag/search', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// CHAT ROUTES
// ============================================================================

/**
 * @route POST /api/ai/chat
 * @desc Chat with AI (intention-aware)
 * Supports SSE streaming when stream: true in request body
 */
router.post('/chat', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const { stream } = req.body;

    // Handle SSE streaming
    if (stream === true) {
      // Set SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering for nginx

      try {
        // Forward streaming request to AI service
        const response = await aiRequest.post('/api/ai/chat', req.body, {
          responseType: 'stream',
          headers: {
            ...aiRequest.defaults.headers,
            'Accept': 'text/event-stream',
          }
        });

        // Pipe the stream directly to client
        response.data.pipe(res);

        // Handle stream errors
        response.data.on('error', (error) => {
          if (!res.headersSent) {
            res.write(`data: ${JSON.stringify({ error: error.message, isComplete: true })}\n\n`);
          }
          if (!res.writableEnded) {
            res.end();
          }
        });

        // Handle client disconnect
        req.on('close', () => {
          if (response.data && !response.data.destroyed) {
            response.data.destroy();
          }
        });
      } catch (streamError) {
        // Stream setup error
        if (!res.headersSent) {
          res.write(`data: ${JSON.stringify({ error: streamError.message, isComplete: true })}\n\n`);
        }
        if (!res.writableEnded) {
          res.end();
        }
      }
      return;
    }

    // Regular non-streaming response
    const response = await aiRequest.post('/api/ai/chat', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// USAGE ROUTES
// ============================================================================

/**
 * @route GET /api/ai/usage/stats
 * @desc Get AI usage statistics
 */
router.get('/usage/stats', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/usage/stats', {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/usage/records
 * @desc Get AI usage records
 */
router.get('/usage/records', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/usage/records', {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/usage/logs
 * @desc Get application logs
 */
router.get('/usage/logs', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/usage/logs', {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/usage/logs/errors
 * @desc Get error logs
 */
router.get('/usage/logs/errors', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/usage/logs/errors', {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// PROMPT ROUTES
// ============================================================================

/**
 * @route GET /api/ai/prompts
 * @desc Get all prompts
 */
router.get('/prompts', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/prompts', {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/prompts/stats
 * @desc Get prompt statistics
 */
router.get('/prompts/stats', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get('/api/ai/prompts/stats', {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/prompts/initialize
 * @desc Initialize default prompts
 */
router.post('/prompts/initialize', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/prompts/initialize', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/prompts/cache/clear
 * @desc Clear prompt cache
 */
router.post('/prompts/cache/clear', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/prompts/cache/clear', req.body, {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/prompts/:key
 * @desc Get specific prompt by key
 */
router.get('/prompts/:key', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.get(`/api/ai/prompts/${req.params.key}`, {
      params: req.query
    });
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/prompts/:key
 * @desc Create or update a prompt
 */
router.post('/prompts/:key', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post(`/api/ai/prompts/${req.params.key}`, req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route DELETE /api/ai/prompts/:key
 * @desc Deprecate a prompt (soft delete)
 */
router.delete('/prompts/:key', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.delete(`/api/ai/prompts/${req.params.key}`);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// BALANCE SHEET REVIEW ROUTES
// ============================================================================

/**
 * @route POST /api/ai/balance-sheet/review
 * @desc Review balance sheet for balance verification and suggestions
 */
router.post('/balance-sheet/review', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/balance-sheet/review', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// EXTRACTION MODEL UPDATE ROUTES
// ============================================================================

const IncomeStatement = require('../models/IncomeStatement');
const BalanceSheet = require('../models/BalanceSheet');
const ManufacturingAccount = require('../models/ManufacturingAccount');

/**
 * @route POST /api/ai/extraction/income-statement
 * @desc Create or update Income Statement extraction record (upsert)
 */
router.post('/extraction/income-statement', async (req, res) => {
  try {
    const { taxFilingId, yearOfAssessment, profitAndLoss, companyName, taxFileNumber, basisPeriod } = req.body;

    if (!taxFilingId) {
      return ApiResponse.error(res, 'taxFilingId is required', 400);
    }

    // Find existing record by taxFilingId and yearOfAssessment
    const existing = await IncomeStatement.findOne({
      taxFilingId,
      yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString()
    }).sort({ createdAt: -1 });

    let incomeStatement;
    if (existing) {
      // Update existing
      if (profitAndLoss) {
        existing.profitAndLoss = {
          ...existing.profitAndLoss,
          ...profitAndLoss,
        };
      }
      if (companyName) existing.companyName = companyName;
      if (taxFileNumber) existing.taxFileNumber = taxFileNumber;
      if (yearOfAssessment) existing.yearOfAssessment = yearOfAssessment;
      if (basisPeriod) existing.basisPeriod = basisPeriod;
      existing.calculateTotals();
      incomeStatement = await existing.save();
    } else {
      // Create new
      incomeStatement = new IncomeStatement({
        taxFilingId,
        companyName,
        taxFileNumber,
        yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString(),
        basisPeriod,
        profitAndLoss: profitAndLoss || {},
        status: 'draft'
      });
      incomeStatement.calculateTotals();
      incomeStatement = await incomeStatement.save();
    }

    return ApiResponse.success(res, incomeStatement, 'Income Statement saved successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message || 'Failed to save Income Statement', 500);
  }
});

/**
 * @route PUT /api/ai/extraction/income-statement/:id
 * @desc Update Income Statement extraction record
 */
router.put('/extraction/income-statement/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const incomeStatement = await IncomeStatement.findById(id);
    if (!incomeStatement) {
      return ApiResponse.error(res, 'Income Statement not found', 404);
    }

    // Update profit and loss data
    if (updateData.profitAndLoss) {
      incomeStatement.profitAndLoss = {
        ...incomeStatement.profitAndLoss,
        ...updateData.profitAndLoss,
      };
    }

    // Update company information
    if (updateData.companyName) incomeStatement.companyName = updateData.companyName;
    if (updateData.taxFileNumber) incomeStatement.taxFileNumber = updateData.taxFileNumber;
    if (updateData.yearOfAssessment) incomeStatement.yearOfAssessment = updateData.yearOfAssessment;
    if (updateData.basisPeriod) incomeStatement.basisPeriod = updateData.basisPeriod;

    // Recalculate totals
    incomeStatement.calculateTotals();
    
    await incomeStatement.save();

    return ApiResponse.success(res, incomeStatement, 'Income Statement updated successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message || 'Failed to update Income Statement', 500);
  }
});

/**
 * @route POST /api/ai/extraction/balance-sheet
 * @desc Create or update Balance Sheet extraction record (upsert)
 */
router.post('/extraction/balance-sheet', async (req, res) => {
  try {
    const { taxFilingId, yearOfAssessment, balanceSheet, companyName, taxFileNumber, basisPeriod } = req.body;

    if (!taxFilingId) {
      return ApiResponse.error(res, 'taxFilingId is required', 400);
    }

    // Find existing record by taxFilingId and yearOfAssessment
    const existing = await BalanceSheet.findOne({
      taxFilingId,
      yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString()
    }).sort({ createdAt: -1 });

    let balanceSheetRecord;
    if (existing) {
      // Update existing
      if (balanceSheet) {
        existing.balanceSheet = {
          ...existing.balanceSheet,
          ...balanceSheet,
        };
      }
      if (companyName) existing.companyName = companyName;
      if (taxFileNumber) existing.taxFileNumber = taxFileNumber;
      if (yearOfAssessment) existing.yearOfAssessment = yearOfAssessment;
      if (basisPeriod) existing.basisPeriod = basisPeriod;
      existing.calculateTotals();
      balanceSheetRecord = await existing.save();
    } else {
      // Create new
      balanceSheetRecord = new BalanceSheet({
        taxFilingId,
        companyName,
        taxFileNumber,
        yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString(),
        basisPeriod,
        balanceSheet: balanceSheet || {},
        status: 'draft'
      });
      balanceSheetRecord.calculateTotals();
      balanceSheetRecord = await balanceSheetRecord.save();
    }

    return ApiResponse.success(res, balanceSheetRecord, 'Balance Sheet saved successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message || 'Failed to save Balance Sheet', 500);
  }
});

/**
 * @route PUT /api/ai/extraction/balance-sheet/:id
 * @desc Update Balance Sheet extraction record
 */
router.put('/extraction/balance-sheet/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const balanceSheet = await BalanceSheet.findById(id);
    if (!balanceSheet) {
      return ApiResponse.error(res, 'Balance Sheet not found', 404);
    }

    // Update balance sheet data
    if (updateData.balanceSheet) {
      balanceSheet.balanceSheet = {
        ...balanceSheet.balanceSheet,
        ...updateData.balanceSheet,
      };
    }

    // Update company information
    if (updateData.companyName) balanceSheet.companyName = updateData.companyName;
    if (updateData.taxFileNumber) balanceSheet.taxFileNumber = updateData.taxFileNumber;
    if (updateData.yearOfAssessment) balanceSheet.yearOfAssessment = updateData.yearOfAssessment;
    if (updateData.basisPeriod) balanceSheet.basisPeriod = updateData.basisPeriod;

    // Recalculate totals
    balanceSheet.calculateTotals();
    
    await balanceSheet.save();

    return ApiResponse.success(res, balanceSheet, 'Balance Sheet updated successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message || 'Failed to update Balance Sheet', 500);
  }
});

/**
 * @route POST /api/ai/extraction/manufacturing-account
 * @desc Create or update Manufacturing Account extraction record (upsert)
 */
router.post('/extraction/manufacturing-account', async (req, res) => {
  try {
    const { taxFilingId, yearOfAssessment, manufacturingAccount, companyName, taxFileNumber, basisPeriod } = req.body;

    if (!taxFilingId) {
      return ApiResponse.error(res, 'taxFilingId is required', 400);
    }

    // Find existing record by taxFilingId and yearOfAssessment
    const existing = await ManufacturingAccount.findOne({
      taxFilingId,
      yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString()
    }).sort({ createdAt: -1 });

    let manufacturingAccountRecord;
    if (existing) {
      // Update existing
      if (manufacturingAccount) {
        existing.manufacturingAccount = {
          ...existing.manufacturingAccount,
          ...manufacturingAccount,
        };
      }
      if (companyName) existing.companyName = companyName;
      if (taxFileNumber) existing.taxFileNumber = taxFileNumber;
      if (yearOfAssessment) existing.yearOfAssessment = yearOfAssessment;
      if (basisPeriod) existing.basisPeriod = basisPeriod;
      existing.calculateTotals();
      manufacturingAccountRecord = await existing.save();
    } else {
      // Create new
      manufacturingAccountRecord = new ManufacturingAccount({
        taxFilingId,
        companyName,
        taxFileNumber,
        yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString(),
        basisPeriod,
        manufacturingAccount: manufacturingAccount || {},
        status: 'draft'
      });
      manufacturingAccountRecord.calculateTotals();
      manufacturingAccountRecord = await manufacturingAccountRecord.save();
    }

    return ApiResponse.success(res, manufacturingAccountRecord, 'Manufacturing Account saved successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message || 'Failed to save Manufacturing Account', 500);
  }
});

/**
 * @route PUT /api/ai/extraction/manufacturing-account/:id
 * @desc Update Manufacturing Account extraction record
 */
router.put('/extraction/manufacturing-account/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const manufacturingAccount = await ManufacturingAccount.findById(id);
    if (!manufacturingAccount) {
      return ApiResponse.error(res, 'Manufacturing Account not found', 404);
    }

    // Update manufacturing account data
    if (updateData.manufacturingAccount) {
      manufacturingAccount.manufacturingAccount = {
        ...manufacturingAccount.manufacturingAccount,
        ...updateData.manufacturingAccount,
      };
    }

    // Update company information
    if (updateData.companyName) manufacturingAccount.companyName = updateData.companyName;
    if (updateData.taxFileNumber) manufacturingAccount.taxFileNumber = updateData.taxFileNumber;
    if (updateData.yearOfAssessment) manufacturingAccount.yearOfAssessment = updateData.yearOfAssessment;
    if (updateData.basisPeriod) manufacturingAccount.basisPeriod = updateData.basisPeriod;

    // Recalculate totals
    manufacturingAccount.calculateTotals();
    
    await manufacturingAccount.save();

    return ApiResponse.success(res, manufacturingAccount, 'Manufacturing Account updated successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message || 'Failed to update Manufacturing Account', 500);
  }
});

module.exports = router;
