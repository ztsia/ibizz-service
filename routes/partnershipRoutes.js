const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createPartnership,
  getPartnerships,
  getPartnership,
  updatePartnership,
  deletePartnership,
  getPartnershipsByType,
  getPartnershipsByStatus,
  validatePartnershipRegistration,
  getPartnershipPartners,
  addPartner,
  removePartner,
  updatePartnerShare,
  getPartnershipStatistics
} = require('../controllers/partnershipController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/partnerships:
 *   get:
 *     summary: Get all partnership records
 *     tags: [Partnerships]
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
 *         name: partnershipType
 *         schema:
 *           type: string
 *         description: Filter by partnership type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by partnership status
 *     responses:
 *       200:
 *         description: Partnership records retrieved successfully
 *   post:
 *     summary: Create a new partnership record
 *     tags: [Partnerships]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Partnership record created successfully
 */
router.route('/')
  .get(getPartnerships)
  .post(authorize('admin', 'tax_preparer'), createPartnership);

// Statistics route
router.get('/statistics', getPartnershipStatistics);

// Get partnerships by type
router.get('/type/:partnershipType', getPartnershipsByType);

// Get partnerships by status
router.get('/status/:status', getPartnershipsByStatus);

// Validate partnership registration
router.post('/validate-registration', authorize('admin', 'tax_preparer'), validatePartnershipRegistration);

/**
 * @swagger
 * /api/partnerships/{id}:
 *   get:
 *     summary: Get a partnership record by ID
 *     tags: [Partnerships]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Partnership ID
 *     responses:
 *       200:
 *         description: Partnership record retrieved successfully
 */
router.route('/:id')
  .get(getPartnership)
  .put(authorize('admin', 'tax_preparer'), updatePartnership)
  .delete(authorize('admin'), deletePartnership);

// Partner management routes
router.get('/:id/partners', getPartnershipPartners);
router.post('/:id/partners', authorize('admin', 'tax_preparer'), addPartner);
router.delete('/:id/partners/:partnerId', authorize('admin', 'tax_preparer'), removePartner);
router.put('/:id/partners/:partnerId/share', authorize('admin', 'tax_preparer'), updatePartnerShare);

module.exports = router;