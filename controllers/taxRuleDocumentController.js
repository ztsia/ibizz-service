const { body, param, query, validationResult } = require('express-validator');
const TaxRuleDocumentService = require('../services/taxRuleDocumentService');
const ApiResponse = require('../utils/apiResponse');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

const taxRuleDocumentService = new TaxRuleDocumentService();

/**
 * Import PDF document with SSE progress updates
 */
const importDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    if (!req.file) {
      return ApiResponse.error(res, 'PDF file is required', 400);
    }

    const {
      documentName = req.file.originalname,
      section = 'SECTION 39',
      regenerateEmbeddings = false,
      useSSE = 'false'
    } = req.body;

    // Use buffer from memory storage
    if (!req.file.buffer) {
      return ApiResponse.error(res, 'File buffer is required', 400);
    }

    // Get the user's JWT token from the request headers
    const authToken = req.header('Authorization');

    // If SSE is requested, set up streaming response
    if (useSSE === 'true' || useSSE === true) {
      // Set SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      
      // Send initial connection message
      res.write(`: connected\n\n`);

      // Progress callback for SSE
      const onProgress = (progress, message, data = {}) => {
        if (!res.writableEnded && res.writable) {
          try {
            const progressData = {
              progress,
              message,
              ...data,
              timestamp: new Date().toISOString()
            };
            const eventData = `event: progress\ndata: ${JSON.stringify(progressData)}\n\n`;
            res.write(eventData);
            // Force flush to ensure data is sent immediately
            if (typeof res.flush === 'function') {
              res.flush();
            }
          } catch (error) {
            logger.error('Error sending progress event:', error);
          }
        }
      };

      // Process import in background with progress updates
      taxRuleDocumentService.importDocument(
        req.file.buffer,
        documentName,
        req.user.id,
        {
          section,
          regenerateEmbeddings: regenerateEmbeddings === 'true' || regenerateEmbeddings === true,
          filename: req.file.originalname,
          authToken,
          onProgress
        }
      ).then(result => {
        if (!res.writableEnded) {
          res.write(`event: complete\ndata: ${JSON.stringify({ success: true, ...result })}\n\n`);
          res.end();
        }
      }).catch(error => {
        logger.error('Error importing document:', error);
        if (!res.writableEnded) {
          res.write(`event: error\ndata: ${JSON.stringify({ success: false, error: error.message })}\n\n`);
          res.end();
        }
      });

      // Handle client disconnect
      req.on('close', () => {
        if (!res.writableEnded) {
          res.end();
        }
      });

      return;
    }

    // Regular non-SSE import
    const result = await taxRuleDocumentService.importDocument(
      req.file.buffer,
      documentName,
      req.user.id,
      {
        section,
        regenerateEmbeddings: regenerateEmbeddings === 'true' || regenerateEmbeddings === true,
        filename: req.file.originalname,
        authToken
      }
    );

    return ApiResponse.success(res, 'Document imported successfully', result, 201);
  } catch (error) {
    logger.error('Error importing document:', error);
    return ApiResponse.internalError(res, error.message || 'Failed to import document', process.env.NODE_ENV === 'development' ? error.stack : null);
  }
};

/**
 * Search documents using semantic search
 */
const searchDocuments = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const {
      query: searchQuery,
      limit = 10,
      section,
      minSimilarity = 0.7
    } = req.query;

    if (!searchQuery) {
      return ApiResponse.error(res, 'Search query is required', 400);
    }

    const metadata = {};
    if (req.query.sectionNumber) metadata.sectionNumber = req.query.sectionNumber;
    if (req.query.category) metadata.category = req.query.category;
    if (req.query.effectiveYear) metadata.effectiveYear = parseInt(req.query.effectiveYear);

    const result = await taxRuleDocumentService.search(searchQuery, {
      limit: parseInt(limit),
      section,
      minSimilarity: parseFloat(minSimilarity),
      metadata
    });

    return ApiResponse.success(res, 'Search completed successfully', result);
  } catch (error) {
    logger.error('Error searching documents:', error);
    return ApiResponse.error(res, error.message || 'Internal server error', 500);
  }
};

/**
 * Get chunks by section and document
 */
const getChunksBySectionAndDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { section, documentName } = req.params;
    const {
      limit,
      skip = 0
    } = req.query;

    const result = await taxRuleDocumentService.getChunksByDocument(documentName, {
      section,
      limit: limit ? parseInt(limit) : undefined,
      skip: parseInt(skip)
    });

    return ApiResponse.success(res, 'Chunks retrieved successfully', result);
  } catch (error) {
    logger.error('Error getting chunks by section and document:', error);
    return ApiResponse.error(res, error.message || 'Internal server error', 500);
  }
};

/**
 * Get chunks by section
 */
