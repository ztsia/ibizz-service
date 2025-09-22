const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createCompany,
  getCompanies,
  getCompany,
  updateCompany,
  deleteCompany,
  getCompaniesByType,
  getCompaniesByStatus,
  validateCompanyRegistration,
  getCompanyStatistics
} = require('../controllers/companyController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/companies:
 *   get:
 *     summary: Get all company records
 *     tags: [Companies]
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
 *         name: companyType
 *         schema:
 *           type: string
 *         description: Filter by company type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by company status
 *       - in: query
 *         name: registrationNumber
 *         schema:
 *           type: string
 *         description: Filter by registration number
 *     responses:
 *       200:
 *         description: Company records retrieved successfully
 *   post:
 *     summary: Create a new company record
 *     tags: [Companies]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Company record created successfully
 */
router.route('/')
  .get(getCompanies)
  .post(authorize('admin', 'tax_preparer'), createCompany);

// Statistics route
router.get('/statistics', getCompanyStatistics);

// Get companies by type
router.get('/type/:companyType', getCompaniesByType);

// Get companies by status
router.get('/status/:status', getCompaniesByStatus);

// Validate company registration
router.post('/validate-registration', authorize('admin', 'tax_preparer'), validateCompanyRegistration);

/**
 * @swagger
 * /api/companies/{id}:
 *   get:
 *     summary: Get a company record by ID
 *     tags: [Companies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Company ID
 *     responses:
 *       200:
 *         description: Company record retrieved successfully
 */
router.route('/:id')
  .get(getCompany)
  .put(authorize('admin', 'tax_preparer'), updateCompany)
  .delete(authorize('admin'), deleteCompany);

module.exports = router;