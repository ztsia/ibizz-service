const DocumentExtractionJob = require('../models/DocumentExtractionJob');
const NotificationService = require('./notificationService');
const TaxFilingConversationRepository = require('../repositories/TaxFilingConversationRepository');
const TaxFilingService = require('./taxFilingService');
const DocumentExtractionService = require('./documentExtractionService');
const axios = require('axios');
const FormData = require('form-data');

// Get AI service URL from environment
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';

/**
 * Document Extraction Job Service
 * Handles background processing of document extraction jobs
 */
class DocumentExtractionJobService {
  /**
   * Create a new extraction job
   * @param {Object} jobData - Job data including file and metadata
   * @param {string} userId - User ID creating the job
   * @returns {Promise<Object>} Created job
   */
  static async createJob(jobData, userId) {
    const {
      file,
      clientId,
      taxFilingId,
      requestMetadata = {}
    } = jobData;

    if (!file || !file.buffer) {
      throw new Error('FILE_REQUIRED');
    }

    const job = await DocumentExtractionJob.create({
      userId,
      clientId,
      taxFilingId,
      fileName: file.originalname || 'document',
      fileSize: file.size,
      mimeType: file.mimetype,
      fileBuffer: file.buffer,
      requestMetadata,
      status: 'pending',
      progress: 0,
      progressMessage: 'Job created, waiting to be processed...'
    });

    // Process job in background (don't await)
    this.processJobInBackground(job._id).catch(error => {
      console.error(`Error processing job ${job._id}:`, error);
    });

    return job;
  }

