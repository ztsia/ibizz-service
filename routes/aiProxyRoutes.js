const express = require('express');
const axios = require('axios');
const FormData = require('form-data');
const multer = require('multer');
const { auth } = require('../middleware/auth');
const ApiResponse = require('../utils/apiResponse');
const DocumentExtractionService = require('../services/documentExtractionService');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

const router = express.Router();

// AI Service Configuration
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';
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

// ============================================================================
// WEBHOOK ROUTE (NO AUTH REQUIRED - called by AI service)
// ============================================================================

/**
 * @route POST /api/ai/extraction/webhook
 * @desc Webhook endpoint for AI service to notify when extraction completes
 * @body {string} jobId - Extraction job ID
 * @body {string} status - Job status (completed, failed)
 * @body {Object} result - Extraction result (if completed)
 * @body {Object} error - Error details (if failed)
 * @body {string} taxFilingId - Tax filing ID
 * @body {string} userId - User ID
 * @body {Object} fileInfo - File information
 * 
 * NOTE: This route is defined BEFORE the auth middleware so it bypasses authentication
 */
router.post('/extraction/webhook', async (req, res) => {
  logger?.info('Webhook endpoint called', { 
    path: req.path, 
    originalUrl: req.originalUrl,
    hasAuth: !!req.header('Authorization')
  });
  
  try {
    const { jobId, status, result, error, taxFilingId, userId, fileInfo, progress, progressMessage, processedItems, totalItems } = req.body;
    
    // Validate required fields
    if (!jobId || !status) {
      return res.status(400).json({
        success: false,
        message: 'jobId and status are required'
      });
    }
    
    // Validate userId is present (required for proper user filtering)
    if (!userId) {
      logger?.warn('Webhook: Missing userId in request body', {
        jobId,
        status,
        taxFilingId,
        body: Object.keys(req.body)
      });
      // Don't fail the webhook, but log the warning
    }
    
    // Return success immediately to prevent client timeout
    // All processing will happen in the background
    res.status(200).json({
      success: true,
      message: 'Webhook received and processing in background'
    });
    
    // Process everything in the background (don't await - let it run async)
    setImmediate(async () => {
      try {
        // Import job event emitter
        const jobEventEmitter = require('../services/jobEventEmitter');
        
        // Only process if job is completed and has result
        if (status === 'completed' && result && taxFilingId && userId) {
          try {
            // Send "Merging results..." progress update
            // Ensure userId is always included for proper user filtering
            const userIdForBroadcast = userId ? String(userId) : null;
            if (!userIdForBroadcast) {
              logger?.warn('Webhook: Broadcasting merging update without userId', {
                jobId,
                taxFilingId
              });
            }
            
            logger?.debug('Webhook: Broadcasting merging progress update', {
              jobId,
              taxFilingId,
              userId: userIdForBroadcast,
              clientCount: jobEventEmitter.getClientCount()
            });
            
            jobEventEmitter.broadcastJobUpdate({
              jobId,
              taxFilingId,
              userId: userIdForBroadcast, // CRITICAL: Always include userId to filter by user
              status: 'processing',
              data: {
                jobId,
                status: 'processing',
                progress: 95,
                progressMessage: 'Merging extraction results...',
                processedItems: processedItems || totalItems || 0,
                totalItems: totalItems || 0,
                fileName: fileInfo?.fileName,
                taxFilingId: taxFilingId || null,
                createdAt: new Date().toISOString(),
              }
            });


            // Save to DocumentExtraction
            await DocumentExtractionService.saveExtractionResultAsync(result, {
              taxFilingId,
              userId,
              fileInfo: fileInfo || {},
              extractionJobId: jobId
            });

            // Send "Saving to database..." progress update
            // userIdForBroadcast already set above, reuse it
            logger?.debug('Webhook: Broadcasting saving progress update', {
              jobId,
              taxFilingId,
              userId: userIdForBroadcast,
              clientCount: jobEventEmitter.getClientCount()
            });
            
            jobEventEmitter.broadcastJobUpdate({
              jobId,
              taxFilingId,
              userId: userIdForBroadcast, // CRITICAL: Always include userId to filter by user
              status: 'processing',
              data: {
                jobId,
                status: 'processing',
                progress: 98,
                progressMessage: 'Saving to database...',
                processedItems: processedItems || totalItems || 0,
                totalItems: totalItems || 0,
                fileName: fileInfo?.fileName,
                taxFilingId: taxFilingId || null,
                createdAt: new Date().toISOString(),
              }
            });

            // Small delay to ensure the update is sent and visible
            // Give the stream time to flush the previous message
            await new Promise(resolve => setTimeout(resolve, 300));

            // Dynamically save each document type
            const DocumentTypeSaveService = require('../services/documentTypeSaveService');
            await DocumentTypeSaveService.saveByDocumentTypes(result, {
              taxFilingId,
              userId,
              fileInfo: fileInfo || {}
            });
            
            logger?.info('Webhook: Extraction result saved successfully', {
              jobId,
              taxFilingId,
              userId
            });
          } catch (saveError) {
            logger?.error('Webhook: Error saving extraction result', {
              jobId,
              taxFilingId,
              userId,
              error: saveError.message,
              stack: saveError.stack
            });
            // Don't fail the webhook - log and continue
          }
        } else if (status === 'failed') {
          logger?.warn('Webhook: Extraction job failed', {
            jobId,
            taxFilingId,
            userId,
            error: error?.message || 'Unknown error'
          });
        }
        
        // Emit job update event to all connected clients (real-time push)
        // This happens for ALL webhook calls (progress, completed, failed, started)
        // For completed jobs, delay the final update to ensure intermediate updates are visible
        if (status === 'completed') {
          // Wait a bit to ensure merging/saving updates are sent and visible
          // Give the stream time to flush previous messages
          await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        try {
          // Calculate progress percentage if not provided
          let calculatedProgress = progress;
          if (calculatedProgress === undefined || calculatedProgress === null) {
            if (status === 'completed') {
              calculatedProgress = 100;
            } else if (status === 'failed' || status === 'cancelled') {
              calculatedProgress = totalItems > 0 && processedItems > 0 
                ? Math.round((processedItems / totalItems) * 100)
                : 0;
            } else if (totalItems > 0 && processedItems !== undefined) {
              calculatedProgress = Math.round((processedItems / totalItems) * 100);
            } else {
              calculatedProgress = 0;
            }
          }
          
          logger?.debug('Webhook: Broadcasting final job update', {
            jobId,
            status,
            progress: calculatedProgress,
            userId: userId,
            clientCount: jobEventEmitter.getClientCount()
          });
          
          // Ensure userId is always included for proper user filtering
          const userIdForBroadcast = userId ? String(userId) : null;
          if (!userIdForBroadcast) {
            logger?.warn('Webhook: Broadcasting without userId - update will be sent to all clients', {
              jobId,
              taxFilingId,
              status
            });
          }
          
          jobEventEmitter.broadcastJobUpdate({
            jobId,
            taxFilingId,
            userId: userIdForBroadcast, // CRITICAL: Always include userId to filter by user
            status,
            data: {
              jobId,
              status,
              progress: calculatedProgress,
              progressMessage: progressMessage || (status === 'completed' ? 'Completed' : status === 'failed' ? 'Failed' : 'Processing...'),
              processedItems: processedItems || 0,
              totalItems: totalItems || 0,
              fileName: fileInfo?.fileName,
              fileSize: fileInfo?.fileSize,
              fileType: fileInfo?.fileType,
              extractionResult: result,
              error: error ? { message: error.message || error } : null,
              completedAt: status === 'completed' || status === 'failed' ? new Date().toISOString() : null,
              createdAt: new Date().toISOString(), // Always include timestamp
              taxFilingId: taxFilingId || null,
              processingTime: req.body.processingTime,
            }
          });
          
          logger?.debug('Webhook: Job update broadcasted to clients', {
            jobId,
            status,
            progress: calculatedProgress,
            progressMessage: progressMessage || (status === 'completed' ? 'Completed' : status === 'failed' ? 'Failed' : 'Processing...'),
            updateType: req.body.updateType || 'progress',
            clientCount: jobEventEmitter.getClientCount(),
            taxFilingId: taxFilingId || null
          });
        } catch (emitError) {
          logger?.warn('Webhook: Error broadcasting job update', {
            jobId,
            error: emitError.message
          });
          // Don't fail webhook if broadcast fails
        }
      } catch (backgroundError) {
        logger?.error('Webhook: Error in background processing', {
          jobId,
          error: backgroundError.message,
          stack: backgroundError.stack
        });
      }
    });
  } catch (error) {
    logger?.error('Webhook: Error processing webhook', {
      error: error.message,
      stack: error.stack
    });
    
    // Still return success to prevent webhook retries
    return res.status(200).json({
      success: false,
      message: 'Webhook received but processing failed',
      error: error.message
    });
  }
});

/**
 * Proxy middleware to forward requests to AI service
 * All routes require authentication EXCEPT webhook endpoints (which are defined above)
 * 
 * Security: The auth middleware ensures:
 * - User has valid JWT token
 * - User exists in database (User model)
 * - User is active (isActive === true)
 * Only authenticated, active users can access the AI service
 */
// Apply auth to all routes EXCEPT webhook
// IMPORTANT: This middleware runs BEFORE route handlers
// So we must check the path to skip auth for webhook
router.use((req, res, next) => {
  // Get all possible path representations
  const path = req.path || '';
  const originalUrl = req.originalUrl || '';
  const url = req.url || '';
  const method = req.method || '';
  
  // Normalize paths (remove query strings)
  const normalizedPath = path.split('?')[0];
  const normalizedUrl = url.split('?')[0];
  const normalizedOriginalUrl = originalUrl.split('?')[0];
  
  // Check if this is the webhook endpoint
  // The router is mounted at /api/ai, so req.path should be /extraction/webhook
  const isWebhookPath = normalizedPath === '/extraction/webhook' || 
                        normalizedPath.endsWith('/extraction/webhook');
  const isWebhookUrl = normalizedUrl === '/extraction/webhook' || 
                       normalizedUrl.endsWith('/extraction/webhook');
  const isWebhookOriginalUrl = normalizedOriginalUrl.includes('/extraction/webhook');
  
  const isWebhook = method === 'POST' && (isWebhookPath || isWebhookUrl || isWebhookOriginalUrl);
  
  if (isWebhook) {
    logger?.info('✅ Skipping auth for webhook endpoint', { 
      path: normalizedPath,
      url: normalizedUrl,
      originalUrl: normalizedOriginalUrl,
      method,
      isWebhookPath,
      isWebhookUrl,
      isWebhookOriginalUrl
    });
    return next();
  }
  
  // Apply auth for all other routes
  // Note: The auth middleware now supports tokens from query params (for SSE compatibility)
  return auth(req, res, next);
});

/**
 * Helper function to create axios instance with user token
 */
function createAIRequest(req) {
  // Get token from Authorization header or query params (for SSE compatibility)
  let token = req.header('Authorization');
  
  // If no token in header, check query params (needed for SSE)
  if (!token && req.query && req.query.token) {
    token = `Bearer ${req.query.token}`;
  }
  
  // Extract user ID from req.user if available
  const userId = req.user?.id || req.user?._id || null;
  
  return axios.create({
    baseURL: AI_SERVICE_URL,
    timeout: AI_SERVICE_TIMEOUT,
    headers: {
      'Authorization': token || undefined, // Forward the user's token to AI service (or undefined if not available)
      'Content-Type': req.headers['content-type'] || 'application/json',
      ...(userId && { 'X-User-Id': userId }), // Add user ID for tracking (only if available)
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
 * @route POST /api/ai/extraction-stream
 * @desc Extract data from a document with SSE streaming
 * @body {File} document - Document file
 * @body {string} taxFilingId - Tax filing ID (optional)
 * @body {string} documentType - Primary document type from classification
 * @body {string} fileType - File format (pdf, excel, etc.)
 * @body {Array} documentTypes - List of all document types found
 * @body {Array} pageByPageTypes - Detailed page-by-page type identification
 */
router.post('/extraction-stream', upload.any(), async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
    
    try {
      let response;
      
      if (req.files && req.files.length > 0) {
        // File upload - create FormData
        const FormData = require('form-data');
        const formData = new FormData();
        
        // Add file(s) to form data
        req.files.forEach(file => {
          formData.append('file', file.buffer, {
            filename: file.originalname,
            contentType: file.mimetype
          });
        });
        
        // Add other fields from body
        Object.keys(req.body).forEach(key => {
          if (req.body[key] !== undefined) {
            if (typeof req.body[key] === 'object') {
              formData.append(key, JSON.stringify(req.body[key]));
            } else {
              formData.append(key, req.body[key]);
            }
          }
        });
        
        // Update headers for form data
        const headers = {
          ...aiRequest.defaults.headers,
          ...formData.getHeaders(),
          'Accept': 'text/event-stream'
        };
        delete headers['Content-Type'];
        
        response = await axios.post(`${AI_SERVICE_URL}/api/ai/extraction-stream`, formData, {
          headers,
          timeout: AI_SERVICE_TIMEOUT,
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          responseType: 'stream'
        });
      } else {
        // No file - forward as regular request (unlikely for extraction-stream)
        response = await aiRequest.post('/api/ai/extraction-stream', req.body, {
          responseType: 'stream',
          headers: {
            ...aiRequest.defaults.headers,
            'Accept': 'text/event-stream'
          }
        });
      }
      
      // Pipe the stream directly to client
      response.data.pipe(res);
      
      // Handle stream errors
      response.data.on('error', (error) => {
        if (!res.headersSent) {
          res.write(`event: error\ndata: ${JSON.stringify({ error: error.message, isComplete: true })}\n\n`);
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
        res.write(`event: error\ndata: ${JSON.stringify({ error: streamError.message, isComplete: true })}\n\n`);
      }
      if (!res.writableEnded) {
        res.end();
      }
    }
  } catch (error) {
    return handleProxyError(error, res);
  }
});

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
    
    // Force useJob to true to get job ID immediately and process in background
    const requestBody = {
      ...req.body,
      useJob: 'true', // Always use job mode to get job ID and process in background
      taxFilingId: taxFilingId, 
      userId: userIdString // Store in metadata (as string)
    };
    
    // Make request to AI service with useJob=true
    // This will create the job, return job ID immediately, and process in background
    let response;
    try {
      if (req.files && req.files.length > 0) {
        // Add metadata to form data
        if (taxFilingId) {
          req.body.taxFilingId = taxFilingId;
        }
       
        if (userIdString) {
          req.body.userId = userIdString;
        }
        // Set useJob to true in body
        req.body.useJob = 'true';
        
        // Make request - AI service will create job and return job ID immediately
        response = await handleFileUpload(aiRequest, '/api/ai/extraction', req);
      } else {
        // Make request - AI service will create job and return job ID immediately
        response = await aiRequest.post('/api/ai/extraction', requestBody);
      }
      
      // Extract job ID from response
      let jobId;
      if (response.data) {
        const responseData = response.data.data || response.data;
        jobId = responseData.jobId || responseData.job?.jobId;
      }
      
      // Return job ID immediately to client
      // The AI service is already processing in background when useJob=true
      // Match the expected CreateJobResponse structure
      if (jobId) {
        return ApiResponse.success(res, {
          jobId: jobId,
          status: 'processing',
          fileName: req.files && req.files.length > 0 ? req.files[0].originalname : 'unknown',
          message: 'Extraction job created. Processing in background.'
        }, 'Extraction job created successfully');
      } else {
        // Fallback: if no job ID in response, return the full response
        return ApiResponse.success(res, response.data || {}, 'Extraction request received');
      }
    } catch (error) {
      // If request fails, return error
      return handleProxyError(error, res);
    }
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
 * @route GET /api/ai/documents/extraction-jobs/stream
 * @desc Stream job updates via SSE (real-time push from webhooks)
 * @query jobIds - Comma-separated job IDs to listen for (optional)
 * @query taxFilingIds - Comma-separated tax filing IDs to listen for (optional)
 */
router.get('/documents/extraction-jobs/stream', auth, async (req, res) => {
  try {
    const jobIds = req.query.jobIds ? req.query.jobIds.split(',').filter(Boolean) : [];
    const taxFilingIds = req.query.taxFilingIds ? req.query.taxFilingIds.split(',').filter(Boolean) : [];
    
    // Get user ID from authenticated request
    const userId = req.user?.id || req.user?._id || null;
    const userIdString = userId ? String(userId) : null;
    
    const jobEventEmitter = require('../services/jobEventEmitter');
    const clientId = jobEventEmitter.registerClient(res, jobIds, taxFilingIds, userIdString);
    
    logger?.info('SSE client connected for job updates', {
      clientId,
      userId: userIdString,
      jobIds,
      taxFilingIds,
      totalClients: jobEventEmitter.getClientCount()
    });
    
    // Keep connection alive - client will close it
    req.on('close', () => {
      logger?.debug('SSE client disconnected', { clientId, userId: userIdString });
      jobEventEmitter.unregisterClient(clientId);
    });
  } catch (error) {
    logger?.error('Error setting up SSE stream for job updates', {
      error: error.message,
      stack: error.stack
    });
    if (!res.headersSent) {
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify({ error: { message: error.message } })}\n\n`);
      res.end();
    }
  }
});

/**
 * @route GET /api/ai/documents/extraction-jobs/:jobId/stream
 * @desc Stream extraction job progress via SSE (legacy - still polls, use /stream endpoint instead)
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
// MODEL IDENTIFICATION ROUTES
// ============================================================================

/**
 * @route POST /api/ai/model-identification/file
 * @desc Identify which model (BalanceSheet, IncomeStatement, etc.) file data should be saved to
 */
router.post('/model-identification/file', upload.any(), async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    let response;
    
    // Check if request has base64 file data (from frontend image paste)
    if (req.body.fileData && req.body.fileData.startsWith('data:')) {
      // Convert base64 to buffer for AI service
      const base64Data = req.body.fileData.split(',')[1]; // Remove data:image/...;base64, prefix
      const buffer = Buffer.from(base64Data, 'base64');
      
      // Create a file-like object for the AI service
      const formData = new FormData();
      formData.append('file', buffer, {
        filename: req.body.fileName || 'image.jpg',
        contentType: req.body.fileType || 'image/jpeg'
      });
      
      // Add taxFilingId if present
      if (req.body.taxFilingId) {
        formData.append('taxFilingId', req.body.taxFilingId);
      }
      
      // Update headers for form data
      const headers = {
        ...aiRequest.defaults.headers,
        ...formData.getHeaders()
      };
      delete headers['Content-Type'];
      
      response = await aiRequest.post('/api/ai/model-identification/file', formData, { headers });
    } else if (req.files && req.files.length > 0) {
      // Handle regular file upload
      response = await handleFileUpload(aiRequest, '/api/ai/model-identification/file', req);
    } else {
      // Handle JSON request
      response = await aiRequest.post('/api/ai/model-identification/file', req.body);
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/model-identification/excel
 * @desc Identify which model (BalanceSheet, IncomeStatement, etc.) Excel data should be saved to
 */
router.post('/model-identification/excel', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/model-identification/excel', req.body);
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// FIELD MAPPING ROUTES
// ============================================================================

/**
 * @route POST /api/ai/field-mapping/map
 * @desc Intelligently map Excel columns to model fields using AI
 */
router.post('/field-mapping/map', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/field-mapping/map', req.body);
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

// ============================================================================
// DATA INSERTION ROUTES
// ============================================================================

/**
 * @route POST /api/ai/data-insertion/insert
 * @desc Insert mapped data into database model
 */
router.post('/data-insertion/insert', async (req, res) => {
  try {
    // First, map the data using AI service
    const aiRequest = createAIRequest(req);
    const mapResponse = await aiRequest.post('/api/ai/data-insertion/insert', req.body);
    
    if (!mapResponse.data || !mapResponse.data.success) {
      throw new Error(mapResponse.data?.message || 'Failed to map data');
    }
    
    const { mappedData, modelType, rowCount } = mapResponse.data.data;
    const { taxFilingId } = req.body;
    
    if (!taxFilingId) {
      return ApiResponse.error(res, 'taxFilingId is required', 400);
    }
    
    let savedRecord;
    
    // Save directly to database using models/repositories
    switch (modelType) {
      case 'BalanceSheet': {
        const { balanceSheet, companyName, yearOfAssessment, taxFileNumber, basisPeriod } = mappedData;
        const existing = await BalanceSheet.findOne({
          taxFilingId,
          yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString()
        }).sort({ createdAt: -1 });
        
        if (existing) {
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
          savedRecord = await existing.save();
        } else {
          savedRecord = new BalanceSheet({
            taxFilingId,
            companyName,
            taxFileNumber,
            yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString(),
            basisPeriod,
            balanceSheet: balanceSheet || {},
            status: 'draft'
          });
          savedRecord.calculateTotals();
          savedRecord = await savedRecord.save();
        }
        break;
      }
      case 'IncomeStatement': {
        const { profitAndLoss, companyName, yearOfAssessment, taxFileNumber, basisPeriod } = mappedData;
        const existing = await IncomeStatement.findOne({
          taxFilingId,
          yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString()
        }).sort({ createdAt: -1 });
        
        if (existing) {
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
          savedRecord = await existing.save();
        } else {
          savedRecord = new IncomeStatement({
            taxFilingId,
            companyName,
            taxFileNumber,
            yearOfAssessment: yearOfAssessment || new Date().getFullYear().toString(),
            basisPeriod,
            profitAndLoss: profitAndLoss || {},
            status: 'draft'
          });
          savedRecord.calculateTotals();
          savedRecord = await savedRecord.save();
        }
        break;
      }
      case 'CapitalAllowance': {
        const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository');
        const caRepo = new CapitalAllowanceRepository();
        
        // Convert mapped data to assets format
        const assets = (mappedData.capitalAllowances || []).map(item => ({
          id: item.id ,
          description: item.description || '',
          assetType: item.assetType || 'plant-machinery',
          yearAcquired: item.yearAcquired || new Date().getFullYear(),
          dateAcquired: item.dateAcquired || '',
          cost: item.cost || item.acquisitionCost || 0,
          ...item
        }));
        
        savedRecord = await caRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
          assets,
        });
        break;
      }
      case 'InterestIncome': {
        const InterestIncomeService = require('../services/interestIncomeService');
        
        savedRecord = await InterestIncomeService.upsertInterestIncomeByTaxFilingId(taxFilingId, {
          items: mappedData.interestIncomeItems || [],
        });
        break;
      }
      case 'RentalIncome': {
        const RentalIncomeRepository = require('../repositories/RentalIncomeRepository');
        const rentalIncomeRepo = new RentalIncomeRepository();
        
        savedRecord = await rentalIncomeRepo.upsertRentalIncomeByTaxFilingId(taxFilingId, {
          items: mappedData.rentalIncomeItems || [],
        });
        break;
      }
      case 'HirePurchase': {
        // HirePurchase uses individual records, not a single document
        const HirePurchase = require('../models/HirePurchase');
        const savedRecords = [];
        
        for (const agreement of (mappedData.hirePurchaseAgreements || [])) {
          const hpRecord = new HirePurchase({
            taxFilingId,
            description: agreement.description || '',
            agreementDate: agreement.agreementDate || '',
            principalAmount: agreement.principalAmount || 0,
            interestAmount: agreement.interestAmount || 0,
            monthlyPayment: agreement.monthlyPayment || 0,
            ...agreement
          });
          savedRecords.push(await hpRecord.save());
        }
        savedRecord = { count: savedRecords.length, records: savedRecords };
        break;
      }
      default:
        return ApiResponse.error(res, `Unsupported model type: ${modelType}`, 400);
    }
    
    return ApiResponse.success(res, {
      savedRecord,
      rowCount,
      modelType
    }, 'Data inserted successfully');
  } catch (error) {
    logger.error('Data insertion error:', error);
    return ApiResponse.error(res, error.message || 'Failed to insert data', 500);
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

/**
 * @route POST /api/ai/rag/tax-analysis/start
 * @desc Start background tax analysis job
 * @body {string} taxFilingId - Tax filing ID
 * @body {Array} taxItems - Array of tax items to analyze
 * @body {Object} options - Analysis options (optional)
 */
router.post('/rag/tax-analysis/start', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const { taxFilingId } = req.body;
    
    const response = await aiRequest.post('/api/ai/rag/tax-analysis/start', req.body);
    const responseData = response.data?.data || response.data?.items || response.data;
    const jobId = responseData?.jobId || response.data?.jobId;
    
    // Update tax filing with AI analysis status (fixed 1 minute processing time)
    if (taxFilingId && jobId) {
      const startTime = new Date();
      const endTime = new Date(startTime.getTime() + 60 * 1000); // 1 minute
      
      setImmediate(async () => {
        try {
          const TaxFilingService = require('../services/taxFilingService');
          const userId = req.user?.id || req.user?._id;
          await TaxFilingService.updateTaxFiling(
            taxFilingId,
            {
              aiAnalysisStatus: {
                isAnalyzing: true,
                analysisStartedAt: startTime,
                analysisEndsAt: endTime,
                analysisJobId: jobId,
              },
            },
            req.user?.role || 'tax_preparer',
            userId?.toString()
          );
          logger?.info('Updated tax filing AI analysis status to analyzing', {
            taxFilingId,
            jobId,
            endsAt: endTime,
          });
        } catch (updateError) {
          logger?.error('Failed to update tax filing AI analysis status:', {
            taxFilingId,
            error: updateError.message,
          });
        }
      });
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/rag/tax-analysis/progress/:jobId
 * @desc Get tax analysis job progress (non-streaming)
 * @param {string} jobId - Job ID
 * @query {string} taxFilingId - Tax filing ID (optional, for auto-resume incomplete jobs)
 * 
 * This route proxies to the AI service and passes taxFilingId so the AI service
 * can auto-check and resume incomplete jobs if the requested job is not found or stuck.
 */
router.get('/rag/tax-analysis/progress/:jobId', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const { jobId } = req.params;
    const { taxFilingId } = req.query; // Get taxFilingId from query params
    
    // Build URL with taxFilingId query param if provided (for auto-resume functionality)
    let progressUrl = `/api/ai/rag/tax-analysis/progress/${jobId}`;
    if (taxFilingId) {
      progressUrl += `?taxFilingId=${encodeURIComponent(taxFilingId)}`;
    }
    
    const response = await aiRequest.get(progressUrl);
    
    // If job is completed, save results to IncomeStatement in background
    const jobData = response.data?.data || response.data?.items || response.data;
    if (jobData && (jobData.status === 'completed' || jobData.result)) {
      // Get taxFilingId from jobData or query param
      const finalTaxFilingId = jobData.taxFilingId || taxFilingId || jobData.metadata?.taxFilingId;
      
      if (finalTaxFilingId) {
        // Save in background (don't block the response)
        setImmediate(async () => {
          try {
            // Update tax filing to clear AI analysis status
            try {
              const TaxFilingService = require('../services/taxFilingService');
              const userId = req.user?.id || req.user?._id;
              await TaxFilingService.updateTaxFiling(
                finalTaxFilingId,
                {
                  aiAnalysisStatus: {
                    isAnalyzing: false,
                    analysisEndsAt: new Date(),
                  },
                },
                req.user?.role || 'tax_preparer',
                userId?.toString()
              );
              logger?.info('Updated tax filing AI analysis status to completed', {
                taxFilingId: finalTaxFilingId,
                jobId,
              });
            } catch (updateError) {
              logger?.error('Failed to update tax filing AI analysis status on completion:', {
                taxFilingId: finalTaxFilingId,
                error: updateError.message,
              });
            }
            
            const TaxAnalysisResultService = require('../services/taxAnalysisResultService');
            await TaxAnalysisResultService.saveAnalysisResultsToIncomeStatement(
              finalTaxFilingId,
              jobData
            );
            logger?.info('Tax analysis results saved to IncomeStatement (from progress endpoint)', {
              jobId,
              taxFilingId: finalTaxFilingId
            });
          } catch (saveError) {
            logger?.error('Error saving tax analysis results to IncomeStatement:', {
              jobId,
              taxFilingId: finalTaxFilingId,
              error: saveError.message
            });
          }
        });
      }
    }
    
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route GET /api/ai/rag/tax-analysis/stream/:jobId
 * @desc Stream tax analysis job progress via SSE
 * @param {string} jobId - Job ID
 * 
 * This route proxies the SSE stream from the AI service to the client.
 * It handles the streaming connection and pipes events in real-time.
 * When job completes, it saves results to IncomeStatement items in DB.
 */
router.get('/rag/tax-analysis/stream/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    // For SSE, token comes from query params (EventSource limitation)
    const tokenFromQuery = req.query.token;
    const tokenFromHeader = req.header('Authorization')?.replace('Bearer ', '');
    const token = tokenFromQuery || tokenFromHeader;
    
    if (!token) {
      return ApiResponse.unauthorized(res, 'No token provided');
    }
    
    // Create AI request - ensure it includes token from query params if header is missing
    // The createAIRequest will check query params as fallback
    const aiRequest = createAIRequest(req);
    
    // Import service for saving analysis results
    const TaxAnalysisResultService = require('../services/taxAnalysisResultService');
    
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
    
    // Enable CORS for SSE
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');
    
    // Send initial connection message
    res.write(`: connected\n\n`);
    
    let taxFilingId = null;
    let hasSavedResults = false; // Track if we've already saved results
    
    try {
      // Build the stream URL with token if provided
      // Note: EventSource doesn't support custom headers, so token must be in query params
      let streamUrl = `/api/ai/rag/tax-analysis/stream/${jobId}`;
      
      if (token) {
        // Add token as query parameter for SSE (required since EventSource can't send headers)
        streamUrl += `?token=${encodeURIComponent(token)}`;
      }
      
      // Forward streaming request to AI service
      // The AI service auth middleware will check query params for token (SSE compatibility)
      const response = await aiRequest.get(streamUrl, {
        responseType: 'stream',
        headers: {
          ...aiRequest.defaults.headers,
          'Accept': 'text/event-stream',
        },
        // Token is passed in query params, not Authorization header (for SSE compatibility)
      });
      
      // Pipe the stream directly to the client with minimal processing
      // This ensures real-time updates without buffering delays
      let buffer = '';
      let currentEventType = 'progress'; // Default event type
      
      // Process stream data line by line to track events for completion handling
      response.data.on('data', async (chunk) => {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line in buffer
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          
          // Track event type for processing
          if (line.startsWith('event:')) {
            currentEventType = line.substring(6).trim();
          }
          
          // Write all lines immediately to ensure real-time streaming
          res.write(`${line}\n`);
          
          // Process data lines for completion detection
          if (line.startsWith('data:')) {
            const dataStr = line.substring(5).trim();
            
            // Forward empty line after data (SSE format requirement)
            if (i + 1 < lines.length && lines[i + 1].trim() === '') {
              res.write(`\n`);
              i++; // Skip the empty line we just wrote
            }
            
            // Parse and check for completion
            try {
              const eventData = JSON.parse(dataStr);
              
              // Extract taxFilingId from progress events
              if (!taxFilingId) {
                taxFilingId = eventData.taxFilingId || 
                             eventData.metadata?.taxFilingId ||
                             eventData.result?.taxFilingId ||
                             null;
              }
              
              // Log progress updates for debugging
              if (currentEventType === 'progress' && eventData.progress !== undefined) {
                logger?.debug('Forwarding progress update', {
                  jobId,
                  progress: eventData.progress,
                  processedItems: eventData.processedItems,
                  totalItems: eventData.totalItems
                });
              }
              
              // Check if job is completed (from complete event or status)
              if ((currentEventType === 'complete' || eventData.status === 'completed') && !hasSavedResults && taxFilingId) {
                hasSavedResults = true;
                
                // Save to DB in background
                setImmediate(async () => {
                  try {
                    // Update tax filing to clear AI analysis status
                    try {
                      const TaxFilingService = require('../services/taxFilingService');
                      const userId = req.user?.id || req.user?._id;
                      await TaxFilingService.updateTaxFiling(
                        taxFilingId,
                        {
                          data: {
                            aiAnalysisStatus: {
                              isAnalyzing: false,
                              analysisEndsAt: new Date(),
                            },
                          },
                        },
                        req.user?.role || 'tax_preparer',
                        userId?.toString()
                      );
                      logger?.info('Updated tax filing AI analysis status to completed', {
                        taxFilingId,
                        jobId,
                      });
                    } catch (updateError) {
                      logger?.error('Failed to update tax filing AI analysis status on completion:', {
                        taxFilingId,
                        error: updateError.message,
                      });
                    }
                    
                    const jobResponse = await aiRequest.get(`/api/ai/rag/tax-analysis/progress/${jobId}`);
                    const jobData = jobResponse.data?.data || jobResponse.data?.items || jobResponse.data;
                    
                    if (jobData) {
                      await TaxAnalysisResultService.saveAnalysisResultsToIncomeStatement(
                        taxFilingId,
                        jobData
                      );
                      logger?.info('Tax analysis results saved to IncomeStatement (from SSE)', {
                        jobId,
                        taxFilingId
                      });
                    }
                  } catch (saveError) {
                    logger?.error('Error saving tax analysis results to IncomeStatement (from SSE):', {
                      jobId,
                      taxFilingId,
                      error: saveError.message
                    });
                  }
                });
              }
            } catch (parseError) {
              // Ignore parse errors for non-JSON data (e.g., comments, empty data)
            }
          } else if (line.trim() === '') {
            // Write empty lines (required for SSE format)
            res.write(`\n`);
          }
        }
        
        // Force flush to ensure immediate delivery
        if (res.flush) {
          res.flush();
        }
      });
      
      // Handle stream errors
      response.data.on('error', (error) => {
        logger?.error('SSE stream error in proxy:', error);
        if (!res.headersSent) {
          res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
        }
        if (!res.writableEnded) {
          res.end();
        }
      });
      
      // Handle client disconnect
      req.on('close', () => {
        logger?.debug('SSE client disconnected for tax analysis', { jobId });
        if (response.data && !response.data.destroyed) {
          response.data.destroy();
        }
      });
      
      // Handle stream end
      response.data.on('end', () => {
        // Try to save results one more time if not already saved (for completion events)
        if (!hasSavedResults) {
          setImmediate(async () => {
            try {
              const jobResponse = await aiRequest.get(`/api/ai/rag/tax-analysis/progress/${jobId}`);
              const jobData = jobResponse.data?.data || jobResponse.data?.items || jobResponse.data;
              
              if (jobData && (jobData.status === 'completed' || jobData.result)) {
                const finalTaxFilingId = taxFilingId || 
                                        jobData.taxFilingId || 
                                        jobData.metadata?.taxFilingId ||
                                        null;
                
                if (finalTaxFilingId) {
                  await TaxAnalysisResultService.saveAnalysisResultsToIncomeStatement(
                    finalTaxFilingId,
                    jobData
                  );
                  logger?.info('Tax analysis results saved to IncomeStatement (on stream end)', {
                    jobId,
                    taxFilingId: finalTaxFilingId
                  });
                }
              }
            } catch (saveError) {
              logger?.error('Error saving tax analysis results to IncomeStatement (on stream end):', {
                jobId,
                error: saveError.message
              });
            }
          });
        }
        
        if (!res.writableEnded) {
          res.end();
        }
      });
      
    } catch (streamError) {
      logger?.error('Error setting up SSE stream for tax analysis:', streamError);
      // Stream setup error
      if (!res.headersSent) {
        res.write(`event: error\ndata: ${JSON.stringify({ error: streamError.message })}\n\n`);
      }
      if (!res.writableEnded) {
        res.end();
      }
    }
  } catch (error) {
    logger?.error('Tax analysis SSE proxy error:', error);
    if (!res.headersSent) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  }
});

/**
 * @route POST /api/ai/rag/rental-income-analysis
 * @desc Analyze other income items to identify rental income
 * @body {string} taxFilingId - Tax filing ID
 * @body {Array} items - Array of income items to analyze
 */
router.post('/rag/rental-income-analysis', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/rag/rental-income-analysis', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/rag/interest-income-analysis
 * @desc Analyze other income items to identify interest income
 * @body {string} taxFilingId - Tax filing ID
 * @body {Array} items - Array of income items to analyze
 */
router.post('/rag/interest-income-analysis', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/rag/interest-income-analysis', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/rag/dividend-income-analysis
 * @desc Analyze other income items to identify dividend income
 * @body {string} taxFilingId - Tax filing ID
 * @body {Array} items - Array of income items to analyze
 */
router.post('/rag/dividend-income-analysis', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/rag/dividend-income-analysis', req.body);
    return sendSuccessResponse(res, response);
  } catch (error) {
    return handleProxyError(error, res);
  }
});

/**
 * @route POST /api/ai/rag/other-income-analysis
 * @desc Analyze other income items to identify other income types (discounts, royalties, premiums, etc.)
 * @body {string} taxFilingId - Tax filing ID
 * @body {Array} items - Array of income items to analyze
 */
router.post('/rag/other-income-analysis', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/rag/other-income-analysis', req.body);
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
 * 
 * NOTE: This route is mounted at /api/ai, so the full path is /api/ai/chat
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

/**
 * @route POST /api/ai/fixed-assets/extract
 * @desc Extract Fixed Assets from Balance Sheet using AI
 * @body {Object} balanceSheet - Balance sheet data
 * @body {string} taxFilingId - Tax filing ID
 * @body {string} userId - User ID
 */
router.post('/fixed-assets/extract', async (req, res) => {
  try {
    const aiRequest = createAIRequest(req);
    const response = await aiRequest.post('/api/ai/fixed-assets/extract', req.body);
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
