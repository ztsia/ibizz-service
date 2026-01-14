const express = require('express');
const router = express.Router();
const multer = require('multer');
const { auth: protect, authorize } = require('../middleware/auth');
const {
  importDocument,
  searchDocuments,
  getChunksBySectionAndDocument,
  getChunksBySection,
  getDocumentStats,
  deleteDocument,
  regenerateEmbeddings,
  checkSectionDocuments,
  getDocumentHistory,
  restoreVersion
} = require('../controllers/taxRuleDocumentController');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/tax-rule-documents/import:
 *   post:
 *     summary: Import PDF document and generate embeddings
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               documentName:
 *                 type: string
 *               section:
 *                 type: string
 *               chunkSize:
 *                 type: integer
 *               chunkOverlap:
 *                 type: integer
 *               regenerateEmbeddings:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Document imported successfully
 */
router.post('/import', authorize('admin', 'tax_preparer'), upload.single('file'), importDocument);

/**
 * @swagger
 * /api/tax-rule-documents/search:
 *   get:
 *     summary: Search documents using semantic search
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *         description: Search query
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Maximum number of results
 *       - in: query
 *         name: section
 *         schema:
 *           type: string
 *         description: Filter by section
 *       - in: query
 *         name: minSimilarity
 *         schema:
 *           type: number
 *         description: Minimum similarity score
 *     responses:
 *       200:
 *         description: Search completed successfully
 */
router.get('/search', searchDocuments);

/**
 * @swagger
 * /api/tax-rule-documents/section/{section}/document/{documentName}:
 *   get:
 *     summary: Get chunks by section and document name
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *         description: Section name
 *       - in: path
 *         name: documentName
 *         required: true
 *         schema:
 *           type: string
 *         description: Document name
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: skip
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Chunks retrieved successfully
 *   delete:
 *     summary: Delete document and all its chunks from a section
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *         description: Section name
 *       - in: path
 *         name: documentName
 *         required: true
 *         schema:
 *           type: string
 *         description: Document name
 *     responses:
 *       200:
 *         description: Document deleted successfully
 */
router.route('/section/:section/document/:documentName')
  .get(getChunksBySectionAndDocument)
  .delete(authorize('admin'), deleteDocument);

/**
 * @swagger
 * /api/tax-rule-documents/section/{section}/document/{documentName}/stats:
 *   get:
 *     summary: Get document statistics for a section and document
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *         description: Section name
 *       - in: path
 *         name: documentName
 *         required: true
 *         schema:
 *           type: string
 *         description: Document name
 *     responses:
 *       200:
 *         description: Document statistics retrieved successfully
 */
router.get('/section/:section/document/:documentName/stats', getDocumentStats);

/**
 * @swagger
 * /api/tax-rule-documents/section/{section}/document/{documentName}/regenerate-embeddings:
 *   post:
 *     summary: Regenerate embeddings for a document in a section
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *         description: Section name
 *       - in: path
 *         name: documentName
 *         required: true
 *         schema:
 *           type: string
 *         description: Document name
 *     responses:
 *       200:
 *         description: Embeddings regenerated successfully
 */
router.post('/section/:section/document/:documentName/regenerate-embeddings', authorize('admin'), regenerateEmbeddings);

/**
 * @swagger
 * /api/tax-rule-documents/section/{section}:
 *   get:
 *     summary: Get chunks by section
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *         description: Section name
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: skip
 *         schema:
 *           type: integer
 *       - in: query
 *         name: sectionNumber
 *         schema:
 *           type: string
 *       - in: query
 *         name: subsectionNumber
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Chunks retrieved successfully
 */
router.get('/section/:section', getChunksBySection);

/**
 * @swagger
 * /api/tax-rule-documents/check-section:
 *   get:
 *     summary: Check if section has documents (optionally check specific document)
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: documentName
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Section documents checked
 */
router.get('/check-section', checkSectionDocuments);

/**
 * @swagger
 * /api/tax-rule-documents/history:
 *   get:
 *     summary: Get document version history
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: documentName
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: section
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Document history retrieved
 */
router.get('/history', getDocumentHistory);

/**
 * @swagger
 * /api/tax-rule-documents/restore/:versionId:
 *   post:
 *     summary: Restore a version from history
 *     tags: [Tax Rule Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: versionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Version restored successfully
 */
router.post('/restore/:versionId', authorize('admin', 'tax_preparer'), restoreVersion);

module.exports = router;