  /**
   * Process extraction job in background
   * @param {string} jobId - Job ID to process
   * @returns {Promise<void>}
   */
  static async processJobInBackground(jobId) {
    try {
      // Explicitly select fileBuffer since it has select: false in schema
      const job = await DocumentExtractionJob.findById(jobId).select('+fileBuffer');
      
      if (!job) {
        throw new Error('JOB_NOT_FOUND');
      }

      if (job.status !== 'pending') {
        console.log(`Job ${jobId} is not in pending status, skipping`);
        return;
      }

      // Validate buffer exists before marking as processing
      if (!job.fileBuffer) {
        // File buffer is missing - mark as failed immediately (don't retry)
        console.error(`Job ${jobId} cannot be processed: file buffer is missing`);
        await job.markAsFailed({
          message: 'File buffer is missing. The file may not have been uploaded correctly.',
          code: 'FILE_BUFFER_MISSING',
          details: {
            fileName: job.fileName,
            fileSize: job.fileSize,
            retryCount: job.retryCount
          }
        });
        await this.sendCompletionNotification(job, false);
        return;
      }

      // Mark as processing
      await job.markAsProcessing();

      // Check buffer size matches expected file size (with small tolerance for MongoDB storage)
      const bufferSize = Buffer.isBuffer(job.fileBuffer) ? job.fileBuffer.length : 0;
      if (bufferSize === 0) {
        throw new Error('FILE_BUFFER_EMPTY');
      }

      // Validate buffer size matches file size (allow 1% tolerance for MongoDB storage overhead)
      if (job.fileSize && bufferSize < job.fileSize * 0.99) {
        console.error(`Buffer size mismatch for job ${jobId}:`, {
          expectedSize: job.fileSize,
          actualSize: bufferSize,
          difference: job.fileSize - bufferSize,
          fileName: job.fileName
        });
        throw new Error('FILE_BUFFER_CORRUPTED');
      }

      // Prepare file for AI service - ensure binary transmission
      const formData = new FormData();
      // Explicitly set content type to ensure binary transmission
      const contentType = job.mimeType || 'application/octet-stream';
      formData.append('document', job.fileBuffer, {
        filename: job.fileName,
        contentType: contentType, // Explicitly set content type for binary
        knownLength: bufferSize, // Help FormData calculate size correctly
      });

      // Add request metadata if available
      if (job.requestMetadata && Object.keys(job.requestMetadata).length > 0) {
        Object.keys(job.requestMetadata).forEach(key => {
          formData.append(key, job.requestMetadata[key]);
        });
      }

      // Check if file is Excel to use Excel-specific endpoint
      const isExcelFile = job.fileName.toLowerCase().endsWith('.xlsx') || 
                          job.fileName.toLowerCase().endsWith('.xls') ||
                          job.mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                          job.mimeType === 'application/vnd.ms-excel';

      if (isExcelFile) {
        // Use non-streaming endpoint for Excel files (avoids timeout issues)
        // Process in background with progress updates via job status
        await this.processExcelFile(job, formData);
      } else {
        // Use regular endpoint for other file types
        await this.processRegularFile(job, formData);
      }

      // Send success notification
      await this.sendCompletionNotification(job, true);

      console.log(`Job ${jobId} completed successfully`);
    } catch (error) {
      console.error(`Error processing job ${jobId}:`, error);
      
      try {
        // Check if this is a non-retryable error (file buffer missing/empty/corrupted)
        const isNonRetryableError = 
          error.message === 'FILE_BUFFER_MISSING' || 
          error.message === 'FILE_BUFFER_EMPTY' || 
          error.message === 'FILE_BUFFER_CORRUPTED';
        
        const job = await DocumentExtractionJob.findById(jobId).select('+fileBuffer');
        if (job) {
          // If file buffer is missing and this is a retryable error, check if buffer exists before retrying
          const shouldCheckBuffer = !isNonRetryableError && job.retryCount < job.maxRetries;
          
          if (shouldCheckBuffer && (!job.fileBuffer || job.fileBuffer.length === 0)) {
            // File buffer is missing/empty, mark as failed immediately (non-retryable)
            console.error(`Job ${jobId} cannot be retried: file buffer is missing or empty`);
            await job.markAsFailed({
              message: 'File buffer is missing or empty. Cannot retry job.',
              code: 'FILE_BUFFER_MISSING',
              details: {
                retryCount: job.retryCount,
                maxRetries: job.maxRetries,
                originalError: error.message
              }
            });
            await this.sendCompletionNotification(job, false);
          } else if (isNonRetryableError || job.retryCount >= job.maxRetries) {
            // Non-retryable error or max retries reached, mark as failed
            await job.markAsFailed({
              message: error.message || 'Extraction failed after retries',
              code: error.code || (isNonRetryableError ? error.message : 'EXTRACTION_ERROR'),
              details: {
                response: error.response?.data,
                status: error.response?.status,
                retryCount: job.retryCount,
                maxRetries: job.maxRetries
              }
            });
            await this.sendCompletionNotification(job, false);
          } else {
            // Retryable error with buffer available, retry
            job.retryCount += 1;
            job.status = 'pending';
            job.progressMessage = `Retrying... (${job.retryCount}/${job.maxRetries})`;
            await job.save();
            
            // Retry after a delay
            setTimeout(() => {
              this.processJobInBackground(jobId).catch(err => {
                console.error(`Error retrying job ${jobId}:`, err);
              });
            }, 5000 * job.retryCount); // Exponential backoff
          }
        }
      } catch (saveError) {
        console.error(`Error updating job ${jobId} after failure:`, saveError);
      }
    }
  }

  /**
   * Map API type to store type
   * @param {string} apiType - API type string
   * @returns {string} Store type string
   */
  static mapApiTypeToStoreType(apiType) {
    const typeMapping = {
      'sales': 'sales',
      'direct-cost': 'direct-cost',
      'other-income': 'other-income',
      'operating-expense': 'operating-expense',
      'current-assets': 'current-assets',
      'non-current-assets': 'non-current-assets',
      'liabilities': 'current-liabilities', // Default to current-liabilities, can be refined
      'current-liability': 'current-liabilities',
      'non-current-liability': 'non-current-liabilities',
    };
    return typeMapping[apiType] || apiType;
  }

