const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createReport,
  getReports,
  getReport,
  updateReport,
  deleteReport,
  getReportsByType,
  getReportsByCompany,
  generateReport,
  downloadReport,
  scheduleReport,
  getReportStatistics
} = require('../controllers/reportController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/reports:
 *   get:
 *     summary: Get all report records
 *     tags: [Reports]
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
 *         name: reportType
 *         schema:
 *           type: string
 *         description: Filter by report type
 *       - in: query
 *         name: companyId
 *         schema:
 *           type: string
 *         description: Filter by company ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by report status
 *     responses:
 *       200:
 *         description: Report records retrieved successfully
 *   post:
 *     summary: Create a new report record
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Report record created successfully
 */
router.route('/')
  .get(getReports)
  .post(authorize('admin', 'tax_preparer'), createReport);

// Statistics route
router.get('/statistics', getReportStatistics);

// Get reports by type
router.get('/type/:reportType', getReportsByType);

// Get reports by company
router.get('/company/:companyId', getReportsByCompany);

// Generate report
router.post('/generate', authorize('admin', 'tax_preparer'), generateReport);

// Schedule report
router.post('/schedule', authorize('admin', 'tax_preparer'), scheduleReport);

/**
 * @swagger
 * /api/reports/{id}:
 *   get:
 *     summary: Get a report record by ID
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Report ID
 *     responses:
 *       200:
 *         description: Report record retrieved successfully
 */
router.route('/:id')
  .get(getReport)
  .put(authorize('admin', 'tax_preparer'), updateReport)
  .delete(authorize('admin'), deleteReport);

// Download report
router.get('/:id/download', downloadReport);

module.exports = router;