const DocumentExtraction = require('../models/DocumentExtraction');
const TaxFiling = require('../models/TaxFiling');
const { mapExtractionResult } = require('../utils/documentExtractionMapper');
const axios = require('axios');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Document Extraction Service
 * 
 * Handles saving extraction results from AI engine to DocumentExtraction model
 */
class DocumentExtractionService {
  /**
   * Save extraction result to DocumentExtraction
   * 
   * @param {Object} extractionResult - Full extraction result from AI engine
   * @param {Object} options - Options for saving
   * @param {String} options.taxFilingId - Tax filing ID (required)
   * @param {String} options.extractionJobId - Extraction job ID (optional)
   * @param {Object} options.fileInfo - File information (optional)
   * @returns {Promise<Object>} Saved DocumentExtraction document
   */
  static async saveExtractionResult(extractionResult, options = {}) {
    const {
      taxFilingId,
      extractionJobId,
      fileInfo = {}
    } = options;

    // Validate required fields - only taxFilingId is required
    if (!taxFilingId) {
      throw new Error('taxFilingId is required to save extraction result');
    }

    // Verify tax filing exists
    const taxFiling = await TaxFiling.findById(taxFilingId);
    if (!taxFiling) {
      throw new Error(`Tax filing ${taxFilingId} not found`);
    }

    try {
      // Map extraction result to DocumentExtraction schema
      const extractionData = mapExtractionResult(extractionResult, {
        taxFilingId,
        extractionJobId
      });

      // Override file info if provided
      if (fileInfo.fileName) {
        extractionData.fileName = fileInfo.fileName;
      }
      if (fileInfo.fileSize) {
        extractionData.fileSize = fileInfo.fileSize;
      }
      if (fileInfo.mimeType) {
        extractionData.mimeType = fileInfo.mimeType;
      }
      if (fileInfo.fileType) {
        extractionData.fileType = fileInfo.fileType;
      }
      if (fileInfo.fileFormat) {
        extractionData.fileFormat = fileInfo.fileFormat;
      }

      // Check if extraction already exists for this tax filing and document type
      // Optionally update existing or create new
      const existing = await DocumentExtraction.findOne({
        taxFilingId,
        documentType: extractionData.documentType,
        fileName: extractionData.fileName
      });

      let documentExtraction;

      if (existing) {
        // Update existing extraction
        Object.assign(existing, extractionData);
        existing.completedAt = new Date();
        existing.status = extractionData.status || 'completed';
        documentExtraction = await existing.save();
        
        logger.info(`Updated DocumentExtraction ${documentExtraction._id} for tax filing ${taxFilingId}`);
      } else {
        // Create new extraction
        documentExtraction = await DocumentExtraction.create(extractionData);
        
        // Update tax filing with extraction ID
        await TaxFiling.findByIdAndUpdate(taxFilingId, {
          $addToSet: { documentExtractionIds: documentExtraction._id }
        });
        
        logger.info(`Created DocumentExtraction ${documentExtraction._id} for tax filing ${taxFilingId}`);
      }

      return documentExtraction;
    } catch (error) {
      logger.error('Error saving extraction result to DocumentExtraction:', error);
      throw error;
    }
  }

  /**
   * Save extraction result asynchronously (non-blocking)
   * 
   * @param {Object} extractionResult - Full extraction result from AI engine
   * @param {Object} options - Options for saving
   * @returns {Promise<void>}
   */
  static async saveExtractionResultAsync(extractionResult, options = {}) {
    // Don't await - run in background
    this.saveExtractionResult(extractionResult, options).catch(error => {
      logger.error('Error saving extraction result asynchronously:', error);
      // Don't throw - this is a background operation
    });
  }

  /**
   * Get extraction by tax filing and document type
   * 
   * @param {String} taxFilingId - Tax filing ID
   * @param {String} documentType - Document type
   * @returns {Promise<Object|null>} DocumentExtraction or null
   */
  static async getByTaxFilingAndType(taxFilingId, documentType) {
    return DocumentExtraction.findOne({
      taxFilingId,
      documentType
    }).sort({ createdAt: -1 });
  }

  /**
   * Get all extractions for a tax filing
   * 
   * @param {String} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of DocumentExtraction documents
   */
  static async getByTaxFiling(taxFilingId, options = {}) {
    return DocumentExtraction.getByTaxFiling(taxFilingId, options);
  }

  /**
   * Delete extraction by ID
   * 
   * @param {String} extractionId - Extraction ID
   * @param {String} userId - User ID (for authorization)
   * @returns {Promise<void>}
   */
  static async deleteExtraction(extractionId, userId) {
    const extraction = await DocumentExtraction.findById(extractionId);
    
    if (!extraction) {
      throw new Error('EXTRACTION_NOT_FOUND');
    }

    // Check authorization via taxFiling
    const taxFiling = await TaxFiling.findById(extraction.taxFilingId).select('userId');
    if (!taxFiling || taxFiling.userId.toString() !== userId.toString()) {
      throw new Error('UNAUTHORIZED');
    }

    // Remove from tax filing
    await TaxFiling.findByIdAndUpdate(extraction.taxFilingId, {
      $pull: { documentExtractionIds: extractionId }
    });

    // Delete extraction
    await DocumentExtraction.findByIdAndDelete(extractionId);
  }