  /**
   * Map extraction result data to FinancialItem format (plItems and bsItems)
   * @param {Object} extractionResult - Extraction result from AI service
   * @returns {Object} Object with plItems and bsItems arrays
   */
  static mapExtractionResultToFinancialItems(extractionResult) {
    const plItems = [];
    const bsItems = [];

    if (!extractionResult || !Array.isArray(extractionResult.data)) {
      return { plItems, bsItems };
    }

    extractionResult.data.forEach((item) => {
      const financialItem = {
        id: item.id || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        itemId: item.id || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        description: item.description || '',
        amount: Number(item.amount) || 0,
        sheetSource: item.sheet_source || 'Unknown',
        sheet_source: item.sheet_source || 'Unknown', // Keep both for compatibility
        type: this.mapApiTypeToStoreType(item.type || ''),
        editable: item.editable !== undefined ? item.editable : true,
        statementType: null, // Will be set based on categorization
        isReviewed: false,
      };

      // Categorize based on sheet_source
      if (item.sheet_source === 'Trading P&L' || item.sheet_source?.includes('P&L')) {
        financialItem.statementType = 'profit-loss';
        plItems.push(financialItem);
      } else if (item.sheet_source === 'Balance Sheet' || item.sheet_source?.includes('Balance')) {
        financialItem.statementType = 'balance-sheet';
        bsItems.push(financialItem);
      } else {
        // Default to P&L if sheet source is unclear
        financialItem.statementType = 'profit-loss';
        plItems.push(financialItem);
      }
    });

    return { plItems, bsItems };
  }

  /**
   * Process Excel file using non-streaming endpoint (avoids timeout issues)
   * @param {Object} job - Job document
   * @param {FormData} formData - FormData with file
   * @returns {Promise<void>}
   */
  static async processExcelFile(job, formData) {
    const jobId = job._id;
    
    // Helper function to refetch job and update progress
    const updateJobProgress = async (progress, message) => {
      try {
        const freshJob = await DocumentExtractionJob.findById(jobId);
        if (!freshJob) {
          console.error(`Job ${jobId} not found during progress update`);
          return null;
        }
        await freshJob.updateProgress(progress, message);
        return freshJob;
      } catch (error) {
        console.error(`Error updating job progress for ${jobId}:`, error);
        return null;
      }
    };

    // Helper function to mark job as completed
    const markJobCompleted = async (result) => {
      try {
        const freshJob = await DocumentExtractionJob.findById(jobId);
        if (!freshJob) {
          console.error(`Job ${jobId} not found during completion`);
          return null;
        }
        await freshJob.markAsCompleted(result);
        return freshJob;
      } catch (error) {
        console.error(`Error marking job as completed for ${jobId}:`, error);
        return null;
      }
    };

    // Helper function to mark job as failed
    const markJobFailed = async (errorInfo) => {
      try {
        const freshJob = await DocumentExtractionJob.findById(jobId);
        if (!freshJob) {
          console.error(`Job ${jobId} not found during failure`);
          return null;
        }
        await freshJob.markAsFailed(errorInfo);
        return freshJob;
      } catch (error) {
        console.error(`Error marking job as failed for ${jobId}:`, error);
        return null;
      }
    };

    // Update progress - initial connection
    await updateJobProgress(10, 'Connecting to AI service...');

    const url = `${AI_SERVICE_URL}/api/documents/extract-excel-data`;
    
    // Prepare headers - include authorization if stored in metadata
    const headers = {
      ...formData.getHeaders(),
    };
    
    // Add authorization header if available in request metadata
    if (job.requestMetadata?.authorization) {
      headers['Authorization'] = job.requestMetadata.authorization;
    }

    try {
      // Update progress
      await updateJobProgress(20, 'Sending Excel file to AI service...');

      // Call AI service with longer timeout for large files
      // Ensure binary transmission by not overriding Content-Type
      const response = await axios({
        method: 'POST',
        url,
        data: formData,
        headers: {
          ...headers,
          // Don't set Content-Type - let FormData set it with boundary for binary transmission
        },
        timeout: 1800000, // 30 minutes timeout for large Excel files
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        // Ensure binary data is not transformed
        transformRequest: [(data) => {
          // If it's FormData, return as-is to preserve binary data
          if (data instanceof FormData) {
            return data;
          }
          return data;
        }],
      });

      // Update progress
      await updateJobProgress(90, 'Processing extraction results...');

      // Extract result data from response
      const result = response.data.data || response.data;

      // Mark as completed and store result (including extractionResult and resultMetadata)
      await markJobCompleted(result);

      // Save to DocumentExtraction if taxFilingId and clientId are available
      if (job.taxFilingId && job.clientId && result) {
        try {
          // Construct extraction result structure for DocumentExtraction
          // The result from Excel extraction might have a different structure
          // We need to wrap it in the expected format
          const extractionResultForDocumentExtraction = {
            extraction: {
              result: result
            },
            classification: result.classification ? {
              result: {
                classification: result.classification
              }
            } : null
          };

          // Get file info from job
          const fileInfo = {
            fileName: job.fileName,
            fileSize: job.fileSize,
            mimeType: job.mimeType,
            fileType: job.mimeType?.split('/')[1] || 'unknown',
            fileFormat: job.mimeType?.includes('spreadsheet') ? 'excel' : 
                       job.mimeType?.includes('pdf') ? 'pdf' : 'unknown'
          };

          // Save to DocumentExtraction (async, don't block)
          DocumentExtractionService.saveExtractionResultAsync(
            extractionResultForDocumentExtraction,
            {
              taxFilingId: job.taxFilingId.toString(),
              clientId: job.clientId.toString(),
              userId: job.userId.toString(),
              extractionJobId: job._id.toString(),
              fileInfo
            }
          );
        } catch (saveError) {
          console.error(`Error saving extraction result to DocumentExtraction for job ${jobId}:`, saveError);
          // Don't fail the job if save fails
        }
      }

      // If job has taxFilingId, map and save financial items to tax filing
      if (job.taxFilingId && result) {
        try {
          await updateJobProgress(95, 'Saving financial items to tax filing...');
          
          // Map extraction result to financial items
          const { plItems, bsItems } = this.mapExtractionResultToFinancialItems(result);
          
          // Update tax filing with mapped financial items
          if (plItems.length > 0 || bsItems.length > 0) {
            await TaxFilingService.updateTaxFilingFromExtraction(
              job.taxFilingId.toString(),
              { pLItems: plItems, bSItems: bsItems },
              job.userId.toString()
            );
            console.log(`Saved ${plItems.length} P&L items and ${bsItems.length} Balance Sheet items to tax filing ${job.taxFilingId}`);
          }
        } catch (error) {
          console.error(`Error saving financial items to tax filing ${job.taxFilingId}:`, error);
          // Don't fail the job if saving to tax filing fails - the result is still stored in the job
        }
      }
      
      console.log(`Excel file processing completed for job ${jobId}. Result stored with ${result?.extractedItems || result?.summary?.totalItems || 0} items.`);
    } catch (error) {
      console.error(`Error processing Excel file for job ${jobId}:`, error);
      
      // Determine error message and code
      let errorMessage = 'Failed to extract Excel data';
      let errorCode = 'EXTRACTION_ERROR';
      
      if (error.response) {
        // Server responded with error
        const errorData = error.response.data;
        errorMessage = errorData?.error?.message || errorData?.message || errorMessage;
        errorCode = errorData?.error?.code || errorCode;
      } else if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        errorMessage = 'Excel extraction timed out. The file may be too large or complex.';
        errorCode = 'EXTRACTION_TIMEOUT';
      } else if (error.code === 'ECONNRESET') {
        errorMessage = 'Connection was reset. Please try again.';
        errorCode = 'CONNECTION_ERROR';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      await markJobFailed({
        message: errorMessage,
        code: errorCode,
        details: {
          response: error.response?.data,
          status: error.response?.status,
          code: error.code
        }
      });
      
      throw error;
    }
  }

