const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createLlp,
  getLlps,
  getLlp,
  updateLlp,
  deleteLlp,
  getLlpsByStatus,
  validateLlpRegistration,
  getLlpPartners,
  addLlpPartner,
  removeLlpPartner,
  getLlpStatistics
} = require('../controllers/llpController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/llps:
 *   get:
 *     summary: Get all LLP records
 *     tags: [LLPs]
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
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by LLP status
 *       - in: query
 *         name: registrationNumber
 *         schema:
 *           type: string
 *         description: Filter by registration number
 *     responses:
 *       200:
 *         description: LLP records retrieved successfully
 *   post:
 *     summary: Create a new LLP record
 *     tags: [LLPs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: LLP record created successfully
 */
router.route('/')
  .get(getLlps)
  .post(authorize('admin', 'tax_preparer'), createLlp);

// Statistics route
router.get('/statistics', getLlpStatistics);

// Get LLPs by status
router.get('/status/:status', getLlpsByStatus);

// Validate LLP registration
router.post('/validate-registration', authorize('admin', 'tax_preparer'), validateLlpRegistration);

/**
 * @swagger
 * /api/llps/{id}:
 *   get:
 *     summary: Get an LLP record by ID
 *     tags: [LLPs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: LLP ID
 *     responses:
 *       200:
 *         description: LLP record retrieved successfully
 */
router.route('/:id')
  .get(getLlp)
  .put(authorize('admin', 'tax_preparer'), updateLlp)
  .delete(authorize('admin'), deleteLlp);

// Partner management routes
router.get('/:id/partners', getLlpPartners);
router.post('/:id/partners', authorize('admin', 'tax_preparer'), addLlpPartner);
router.delete('/:id/partners/:partnerId', authorize('admin', 'tax_preparer'), removeLlpPartner);

module.exports = router;