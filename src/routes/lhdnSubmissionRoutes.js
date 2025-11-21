const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createLhdnSubmission,
  getLhdnSubmissions,
  getLhdnSubmission,
  updateLhdnSubmission,
  deleteLhdnSubmission,
  getLhdnSubmissionsByUser,
  submitToLhdn,
  checkSubmissionStatus,
  retryLhdnSubmission,
  cancelLhdnSubmission,
  getLhdnSubmissionStats,
  downloadLhdnSubmissionFile,
  getPendingLhdnSubmissions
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
router.get('/statistics', getLhdnSubmissionStats);

// Get LHDN submissions by user
router.get('/user/:userId', getLhdnSubmissionsByUser);

// Get pending submissions
router.get('/pending', getPendingLhdnSubmissions);

// Submit to LHDN
router.post('/submit-to-lhdn', authorize('admin', 'tax_preparer'), submitToLhdn);

// Check submission status
router.get('/check-status/:id', checkSubmissionStatus);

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

// Cancel LHDN submission
router.post('/:id/cancel', authorize('admin', 'tax_preparer'), cancelLhdnSubmission);

// Download LHDN submission file
router.get('/:id/download', downloadLhdnSubmissionFile);

module.exports = router;