  /**
   * Process Excel file using streaming endpoint for real-time updates (DEPRECATED - use processExcelFile instead)
   * @param {Object} job - Job document
   * @param {FormData} formData - FormData with file
   * @returns {Promise<void>}
   */

  /**
   * Process regular file (non-Excel) using standard endpoint
   * @param {Object} job - Job document
   * @param {FormData} formData - FormData with file
   * @returns {Promise<void>}
   */
  static async processRegularFile(job, formData) {
    // Update progress
    await job.updateProgress(30, 'Sending document to AI service...');

    // Call AI service
    const url = `${AI_SERVICE_URL}/api/ai/documents/extract`;
    const response = await axios({
      method: 'POST',
      url,
      data: formData,
      headers: {
        ...formData.getHeaders(),
      },
      timeout: 600000, // 10 minutes timeout
    });

    // Update progress
    await job.updateProgress(80, 'Processing extraction results...');

    // Extract result data from response
    const result = response.data.data || response.data;

    // Mark as completed and store result (including extractionResult and resultMetadata)
    await job.markAsCompleted(result);

    // Save to DocumentExtraction if taxFilingId and clientId are available
    if (job.taxFilingId && job.clientId && result) {
      try {
        // Construct extraction result structure for DocumentExtraction
        const extractionResultForDocumentExtraction = {
          extraction: {
            result: result
          },
          classification: result.classification ? {
            result: {
              classification: result.classification
            }
          } : null
        };

        // Get file info from job
        const fileInfo = {
          fileName: job.fileName,
          fileSize: job.fileSize,
          mimeType: job.mimeType,
          fileType: job.mimeType?.split('/')[1] || 'unknown',
          fileFormat: job.mimeType?.includes('spreadsheet') ? 'excel' : 
                     job.mimeType?.includes('pdf') ? 'pdf' : 'unknown'
        };

        // Save to DocumentExtraction (async, don't block)
        DocumentExtractionService.saveExtractionResultAsync(
          extractionResultForDocumentExtraction,
          {
            taxFilingId: job.taxFilingId.toString(),
            clientId: job.clientId.toString(),
            userId: job.userId.toString(),
            extractionJobId: job._id.toString(),
            fileInfo
          }
        );
      } catch (saveError) {
        console.error(`Error saving extraction result to DocumentExtraction for job ${job._id}:`, saveError);
        // Don't fail the job if save fails
      }
    }
    
    console.log(`Regular file processing completed for job ${job._id}. Result stored.`);
  }

