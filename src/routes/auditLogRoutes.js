const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createAuditLog,
  getAuditLogs,
  getAuditLog,
  updateAuditLog,
  deleteAuditLog,
  getAuditLogsByUser,
  getAuditLogsByAction,
  getAuditLogsByEntity,
  exportAuditLogs,
  getAuditLogStatistics
} = require('../controllers/auditLogController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/audit-logs:
 *   get:
 *     summary: Get all audit log records
 *     tags: [Audit Logs]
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
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Filter by action type
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *         description: Filter by entity type
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter by start date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter by end date
 *     responses:
 *       200:
 *         description: Audit log records retrieved successfully
 *   post:
 *     summary: Create a new audit log record
 *     tags: [Audit Logs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Audit log record created successfully
 */
router.route('/')
  .get(authorize('admin'), getAuditLogs)
  .post(createAuditLog);

// Statistics route
router.get('/statistics', authorize('admin'), getAuditLogStatistics);

// Get audit logs by user
router.get('/user/:userId', authorize('admin'), getAuditLogsByUser);

// Get audit logs by action
router.get('/action/:action', authorize('admin'), getAuditLogsByAction);

// Get audit logs by entity
router.get('/entity/:entityType', authorize('admin'), getAuditLogsByEntity);

// Export audit logs
router.post('/export', authorize('admin'), exportAuditLogs);

/**
 * @swagger
 * /api/audit-logs/{id}:
 *   get:
 *     summary: Get an audit log record by ID
 *     tags: [Audit Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Audit log ID
 *     responses:
 *       200:
 *         description: Audit log record retrieved successfully
 */
router.route('/:id')
  .get(authorize('admin'), getAuditLog)
  .put(authorize('admin'), updateAuditLog)
  .delete(authorize('admin'), deleteAuditLog);

module.exports = router;