  /**
   * Update extraction status
   * 
   * @param {String} extractionId - Extraction ID
   * @param {String} status - New status
   * @param {String} userId - User ID (for authorization)
   * @returns {Promise<Object>} Updated extraction
   */
  static async updateStatus(extractionId, status, userId) {
    const extraction = await DocumentExtraction.findById(extractionId);
    
    if (!extraction) {
      throw new Error('EXTRACTION_NOT_FOUND');
    }

    // Check authorization via taxFiling
    const taxFiling = await TaxFiling.findById(extraction.taxFilingId).select('userId');
    if (!taxFiling || taxFiling.userId.toString() !== userId.toString()) {
      throw new Error('UNAUTHORIZED');
    }

    extraction.status = status;
    if (status === 'completed' || status === 'failed') {
      extraction.completedAt = new Date();
    }

    return await extraction.save();
  }

  /**
   * Get active extraction job by tax filing ID
   * Queries AI engine's ExtractionJob model by taxFilingId stored in metadata
   * 
   * @param {String} taxFilingId - Tax filing ID
   * @param {String} userId - User ID (for authorization)
   * @param {String} authToken - Authorization token (optional)
   * @returns {Promise<Object|null>} Active job or null
   */
  static async getActiveJobByTaxFilingId(taxFilingId, userId, authToken = null) {
    try {
      const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3002';
      
      // Prepare headers
      const headers = {
        'X-User-Id': userId // Pass user ID for filtering
      };
      
      // Include authorization token if provided
      if (authToken) {
        headers['Authorization'] = authToken;
      }
      
      // Get all user's jobs and filter by taxFilingId in metadata
      const response = await axios.get(`${AI_SERVICE_URL}/api/ai/extraction/jobs`, {
        params: {
          status: 'pending,processing', // Get active jobs
          limit: 100
        },
        headers
      });

      if (response.data && response.data.data && response.data.data.jobs) {
        // Find job with matching taxFilingId in metadata
        const jobs = response.data.data.jobs;
        const activeJob = jobs.find(job => {
          // Check metadata for taxFilingId
          return job.metadata && job.metadata.taxFilingId === taxFilingId &&
                 (job.status === 'pending' || job.status === 'processing');
        });

        if (activeJob) {
          // Map to expected format
          return {
            jobId: activeJob.jobId,
            status: activeJob.status,
            fileName: activeJob.fileName,
            fileSize: activeJob.fileSize,
            mimeType: activeJob.fileType,
            progress: activeJob.progress || 0,
            progressMessage: `Processing ${activeJob.fileName}...`,
            extractionResult: activeJob.status === 'completed' ? activeJob.result : null,
            error: activeJob.status === 'failed' ? activeJob.error : null,
            taxFilingId: activeJob.metadata?.taxFilingId,
            createdAt: activeJob.startedAt || new Date().toISOString(),
            startedAt: activeJob.startedAt,
            completedAt: activeJob.completedAt
          };
        }
      }

      return null;
    } catch (error) {
      // Handle connection errors more gracefully (AI service not running)
      if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
        logger.warn('AI service is not available (connection refused). AI service may not be running.', {
          serviceUrl: process.env.AI_SERVICE_URL || 'http://localhost:3002',
          errorCode: error.code
        });
      } else if (error.response) {
        // API error (service is running but returned an error)
        logger.error('Error getting active job by tax filing ID - API error:', {
          status: error.response.status,
          statusText: error.response.statusText,
          message: error.message
        });
      } else {
        // Other errors
        logger.error('Error getting active job by tax filing ID:', error.message);
      }
      // Return null if not found or error (don't fail the request)
      return null;
    }
  }

  /**
   * Cancel active extraction job by tax filing ID
   * 
   * @param {String} taxFilingId - Tax filing ID
   * @param {String} userId - User ID (for authorization)
   * @param {String} authToken - Authorization token (optional)
   * @returns {Promise<Object|null>} Cancelled job or null
   */
  static async cancelJobByTaxFilingId(taxFilingId, userId, authToken = null) {
    try {
      // First find the active job
      const activeJob = await this.getActiveJobByTaxFilingId(taxFilingId, userId, authToken);
      
      if (!activeJob) {
        return null;
      }

      // Cancel the job via AI engine API
      // Note: AI engine may need a cancel endpoint, for now we'll update status
      // This is a placeholder - the AI engine should implement job cancellation
      logger.info(`Cancelling job ${activeJob.jobId} for tax filing ${taxFilingId}`);
      
      // Return the job info (actual cancellation should be handled by AI engine)
      return {
        cancelled: true,
        jobId: activeJob.jobId,
        message: 'Job cancellation requested'
      };
    } catch (error) {
      // Handle connection errors more gracefully
      if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
        logger.warn('AI service is not available when cancelling job. Service may not be running.', {
          errorCode: error.code,
          taxFilingId
        });
        // Return null instead of throwing - job may not exist if service was down
        return null;
      }
      logger.error('Error cancelling job by tax filing ID:', error.message || error);
      throw error;
    }
  }

  /**
   * Stream extraction job progress via SSE
   * 
   * @param {String} jobId - Job ID
   * @param {String} userId - User ID (for authorization)
   * @param {Function} onEvent - Callback for SSE events (event, data)
   * @param {String} authToken - Authorization token (optional)
   * @returns {Promise<void>}
   */
  static async streamJobProgress(jobId, userId, onEvent, authToken = null) {
    try {
      const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3002';
      const pollInterval = 2000; // Poll every 2 seconds
      let lastStatus = null;
      let pollCount = 0;
      const maxPolls = 900; // Max 30 minutes (900 * 2s)

      // Send connected event
      if (onEvent) {
        onEvent('connected', { jobId, message: 'Connected to job progress stream' });
      }

      const pollJob = async () => {
        try {
          // Prepare headers
          const headers = {
            'X-User-Id': userId
          };
          
          // Include authorization token if provided
          if (authToken) {
            headers['Authorization'] = authToken;
          }
          
          const response = await axios.get(`${AI_SERVICE_URL}/api/ai/extraction/job/${jobId}`, {
            headers,
            timeout: 10000 // 10 second timeout
          });

          if (response.data && response.data.data) {
            const job = response.data.data;
            const currentStatus = job.status;
            const currentProgress = job.progress || 0;

            // Send progress update if status or progress changed
            if (currentStatus !== lastStatus || job.progress !== lastStatus) {
              if (onEvent) {
                onEvent('progress', {
                  jobId: job.jobId,
                  status: currentStatus,
                  progress: currentProgress,
                  progressMessage: `Processing... ${currentProgress}%`,
                  fileName: job.fileName,
                  totalItems: job.totalItems,
                  processedItems: job.processedItems
                });
              }
              lastStatus = currentStatus;
            }

            // Check if job is complete
            if (currentStatus === 'completed') {
              if (onEvent) {
                onEvent('complete', {
                  jobId: job.jobId,
                  status: 'completed',
                  progress: 100,
                  message: 'Extraction completed successfully',
                  extractionResult: job.result,
                  fileName: job.fileName
                });
              }
              return true; // Stop polling
            }

            // Check if job failed
            if (currentStatus === 'failed') {
              if (onEvent) {
                onEvent('failed', {
                  jobId: job.jobId,
                  status: 'failed',
                  error: {
                    message: job.error?.message || 'Extraction failed',
                    code: job.error?.code || 'EXTRACTION_ERROR'
                  }
                });
              }
              return true; // Stop polling
            }

            // Check if job was cancelled
            if (currentStatus === 'cancelled') {
              if (onEvent) {
                onEvent('cancelled', {
                  jobId: job.jobId,
                  status: 'cancelled',
                  message: 'Job was cancelled'
                });
              }
              return true; // Stop polling
            }
          }

          pollCount++;
          if (pollCount >= maxPolls) {
            // Timeout after max polls
            if (onEvent) {
              onEvent('error', {
                jobId,
                error: { message: 'Job progress polling timeout' }
              });
            }
            return true; // Stop polling
          }

          return false; // Continue polling
        } catch (error) {
          // Handle connection errors gracefully
          if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
            logger.warn(`AI service not available while polling job ${jobId}. Service may not be running.`, {
              errorCode: error.code
            });
            if (onEvent) {
              onEvent('error', {
                jobId,
                status: 'error',
                error: {
                  message: 'AI service is not available',
                  code: 'SERVICE_UNAVAILABLE'
                }
              });
            }
            return true; // Stop polling if service is down
          }
          
          // Log other errors
          logger.error(`Error polling job ${jobId}:`, error.message || error);
          if (onEvent) {
            onEvent('error', {
              jobId,
              error: { message: error.message || 'Error polling job status' }
            });
          }
          return true; // Stop polling on error
        }
      };

      // Poll until job completes or times out
      let shouldContinue = true;
      while (shouldContinue) {
        const shouldStop = await pollJob();
        if (shouldStop) {
          shouldContinue = false;
        } else {
          await new Promise(resolve => setTimeout(resolve, pollInterval));
        }
      }
    } catch (error) {
      logger.error('Error streaming job progress:', error);
      if (onEvent) {
        onEvent('error', {
          jobId,
          error: { message: error.message || 'Error streaming job progress' }
        });
      }
      throw error;
    }
  }
}

module.exports = DocumentExtractionService;