  /**
   * Add extraction success message to conversation
   * @param {Object} job - Job document
   * @param {Object} result - Extraction result
   * @returns {Promise<void>}
   */
  static async addExtractionSuccessMessage(job, result) {
    try {
      if (!job.taxFilingId) {
        return; // No tax filing ID, skip message
      }

      const conversationRepo = new TaxFilingConversationRepository();
      
      // Count extracted items
      const extractedItems = result?.extractedItems || result?.summary?.totalItems || 0;
      const fileName = job.fileName || 'document';
      
      // Create success message following AIChatAssistant.vue message structure
      // Use workflow confirmation format for better frontend compatibility
      const successMessage = {
        id: `extraction-success-${job._id}-${Date.now()}`,
        type: 'ai',
        content: `✅ **Document Extraction Completed Successfully!**\n\nYour document "${fileName}" has been successfully extracted and processed.\n\n**Extraction Summary:**\n• **${extractedItems}** items extracted\n• File: ${fileName}\n• Status: Ready for review\n\nYou can now review the extracted data and proceed with the tax filing workflow.`,
        timestamp: new Date(),
        specialistInfo: {
          name: 'AI Tax Assistant',
          expertise: 'Document extraction and data processing',
          description: 'AI assistant for document extraction and workflow guidance',
        },
        agentInfo: {
          agentType: 'processor',
          status: 'completed',
          agentName: 'Extraction Agent',
          progress: 100,
        },
        // Use workflow confirmation format for primary action (review step)
        isWorkflowConfirmation: true,
        workflowConfirmation: {
          stepId: 'review',
          stepTitle: 'Review & Validation',
          stepDescription: 'Review extracted data and validate accuracy',
          confidence: 1.0, // High confidence since extraction is complete
          confirmed: false,
        },
        actions: [
          {
            id: `action-review-${Date.now()}`,
            label: 'Review Extracted Data',
            action: 'navigate-to-review', // Will be reconstructed as function in frontend based on stepId
            variant: 'primary',
            stepId: 'review',
          },
        ],
      };

      // Add message to conversation
      await conversationRepo.addMessageToConversation(job.taxFilingId, successMessage);
      
      console.log(`Success message added to conversation for tax filing ${job.taxFilingId}`);
    } catch (error) {
      console.error(`Error adding extraction success message for job ${job._id}:`, error);
      // Don't throw - message failure shouldn't fail the job
    }
  }