const getChunksBySection = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { section } = req.params;
    const {
      limit,
      skip = 0,
      sectionNumber,
      subsectionNumber
    } = req.query;

    const metadata = {};
    if (sectionNumber) metadata.sectionNumber = sectionNumber;
    if (subsectionNumber) metadata.subsectionNumber = subsectionNumber;

    const result = await taxRuleDocumentService.getChunksBySection(section, {
      limit: limit ? parseInt(limit) : undefined,
      skip: parseInt(skip),
      metadata
    });

    return ApiResponse.success(res, 'Chunks retrieved successfully', result);
  } catch (error) {
    logger.error('Error getting chunks by section:', error);
    return ApiResponse.error(res, error.message || 'Internal server error', 500);
  }
};

/**
 * Get document statistics for a section and document
 */
const getDocumentStats = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { section, documentName } = req.params;

    const result = await taxRuleDocumentService.getDocumentStats(section, documentName);

    return ApiResponse.success(res, 'Document statistics retrieved successfully', result);
  } catch (error) {
    logger.error('Error getting document stats:', error);
    return ApiResponse.error(res, error.message || 'Internal server error', 500);
  }
};

/**
 * Delete document from a section
 */
const deleteDocument = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { section, documentName } = req.params;

    const result = await taxRuleDocumentService.deleteDocument(section, documentName);

    return ApiResponse.success(res, 'Document deleted successfully', result);
  } catch (error) {
    logger.error('Error deleting document:', error);
    return ApiResponse.error(res, error.message || 'Internal server error', 500);
  }
};

/**
 * Regenerate embeddings for a document in a section
 */
const regenerateEmbeddings = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { section, documentName } = req.params;

    const result = await taxRuleDocumentService.regenerateEmbeddings(section, documentName, req.user.id);

    return ApiResponse.success(res, 'Embeddings regenerated successfully', result);
  } catch (error) {
    logger.error('Error regenerating embeddings:', error);
    return ApiResponse.error(res, error.message || 'Internal server error', 500);
  }
};

// Validation middleware
const validateSection = [
  param('section').notEmpty().withMessage('Section is required')
];

const validateSectionAndDocument = [
  param('section').notEmpty().withMessage('Section is required'),
  param('documentName').notEmpty().withMessage('Document name is required')
];

const validateSearchQuery = [
  query('query').notEmpty().withMessage('Search query is required'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('minSimilarity').optional().isFloat({ min: 0, max: 1 }).withMessage('Min similarity must be between 0 and 1')
];

const validateImportDocument = [
  body('documentName').optional().isString().withMessage('Document name must be a string'),
  body('section').optional().isString().withMessage('Section must be a string'),
  body('chunkSize').optional().isInt({ min: 100, max: 5000 }).withMessage('Chunk size must be between 100 and 5000'),
  body('chunkOverlap').optional().isInt({ min: 0, max: 1000 }).withMessage('Chunk overlap must be between 0 and 1000'),
  body('regenerateEmbeddings').optional().isBoolean().withMessage('Regenerate embeddings must be a boolean')
];

/**
 * Check if section has documents (and optionally check specific document)
 */
const checkSectionDocuments = async (req, res) => {
  try {
    const { section, documentName } = req.query;
    
    if (!section) {
      return ApiResponse.error(res, 'Section is required', 400);
    }

    const result = await taxRuleDocumentService.checkSectionDocuments(section, documentName || null);
    return ApiResponse.success(res, result, 'Section documents checked');
  } catch (error) {
    logger.error('Error checking section documents:', error);
    return ApiResponse.internalError(res, error.message || 'Failed to check section documents');
  }
};

/**
 * Get document version history
 */
const getDocumentHistory = async (req, res) => {
  try {
    const { documentName, section } = req.query;
    
    if (!documentName || !section) {
      return ApiResponse.error(res, 'Document name and section are required', 400);
    }

    const history = await taxRuleDocumentService.getDocumentHistory(section, documentName);
    return ApiResponse.success(res, history, 'Document history retrieved');
  } catch (error) {
    logger.error('Error getting document history:', error);
    return ApiResponse.internalError(res, error.message || 'Failed to get document history');
  }
};

/**
 * Restore a version from history
 */
const restoreVersion = async (req, res) => {
  try {
    const { versionId } = req.params;
    
    if (!versionId) {
      return ApiResponse.error(res, 'Version ID is required', 400);
    }

    const result = await taxRuleDocumentService.restoreVersion(versionId, req.user.id);
    return ApiResponse.success(res, result, 'Version restored successfully');
  } catch (error) {
    logger.error('Error restoring version:', error);
    return ApiResponse.internalError(res, error.message || 'Failed to restore version');
  }
};

module.exports = {
  importDocument: [...validateImportDocument, importDocument],
  searchDocuments: [...validateSearchQuery, searchDocuments],
  getChunksBySectionAndDocument: [...validateSectionAndDocument, getChunksBySectionAndDocument],
  getChunksBySection: [...validateSection, getChunksBySection],
  getDocumentStats: [...validateSectionAndDocument, getDocumentStats],
  deleteDocument: [...validateSectionAndDocument, deleteDocument],
  regenerateEmbeddings: [...validateSectionAndDocument, regenerateEmbeddings],
  checkSectionDocuments,
  getDocumentHistory,
  restoreVersion
};

