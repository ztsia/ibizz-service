const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createAiDocumentAnalysis,
  getAiDocumentAnalyses,
  getAiDocumentAnalysis,
  updateAiDocumentAnalysis,
  deleteAiDocumentAnalysis,
  analyzeDocument,
  reanalyzeDocument,
  getAnalysisByDocument,
  getAiDocumentAnalysisStatistics
} = require('../controllers/aiDocumentAnalysisController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/ai-document-analyses:
 *   get:
 *     summary: Get all AI document analyses
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page
 *       - in: query
 *         name: analysisStatus
 *         schema:
 *           type: string
 *         description: Filter by analysis status
 *       - in: query
 *         name: documentType
 *         schema:
 *           type: string
 *         description: Filter by document type
 *     responses:
 *       200:
 *         description: AI document analyses retrieved successfully
 *   post:
 *     summary: Create a new AI document analysis
 *     tags: [AI Document Analysis]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: AI document analysis created successfully
 */
router.route('/')
  .get(getAiDocumentAnalyses)
  .post(authorize('admin', 'tax_preparer'), createAiDocumentAnalysis);

// Statistics route
router.get('/statistics', getAiDocumentAnalysisStatistics);

// Document analysis actions
router.post('/analyze', authorize('admin', 'tax_preparer'), analyzeDocument);

// Get analysis by document
router.get('/document/:documentId', getAnalysisByDocument);

/**
 * @swagger
 * /api/ai-document-analyses/{id}:
 *   get:
 *     summary: Get an AI document analysis by ID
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
 */
router.route('/:id')
  .get(getAiDocumentAnalysis)
  .put(authorize('admin', 'tax_preparer'), updateAiDocumentAnalysis)
  .delete(authorize('admin'), deleteAiDocumentAnalysis);

// Reanalyze document
router.post('/:id/reanalyze', authorize('admin', 'tax_preparer'), reanalyzeDocument);

module.exports = router;