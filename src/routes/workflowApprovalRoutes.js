const express = require('express');
const router = express.Router();
const workflowApprovalController = require('../controllers/workflowApprovalController');
const { auth: authenticate, authorize } = require('../middleware/auth');
const { body, param, query } = require('express-validator');

/**
 * @swagger
 * components:
 *   schemas:
 *     WorkflowApproval:
 *       type: object
 *       required:
 *         - workflowInstanceId
 *         - approver
 *         - approvalType
 *       properties:
 *         _id:
 *           type: string
 *           description: The auto-generated id of the workflow approval
 *         workflowInstanceId:
 *           type: string
 *           description: Reference to the workflow instance
 *         stepExecutionId:
 *           type: string
 *           description: Reference to the step execution
 *         requestedBy:
 *           type: string
 *           description: User who requested the approval
 *         approver:
 *           type: string
 *           description: User assigned to approve
 *         status:
 *           type: string
 *           enum: [pending, approved, rejected, cancelled]
 *           description: Approval status
 *         approvalType:
 *           type: string
 *           description: Type of approval required
 *         approvalData:
 *           type: object
 *           description: Data related to the approval
 *         comments:
 *           type: string
 *           description: Comments from approver
 *         requestedAt:
 *           type: string
 *           format: date-time
 *           description: When approval was requested
 *         respondedAt:
 *           type: string
 *           format: date-time
 *           description: When approval was responded to
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * tags:
 *   name: WorkflowApprovals
 *   description: Workflow approval management
 */

// Validation middleware
const validateWorkflowApproval = [
  body('workflowInstanceId')
    .notEmpty()
    .withMessage('Workflow instance ID is required')
    .isMongoId()
    .withMessage('Invalid workflow instance ID format'),
  body('stepExecutionId')
    .optional()
    .isMongoId()
    .withMessage('Invalid step execution ID format'),
  body('approver')
    .notEmpty()
    .withMessage('Approver is required')
    .isMongoId()
    .withMessage('Invalid approver ID format'),
  body('approvalType')
    .notEmpty()
    .withMessage('Approval type is required')
    .isString()
    .withMessage('Approval type must be a string'),
  body('approvalData')
    .optional()
    .isObject()
    .withMessage('Approval data must be an object'),
  body('comments')
    .optional()
    .isString()
    .withMessage('Comments must be a string')
];

const validateWorkflowApprovalUpdate = [
  body('workflowInstanceId')
    .optional()
    .isMongoId()
    .withMessage('Invalid workflow instance ID format'),
  body('stepExecutionId')
    .optional()
    .isMongoId()
    .withMessage('Invalid step execution ID format'),
  body('approver')
    .optional()
    .isMongoId()
    .withMessage('Invalid approver ID format'),
  body('approvalType')
    .optional()
    .isString()
    .withMessage('Approval type must be a string'),
  body('approvalData')
    .optional()
    .isObject()
    .withMessage('Approval data must be an object'),
  body('comments')
    .optional()
    .isString()
    .withMessage('Comments must be a string')
];

const validateApprovalResponse = [
  body('comments')
    .optional()
    .isString()
    .withMessage('Comments must be a string')
];

const validateCancelRequest = [
  body('reason')
    .optional()
    .isString()
    .withMessage('Reason must be a string')
];

const validateMongoId = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ID format')
];

const validateWorkflowInstanceId = [
  param('workflowInstanceId')
    .isMongoId()
    .withMessage('Invalid workflow instance ID format')
];

/**
 * @swagger
 * /api/workflow-approvals:
 *   post:
 *     summary: Create a new workflow approval request
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkflowApproval'
 *     responses:
 *       201:
 *         description: Workflow approval request created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowApproval'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       500:
 *         description: Internal server error
 */
router.post('/', 
  authenticate, 
  authorize(['admin', 'tax_preparer']), 
  validateWorkflowApproval, 
  workflowApprovalController.createApprovalRequest
);

