const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const AiDocumentAnalysisService = require('../services/aiDocumentAnalysisService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     AiDocumentAnalysis:
 *       type: object
 *       required:
 *         - documentId
 *         - userId
 *         - analysisType
 *         - aiModel
 *       properties:
 *         documentId:
 *           type: string
 *           description: Document ID being analyzed
 *         userId:
 *           type: string
 *           description: User ID who initiated the analysis
 *         analysisType:
 *           type: string
 *           enum: [text_extraction, data_extraction, classification, validation, summarization]
 *           description: Type of document analysis
 *         aiModel:
 *           type: string
 *           description: AI model used for analysis
 *         documentType:
 *           type: string
 *           description: Type of document (invoice, receipt, tax form, etc.)
 *         extractedData:
 *           type: object
 *           description: Data extracted from the document
 *         confidence:
 *           type: number
 *           description: Confidence score of the analysis
 *         status:
 *           type: string
 *           enum: [pending, processing, completed, failed]
 *           description: Analysis status
 *         errorMessage:
 *           type: string
 *           description: Error message if analysis failed
 *         processingTime:
 *           type: number
 *           description: Processing time in milliseconds
 *         cost:
 *           type: number
 *           description: Cost of the analysis
 *         validationResults:
 *           type: object
 *           description: Validation results if applicable
 *         metadata:
 *           type: object
 *           description: Additional analysis metadata
 */

/**
 * @swagger
 * /api/ai-document-analysis:
 *   get:
 *     summary: Get AI document analyses with filtering and pagination
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: documentId
 *         schema:
 *           type: string
 *         description: Filter by document ID
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: analysisType
 *         schema:
 *           type: string
 *           enum: [text_extraction, data_extraction, classification, validation, summarization]
 *         description: Filter by analysis type
 *       - in: query
 *         name: aiModel
 *         schema:
 *           type: string
 *         description: Filter by AI model
 *       - in: query
 *         name: documentType
 *         schema:
 *           type: string
 *         description: Filter by document type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, processing, completed, failed]
 *         description: Filter by status
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Items per page
 *     responses:
 *       200:
 *         description: AI document analyses retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('documentId').optional().isMongoId().withMessage('Invalid document ID'),
    query('userId').optional().isMongoId().withMessage('Invalid user ID'),
    query('analysisType').optional().isIn(['text_extraction', 'data_extraction', 'classification', 'validation', 'summarization']).withMessage('Invalid analysis type'),
    query('aiModel').optional().isString().withMessage('AI model must be a string'),
    query('documentType').optional().isString().withMessage('Document type must be a string'),
    query('status').optional().isIn(['pending', 'processing', 'completed', 'failed']).withMessage('Invalid status'),
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        documentId: req.query.documentId,
        userId: req.query.userId,
        analysisType: req.query.analysisType,
        aiModel: req.query.aiModel,
        documentType: req.query.documentType,
        status: req.query.status
      };

      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 10
      };

      const result = await AiDocumentAnalysisService.getAiDocumentAnalyses(
        filters, 
        pagination, 
        req.user.role, 
        req.user.id
      );

      apiResponse(res, 200, 'AI document analyses retrieved successfully', result);
    } catch (error) {
      console.error('Error getting AI document analyses:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/{id}:
 *   get:
 *     summary: Get AI document analysis by ID
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI document analysis ID
 *     responses:
 *       200:
 *         description: AI document analysis retrieved successfully
 *       404:
 *         description: AI document analysis not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI document analysis ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiDocumentAnalysis = await AiDocumentAnalysisService.getAiDocumentAnalysisById(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI document analysis retrieved successfully', aiDocumentAnalysis);
    } catch (error) {
      console.error('Error getting AI document analysis:', error);
      if (error.message === 'AI_DOCUMENT_ANALYSIS_NOT_FOUND') {
        return apiResponse(res, 404, 'AI document analysis not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis:
 *   post:
 *     summary: Create a new AI document analysis
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - documentId
 *               - analysisType
 *               - aiModel
 *             properties:
 *               documentId:
 *                 type: string
 *                 description: Document ID being analyzed
 *               analysisType:
 *                 type: string
 *                 enum: [text_extraction, data_extraction, classification, validation, summarization]
 *                 description: Type of document analysis
 *               aiModel:
 *                 type: string
 *                 description: AI model used for analysis
 *               documentType:
 *                 type: string
 *                 description: Type of document
 *               extractedData:
 *                 type: object
 *                 description: Data extracted from the document
 *               confidence:
 *                 type: number
 *                 description: Confidence score of the analysis
 *               processingTime:
 *                 type: number
 *                 description: Processing time in milliseconds
 *               cost:
 *                 type: number
 *                 description: Cost of the analysis
 *               validationResults:
 *                 type: object
 *                 description: Validation results if applicable
 *               metadata:
 *                 type: object
 *                 description: Additional analysis metadata
 *     responses:
 *       201:
 *         description: AI document analysis created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    body('documentId').isMongoId().withMessage('Invalid document ID'),
    body('analysisType').isIn(['text_extraction', 'data_extraction', 'classification', 'validation', 'summarization']).withMessage('Invalid analysis type'),
    body('aiModel').isString().notEmpty().withMessage('AI model is required'),
    body('documentType').optional().isString().withMessage('Document type must be a string'),
    body('extractedData').optional().isObject().withMessage('Extracted data must be an object'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('processingTime').optional().isInt({ min: 0 }).withMessage('Processing time must be a non-negative integer'),
    body('cost').optional().isFloat({ min: 0 }).withMessage('Cost must be a non-negative number'),
    body('validationResults').optional().isObject().withMessage('Validation results must be an object'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiDocumentAnalysis = await AiDocumentAnalysisService.createAiDocumentAnalysis(
        req.body,
        req.user.id
      );

      apiResponse(res, 201, 'AI document analysis created successfully', aiDocumentAnalysis);
    } catch (error) {
      console.error('Error creating AI document analysis:', error);
      if (error.message === 'DOCUMENT_NOT_FOUND') {
        return apiResponse(res, 404, 'Document not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/{id}:
 *   put:
 *     summary: Update AI document analysis
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI document analysis ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               extractedData:
 *                 type: object
 *                 description: Data extracted from the document
 *               confidence:
 *                 type: number
 *                 description: Confidence score of the analysis
 *               status:
 *                 type: string
 *                 enum: [pending, processing, completed, failed]
 *                 description: Analysis status
 *               errorMessage:
 *                 type: string
 *                 description: Error message if analysis failed
 *               processingTime:
 *                 type: number
 *                 description: Processing time in milliseconds
 *               cost:
 *                 type: number
 *                 description: Cost of the analysis
 *               validationResults:
 *                 type: object
 *                 description: Validation results if applicable
 *               metadata:
 *                 type: object
 *                 description: Additional analysis metadata
 *     responses:
 *       200:
 *         description: AI document analysis updated successfully
 *       404:
 *         description: AI document analysis not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.put('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI document analysis ID'),
    body('extractedData').optional().isObject().withMessage('Extracted data must be an object'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('status').optional().isIn(['pending', 'processing', 'completed', 'failed']).withMessage('Invalid status'),
    body('errorMessage').optional().isString().withMessage('Error message must be a string'),
    body('processingTime').optional().isInt({ min: 0 }).withMessage('Processing time must be a non-negative integer'),
    body('cost').optional().isFloat({ min: 0 }).withMessage('Cost must be a non-negative number'),
    body('validationResults').optional().isObject().withMessage('Validation results must be an object'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiDocumentAnalysis = await AiDocumentAnalysisService.updateAiDocumentAnalysis(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI document analysis updated successfully', aiDocumentAnalysis);
    } catch (error) {
      console.error('Error updating AI document analysis:', error);
      if (error.message === 'AI_DOCUMENT_ANALYSIS_NOT_FOUND') {
        return apiResponse(res, 404, 'AI document analysis not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/{id}:
 *   delete:
 *     summary: Delete AI document analysis
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI document analysis ID
 *     responses:
 *       200:
 *         description: AI document analysis deleted successfully
 *       404:
 *         description: AI document analysis not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.delete('/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid AI document analysis ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      await AiDocumentAnalysisService.deleteAiDocumentAnalysis(
        req.params.id,
        req.user.role
      );

      apiResponse(res, 200, 'AI document analysis deleted successfully');
    } catch (error) {
      console.error('Error deleting AI document analysis:', error);
      if (error.message === 'AI_DOCUMENT_ANALYSIS_NOT_FOUND') {
        return apiResponse(res, 404, 'AI document analysis not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/{id}/reprocess:
 *   post:
 *     summary: Reprocess AI document analysis
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI document analysis ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               aiModel:
 *                 type: string
 *                 description: AI model to use for reprocessing
 *               analysisType:
 *                 type: string
 *                 enum: [text_extraction, data_extraction, classification, validation, summarization]
 *                 description: Analysis type for reprocessing
 *     responses:
 *       200:
 *         description: AI document analysis reprocessed successfully
 *       404:
 *         description: AI document analysis not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/reprocess',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI document analysis ID'),
    body('aiModel').optional().isString().withMessage('AI model must be a string'),
    body('analysisType').optional().isIn(['text_extraction', 'data_extraction', 'classification', 'validation', 'summarization']).withMessage('Invalid analysis type')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiDocumentAnalysis = await AiDocumentAnalysisService.reprocessAiDocumentAnalysis(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI document analysis reprocessed successfully', aiDocumentAnalysis);
    } catch (error) {
      console.error('Error reprocessing AI document analysis:', error);
      if (error.message === 'AI_DOCUMENT_ANALYSIS_NOT_FOUND') {
        return apiResponse(res, 404, 'AI document analysis not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/document/{documentId}:
 *   get:
 *     summary: Get AI document analyses by document ID
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *         description: Document ID
 *     responses:
 *       200:
 *         description: AI document analyses retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/document/:documentId',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('documentId').isMongoId().withMessage('Invalid document ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiDocumentAnalyses = await AiDocumentAnalysisService.getAiDocumentAnalysesByDocument(
        req.params.documentId,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI document analyses retrieved successfully', aiDocumentAnalyses);
    } catch (error) {
      console.error('Error getting AI document analyses by document:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/statistics:
 *   get:
 *     summary: Get AI document analysis statistics
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: analysisType
 *         schema:
 *           type: string
 *           enum: [text_extraction, data_extraction, classification, validation, summarization]
 *         description: Filter by analysis type
 *       - in: query
 *         name: aiModel
 *         schema:
 *           type: string
 *         description: Filter by AI model
 *       - in: query
 *         name: documentType
 *         schema:
 *           type: string
 *         description: Filter by document type
 *       - in: query
 *         name: dateRange[start]
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for filtering
 *       - in: query
 *         name: dateRange[end]
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for filtering
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/statistics',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('userId').optional().isMongoId().withMessage('Invalid user ID'),
    query('analysisType').optional().isIn(['text_extraction', 'data_extraction', 'classification', 'validation', 'summarization']).withMessage('Invalid analysis type'),
    query('aiModel').optional().isString().withMessage('AI model must be a string'),
    query('documentType').optional().isString().withMessage('Document type must be a string'),
    query('dateRange[start]').optional().isISO8601().withMessage('Invalid start date'),
    query('dateRange[end]').optional().isISO8601().withMessage('Invalid end date')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        userId: req.query.userId,
        analysisType: req.query.analysisType,
        aiModel: req.query.aiModel,
        documentType: req.query.documentType,
        dateRange: {
          start: req.query['dateRange[start]'],
          end: req.query['dateRange[end]']
        }
      };

      const statistics = await AiDocumentAnalysisService.getAiDocumentAnalysisStatistics(
        filters,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Statistics retrieved successfully', statistics);
    } catch (error) {
      console.error('Error getting AI document analysis statistics:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/ai-document-analysis/{id}/validate:
 *   post:
 *     summary: Validate AI document analysis results
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: AI document analysis ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - validationRules
 *             properties:
 *               validationRules:
 *                 type: object
 *                 description: Validation rules to apply
 *               correctedData:
 *                 type: object
 *                 description: Manually corrected data if any
 *     responses:
 *       200:
 *         description: AI document analysis validated successfully
 *       404:
 *         description: AI document analysis not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/validate',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid AI document analysis ID'),
    body('validationRules').isObject().withMessage('Validation rules must be an object'),
    body('correctedData').optional().isObject().withMessage('Corrected data must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const aiDocumentAnalysis = await AiDocumentAnalysisService.validateAiDocumentAnalysis(
        req.params.id,
        req.body.validationRules,
        req.body.correctedData,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'AI document analysis validated successfully', aiDocumentAnalysis);
    } catch (error) {
      console.error('Error validating AI document analysis:', error);
      if (error.message === 'AI_DOCUMENT_ANALYSIS_NOT_FOUND') {
        return apiResponse(res, 404, 'AI document analysis not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

module.exports = router;