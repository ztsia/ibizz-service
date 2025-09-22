const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createSsmDocument,
  getSsmDocuments,
  getSsmDocument,
  updateSsmDocument,
  deleteSsmDocument,
  getSsmDocumentsByCompany,
  getSsmDocumentsByType,
  validateSsmDocument,
  renewSsmDocument,
  getSsmDocumentStatistics
} = require('../controllers/ssmDocumentController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/ssm-documents:
 *   get:
 *     summary: Get all SSM document records
 *     tags: [SSM Documents]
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
 *         name: companyId
 *         schema:
 *           type: string
 *         description: Filter by company ID
 *       - in: query
 *         name: documentType
 *         schema:
 *           type: string
 *         description: Filter by document type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by document status
 *     responses:
 *       200:
 *         description: SSM document records retrieved successfully
 *   post:
 *     summary: Create a new SSM document record
 *     tags: [SSM Documents]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: SSM document record created successfully
 */
router.route('/')
  .get(getSsmDocuments)
  .post(authorize('admin', 'tax_preparer'), createSsmDocument);

// Statistics route
router.get('/statistics', getSsmDocumentStatistics);

// Get SSM documents by company
router.get('/company/:companyId', getSsmDocumentsByCompany);

// Get SSM documents by type
router.get('/type/:documentType', getSsmDocumentsByType);

// Validate SSM document
router.post('/validate', authorize('admin', 'tax_preparer'), validateSsmDocument);

/**
 * @swagger
 * /api/ssm-documents/{id}:
 *   get:
 *     summary: Get an SSM document record by ID
 *     tags: [SSM Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: SSM document ID
 *     responses:
 *       200:
 *         description: SSM document record retrieved successfully
 */
router.route('/:id')
  .get(getSsmDocument)
  .put(authorize('admin', 'tax_preparer'), updateSsmDocument)
  .delete(authorize('admin'), deleteSsmDocument);

// Renew SSM document
router.post('/:id/renew', authorize('admin', 'tax_preparer'), renewSsmDocument);

module.exports = router;