/**
 * @swagger
 * /api/workflow-approvals:
 *   get:
 *     summary: Get all workflow approvals with filtering
 *     tags: [WorkflowApprovals]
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
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected, cancelled]
 *         description: Filter by approval status
 *       - in: query
 *         name: approvalType
 *         schema:
 *           type: string
 *         description: Filter by approval type
 *       - in: query
 *         name: workflowInstanceId
 *         schema:
 *           type: string
 *         description: Filter by workflow instance ID
 *     responses:
 *       200:
 *         description: Workflow approvals retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 approvals:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/WorkflowApproval'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticate, 
  workflowApprovalController.getApprovals
);

/**
 * @swagger
 * /api/workflow-approvals/pending:
 *   get:
 *     summary: Get pending approvals for current user
 *     tags: [WorkflowApprovals]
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
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: Pending approvals retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 approvals:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/WorkflowApproval'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/pending', 
  authenticate, 
  workflowApprovalController.getPendingApprovals
);

/**
 * @swagger
 * /api/workflow-approvals/{id}:
 *   get:
 *     summary: Get workflow approval by ID
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow approval ID
 *     responses:
 *       200:
 *         description: Workflow approval retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowApproval'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Workflow approval not found
 *       500:
 *         description: Internal server error
 */
router.get('/:id', 
  authenticate, 
  validateMongoId, 
  workflowApprovalController.getApprovalById
);

/**
 * @swagger
 * /api/workflow-approvals/{id}:
 *   put:
 *     summary: Update workflow approval
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow approval ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkflowApproval'
 *     responses:
 *       200:
 *         description: Workflow approval updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowApproval'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Workflow approval not found
 *       500:
 *         description: Internal server error
 */
router.put('/:id', 
  authenticate, 
  validateMongoId, 
  validateWorkflowApprovalUpdate, 
  workflowApprovalController.updateApproval
);

/**
 * @swagger
 * /api/workflow-approvals/{id}:
 *   delete:
 *     summary: Delete workflow approval
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow approval ID
 *     responses:
 *       200:
 *         description: Workflow approval deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Workflow approval not found
 *       500:
 *         description: Internal server error
 */
router.delete('/:id', 
  authenticate, 
  validateMongoId, 
  workflowApprovalController.deleteApproval
);

/**
 * @swagger
 * /api/workflow-approvals/{id}/approve:
 *   post:
 *     summary: Approve a workflow approval request
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow approval ID
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               comments:
 *                 type: string
 *                 description: Optional comments for the approval
 *     responses:
 *       200:
 *         description: Workflow approval approved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowApproval'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Workflow approval not found
 *       500:
 *         description: Internal server error
 */
router.post('/:id/approve', 
  authenticate, 
  validateMongoId, 
  validateApprovalResponse, 
  workflowApprovalController.approveRequest
);

/**
 * @swagger
 * /api/workflow-approvals/{id}/reject:
 *   post:
 *     summary: Reject a workflow approval request
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow approval ID
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               comments:
 *                 type: string
 *                 description: Optional comments for the rejection
 *     responses:
 *       200:
 *         description: Workflow approval rejected successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowApproval'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Workflow approval not found
 *       500:
 *         description: Internal server error
 */
router.post('/:id/reject', 
  authenticate, 
  validateMongoId, 
  validateApprovalResponse, 
  workflowApprovalController.rejectRequest
);

/**
 * @swagger
 * /api/workflow-approvals/{id}/cancel:
 *   post:
 *     summary: Cancel a pending approval request
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow approval ID
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 description: Reason for cancellation
 *     responses:
 *       200:
 *         description: Workflow approval cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowApproval'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Workflow approval not found
 *       500:
 *         description: Internal server error
 */
router.post('/:id/cancel', 
  authenticate, 
  validateMongoId, 
  validateCancelRequest, 
  workflowApprovalController.cancelRequest
);

/**
 * @swagger
 * /api/workflow-approvals/workflow/{workflowInstanceId}:
 *   get:
 *     summary: Get approvals by workflow instance
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowInstanceId
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow instance ID
 *     responses:
 *       200:
 *         description: Workflow approvals retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/WorkflowApproval'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Workflow instance not found
 *       500:
 *         description: Internal server error
 */
router.get('/workflow/:workflowInstanceId', 
  authenticate, 
  validateWorkflowInstanceId, 
  workflowApprovalController.getApprovalsByWorkflow
);

/**
 * @swagger
 * /api/workflow-approvals/workflow/{workflowInstanceId}/history:
 *   get:
 *     summary: Get approval history for a workflow instance
 *     tags: [WorkflowApprovals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowInstanceId
 *         required: true
 *         schema:
 *           type: string
 *         description: Workflow instance ID
 *     responses:
 *       200:
 *         description: Approval history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/WorkflowApproval'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Workflow instance not found
 *       500:
 *         description: Internal server error
 */
router.get('/workflow/:workflowInstanceId/history', 
  authenticate, 
  validateWorkflowInstanceId, 
  workflowApprovalController.getApprovalHistory
);

module.exports = router;