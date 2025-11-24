const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const UserActionLog = require('../models/UserActionLog');

/**
 * @swagger
 * components:
 *   schemas:
 *     UserActionLog:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           description: Log entry ID
 *         userId:
 *           type: string
 *           description: User ID who performed the action
 *         username:
 *           type: string
 *           description: Username of the user
 *         action:
 *           type: string
 *           enum: [CREATE, READ, UPDATE, DELETE, LOGIN, LOGOUT]
 *           description: Type of action performed
 *         resource:
 *           type: string
 *           description: Resource type affected
 *         resourceId:
 *           type: string
 *           description: ID of the affected resource
 *         method:
 *           type: string
 *           description: HTTP method used
 *         endpoint:
 *           type: string
 *           description: API endpoint called
 *         description:
 *           type: string
 *           description: Human-readable description of the action
 *         details:
 *           type: object
 *           description: Additional details about the action
 *         ipAddress:
 *           type: string
 *           description: IP address of the user
 *         userAgent:
 *           type: string
 *           description: User agent string
 *         timestamp:
 *           type: string
 *           format: date-time
 *           description: When the action was performed
 */

/**
 * @swagger
 * /api/action-logs:
 *   get:
 *     summary: Get user's action logs
 *     tags: [ActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Number of logs per page
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *           enum: [CREATE, READ, UPDATE, DELETE, LOGIN, LOGOUT]
 *         description: Filter by action type
 *       - in: query
 *         name: resource
 *         schema:
 *           type: string
 *         description: Filter by resource type
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter logs from this date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter logs until this date
 *     responses:
 *       200:
 *         description: Action logs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UserActionLog'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     currentPage:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *                     totalLogs:
 *                       type: integer
 *                     hasNext:
 *                       type: boolean
 *                     hasPrev:
 *                       type: boolean
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get('/', auth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      action,
      resource,
      startDate,
      endDate
    } = req.query;

    // Build filter query
    const filter = { userId: req.user.id };

    if (action) {
      filter.action = action.toUpperCase();
    }

    if (resource) {
      filter.resource = resource.toLowerCase();
    }

    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) {
        filter.timestamp.$gte = new Date(startDate);
      }
      if (endDate) {
        filter.timestamp.$lte = new Date(endDate);
      }
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Get logs with pagination
    const [logs, totalLogs] = await Promise.all([
      UserActionLog.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      UserActionLog.countDocuments(filter)
    ]);

    const totalPages = Math.ceil(totalLogs / limitNum);

    res.json({
      success: true,
      data: logs,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalLogs,
        hasNext: pageNum < totalPages,
        hasPrev: pageNum > 1
      }
    });
  } catch (error) {
    console.error('Error fetching action logs:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching action logs',
      error: error.message
    });
  }
});

/**
 * @swagger
 * /api/action-logs/stats:
 *   get:
 *     summary: Get user's action statistics
 *     tags: [ActionLogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Number of days to include in statistics
 *     responses:
 *       200:
 *         description: Action statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalActions:
 *                       type: integer
 *                     actionsByType:
 *                       type: object
 *                     actionsByResource:
 *                       type: object
 *                     recentActivity:
 *                       type: array
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get('/stats', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const filter = {
      userId: req.user.id,
      timestamp: { $gte: startDate }
    };

    // Get aggregated statistics
    const [totalActions, actionsByType, actionsByResource, recentActivity] = await Promise.all([
      UserActionLog.countDocuments(filter),
      UserActionLog.aggregate([
        { $match: filter },
        { $group: { _id: '$action', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      UserActionLog.aggregate([
        { $match: filter },
        { $group: { _id: '$resource', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      UserActionLog.find(filter)
        .sort({ timestamp: -1 })
        .limit(10)
        .select('action resource description timestamp')
        .lean()
    ]);

    // Format the results
    const actionsByTypeObj = {};
    actionsByType.forEach(item => {
      actionsByTypeObj[item._id] = item.count;
    });

    const actionsByResourceObj = {};
    actionsByResource.forEach(item => {
      actionsByResourceObj[item._id] = item.count;
    });

    res.json({
      success: true,
      data: {
        totalActions,
        actionsByType: actionsByTypeObj,
        actionsByResource: actionsByResourceObj,
        recentActivity
      }
    });
  } catch (error) {
    console.error('Error fetching action statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching action statistics',
      error: error.message
    });
  }
});

module.exports = router;