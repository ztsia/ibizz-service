const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createLhdnSubmission,
  getLhdnSubmissions,
  getLhdnSubmission,
  updateLhdnSubmission,
  deleteLhdnSubmission,
  getLhdnSubmissionsByCompany,
  getLhdnSubmissionsByStatus,
  submitToLhdn,
  retryLhdnSubmission,
  validateLhdnSubmission,
  getLhdnSubmissionStatistics
} = require('../controllers/lhdnSubmissionController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/lhdn-submissions:
 *   get:
 *     summary: Get all LHDN submission records
 *     tags: [LHDN Submissions]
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
 *         name: submissionStatus
 *         schema:
 *           type: string
 *         description: Filter by submission status
 *       - in: query
 *         name: submissionType
 *         schema:
 *           type: string
 *         description: Filter by submission type
 *     responses:
 *       200:
 *         description: LHDN submission records retrieved successfully
 *   post:
 *     summary: Create a new LHDN submission record
 *     tags: [LHDN Submissions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: LHDN submission record created successfully
 */
router.route('/')
  .get(getLhdnSubmissions)
  .post(authorize('admin', 'tax_preparer'), createLhdnSubmission);

// Statistics route
router.get('/statistics', getLhdnSubmissionStatistics);

// Get LHDN submissions by company
router.get('/company/:companyId', getLhdnSubmissionsByCompany);

// Get LHDN submissions by status
router.get('/status/:submissionStatus', getLhdnSubmissionsByStatus);

// Submit to LHDN
router.post('/submit-to-lhdn', authorize('admin', 'tax_preparer'), submitToLhdn);

// Validate LHDN submission
router.post('/validate', authorize('admin', 'tax_preparer'), validateLhdnSubmission);

/**
 * @swagger
 * /api/lhdn-submissions/{id}:
 *   get:
 *     summary: Get an LHDN submission record by ID
 *     tags: [LHDN Submissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: LHDN submission ID
 *     responses:
 *       200:
 *         description: LHDN submission record retrieved successfully
 */
router.route('/:id')
  .get(getLhdnSubmission)
  .put(authorize('admin', 'tax_preparer'), updateLhdnSubmission)
  .delete(authorize('admin'), deleteLhdnSubmission);

// Retry LHDN submission
router.post('/:id/retry', authorize('admin', 'tax_preparer'), retryLhdnSubmission);

module.exports = router;