  /**
   * Send completion notification
   * @param {Object} job - Job document
   * @param {boolean} success - Whether the job succeeded
   * @returns {Promise<void>}
   */
  static async sendCompletionNotification(job, success) {
    try {
      if (job.notificationSent) {
        return; // Already sent
      }

      const fileName = job.fileName;
      const title = success 
        ? 'Document Extraction Completed' 
        : 'Document Extraction Failed';
      
      const message = success
        ? `Your document "${fileName}" has been successfully extracted and processed.`
        : `Failed to extract text from "${fileName}". Please try again or contact support if the issue persists.`;

      const notificationData = {
        userId: job.userId,
        notificationType: 'document',
        category: success ? 'success' : 'error',
        priority: success ? 'medium' : 'high',
        title,
        message,
        shortMessage: success 
          ? `Extraction completed: ${fileName}`
          : `Extraction failed: ${fileName}`,
        relatedEntity: job.taxFilingId ? {
          entityType: 'TaxFiling',
          entityId: job.taxFilingId
        } : undefined,
        content: success ? {
          buttons: [{
            text: 'View Results',
            action: 'view',
            url: `/documents/extraction/${job._id}`,
            style: 'primary'
          }]
        } : undefined,
        sourceId: `extraction-job-${job._id}`,
        customData: {
          jobId: job._id.toString(),
          fileName: job.fileName
        }
      };

      await NotificationService.createBackgroundTaskNotification(notificationData);
      
      // Mark notification as sent
      job.notificationSent = true;
      await job.save();
    } catch (error) {
      console.error(`Error sending notification for job ${job._id}:`, error);
      // Don't throw - notification failure shouldn't fail the job
    }
  }

  /**
   * Get job by ID
   * @param {string} jobId - Job ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Job document
   */
  static async getJobById(jobId, userId) {
    // Note: fileBuffer is not needed for getJobById (used for status checks)
    // If fileBuffer is needed, use .select('+fileBuffer')
    const job = await DocumentExtractionJob.findById(jobId);
    
    if (!job) {
      throw new Error('JOB_NOT_FOUND');
    }

    // Check authorization
    if (job.userId.toString() !== userId.toString()) {
      throw new Error('UNAUTHORIZED');
    }

    return job;
  }

  /**
   * Get user's jobs
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of jobs
   */
  static async getUserJobs(userId, options = {}) {
    return DocumentExtractionJob.getUserJobs(userId, options);
  }

  /**
   * Cancel a job
   * @param {string} jobId - Job ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Updated job
   */
  static async cancelJob(jobId, userId) {
    const job = await this.getJobById(jobId, userId);

    if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      throw new Error('CANNOT_CANCEL_COMPLETED_JOB');
    }

    // Update job status to cancelled
    job.status = 'cancelled';
    job.completedAt = new Date();
    job.progressMessage = 'Job cancelled by user';
    // Clear file buffer to save memory
    job.fileBuffer = undefined;
    
    // Save the job
    await job.save();

    console.log(`Job ${jobId} cancelled successfully`);

    return job;
  }

  /**
   * Get active job by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object|null>} Active job or null
   */
  static async getActiveJobByTaxFilingId(taxFilingId, userId) {
    const job = await DocumentExtractionJob.findOne({
      taxFilingId,
      userId,
      status: { $in: ['pending', 'processing'] }
    }).sort({ createdAt: -1 });

    if (job && job.userId.toString() !== userId.toString()) {
      throw new Error('UNAUTHORIZED');
    }

    return job;
  }

  /**
   * Cancel active job by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object|null>} Cancelled job or null
   */
  static async cancelJobByTaxFilingId(taxFilingId, userId) {
    const job = await this.getActiveJobByTaxFilingId(taxFilingId, userId);
    
    if (!job) {
      return null;
    }

    if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      throw new Error('CANNOT_CANCEL_COMPLETED_JOB');
    }

    // Update job status to cancelled
    job.status = 'cancelled';
    job.completedAt = new Date();
    job.progressMessage = 'Job cancelled by user';
    // Clear file buffer to save memory
    job.fileBuffer = undefined;
    
    // Save the job
    await job.save();

    console.log(`Job ${job._id} cancelled successfully for tax filing ${taxFilingId}`);

    return job;
  }

  /**
   * Check if there's an active job for tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} True if active job exists
   */
  static async hasActiveJob(taxFilingId, userId) {
    const job = await this.getActiveJobByTaxFilingId(taxFilingId, userId);
    return job !== null;
  }
}

module.exports = DocumentExtractionJobService;

