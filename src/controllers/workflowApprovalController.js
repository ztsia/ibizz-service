const WorkflowApprovalService = require('../services/workflowApprovalService');
const ApiResponse = require('../utils/ApiResponse');
const { validationResult } = require('express-validator');

/**
 * Workflow Approval Controller
 * Handles workflow approval operations including approval requests, responses, and status tracking
 */
class WorkflowApprovalController {
  /**
   * Create a new workflow approval request
   * @route POST /api/workflow-approvals
   */
  async createApprovalRequest(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const approval = await WorkflowApprovalService.createApprovalRequest(req.body, req.user);
      return ApiResponse.success(res, approval, 'Workflow approval request created successfully', 201);
    } catch (error) {
      console.error('Error creating workflow approval request:', error);
      return ApiResponse.error(res, 'Failed to create workflow approval request', 500);
    }
  }

  /**
   * Get all workflow approvals with filtering
   * @route GET /api/workflow-approvals
   */
  async getApprovals(req, res) {
    try {
      const { page = 1, limit = 10, status, approvalType, workflowInstanceId } = req.query;
      const filters = { status, approvalType, workflowInstanceId };
      
      const result = await WorkflowApprovalService.getApprovals(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'Workflow approvals retrieved successfully');
    } catch (error) {
      console.error('Error retrieving workflow approvals:', error);
      return ApiResponse.error(res, 'Failed to retrieve workflow approvals', 500);
    }
  }

  /**
   * Get workflow approval by ID
   * @route GET /api/workflow-approvals/:id
   */
  async getApprovalById(req, res) {
    try {
      const { id } = req.params;
      const approval = await WorkflowApprovalService.getApprovalById(id, req.user);
      
      if (!approval) {
        return ApiResponse.notFound(res, 'Workflow approval not found');
      }
      
      return ApiResponse.success(res, approval, 'Workflow approval retrieved successfully');
    } catch (error) {
      console.error('Error retrieving workflow approval:', error);
      return ApiResponse.error(res, 'Failed to retrieve workflow approval', 500);
    }
  }

  /**
   * Update workflow approval
   * @route PUT /api/workflow-approvals/:id
   */
  async updateApproval(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const approval = await WorkflowApprovalService.updateApproval(id, req.body, req.user);
      
      if (!approval) {
        return ApiResponse.notFound(res, 'Workflow approval not found');
      }
      
      return ApiResponse.success(res, approval, 'Workflow approval updated successfully');
    } catch (error) {
      console.error('Error updating workflow approval:', error);
      return ApiResponse.error(res, 'Failed to update workflow approval', 500);
    }
  }

  /**
   * Delete workflow approval
   * @route DELETE /api/workflow-approvals/:id
   */
  async deleteApproval(req, res) {
    try {
      const { id } = req.params;
      const deleted = await WorkflowApprovalService.deleteApproval(id, req.user);
      
      if (!deleted) {
        return ApiResponse.notFound(res, 'Workflow approval not found');
      }
      
      return ApiResponse.success(res, null, 'Workflow approval deleted successfully');
    } catch (error) {
      console.error('Error deleting workflow approval:', error);
      return ApiResponse.error(res, 'Failed to delete workflow approval', 500);
    }
  }

  /**
   * Approve a workflow approval request
   * @route POST /api/workflow-approvals/:id/approve
   */
  async approveRequest(req, res) {
    try {
      const { id } = req.params;
      const { comments } = req.body;
      
      const approval = await WorkflowApprovalService.approveRequest(id, comments, req.user);
      
      if (!approval) {
        return ApiResponse.notFound(res, 'Workflow approval not found');
      }
      
      return ApiResponse.success(res, approval, 'Workflow approval approved successfully');
    } catch (error) {
      console.error('Error approving workflow approval:', error);
      return ApiResponse.error(res, 'Failed to approve workflow approval', 500);
    }
  }

  /**
   * Reject a workflow approval request
   * @route POST /api/workflow-approvals/:id/reject
   */
  async rejectRequest(req, res) {
    try {
      const { id } = req.params;
      const { comments } = req.body;
      
      const approval = await WorkflowApprovalService.rejectRequest(id, comments, req.user);
      
      if (!approval) {
        return ApiResponse.notFound(res, 'Workflow approval not found');
      }
      
      return ApiResponse.success(res, approval, 'Workflow approval rejected successfully');
    } catch (error) {
      console.error('Error rejecting workflow approval:', error);
      return ApiResponse.error(res, 'Failed to reject workflow approval', 500);
    }
  }

  /**
   * Get pending approvals for a user
   * @route GET /api/workflow-approvals/pending
   */
  async getPendingApprovals(req, res) {
    try {
      const { page = 1, limit = 10 } = req.query;
      
      const result = await WorkflowApprovalService.getPendingApprovals({
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'Pending approvals retrieved successfully');
    } catch (error) {
      console.error('Error retrieving pending approvals:', error);
      return ApiResponse.error(res, 'Failed to retrieve pending approvals', 500);
    }
  }

  /**
   * Get approvals by workflow instance
   * @route GET /api/workflow-approvals/workflow/:workflowInstanceId
   */
  async getApprovalsByWorkflow(req, res) {
    try {
      const { workflowInstanceId } = req.params;
      const approvals = await WorkflowApprovalService.getApprovalsByWorkflow(workflowInstanceId, req.user);
      
      return ApiResponse.success(res, approvals, 'Workflow approvals retrieved successfully');
    } catch (error) {
      console.error('Error retrieving workflow approvals:', error);
      return ApiResponse.error(res, 'Failed to retrieve workflow approvals', 500);
    }
  }

  /**
   * Get approval history for a workflow instance
   * @route GET /api/workflow-approvals/workflow/:workflowInstanceId/history
   */
  async getApprovalHistory(req, res) {
    try {
      const { workflowInstanceId } = req.params;
      const history = await WorkflowApprovalService.getApprovalHistory(workflowInstanceId, req.user);
      
      return ApiResponse.success(res, history, 'Approval history retrieved successfully');
    } catch (error) {
      console.error('Error retrieving approval history:', error);
      return ApiResponse.error(res, 'Failed to retrieve approval history', 500);
    }
  }

  /**
   * Cancel a pending approval request
   * @route POST /api/workflow-approvals/:id/cancel
   */
  async cancelRequest(req, res) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      const approval = await WorkflowApprovalService.cancelRequest(id, reason, req.user);
      
      if (!approval) {
        return ApiResponse.notFound(res, 'Workflow approval not found');
      }
      
      return ApiResponse.success(res, approval, 'Workflow approval cancelled successfully');
    } catch (error) {
      console.error('Error cancelling workflow approval:', error);
      return ApiResponse.error(res, 'Failed to cancel workflow approval', 500);
    }
  }
}

// Create controller instance
const controller = new WorkflowApprovalController();

// Export individual methods
module.exports = {
  createWorkflowApproval: controller.createApprovalRequest.bind(controller),
  getWorkflowApprovals: controller.getApprovals.bind(controller),
  getWorkflowApproval: controller.getApprovalById.bind(controller),
  updateWorkflowApproval: controller.updateApproval.bind(controller),
  deleteWorkflowApproval: controller.deleteApproval.bind(controller),
  approveWorkflowRequest: controller.approveRequest.bind(controller),
  rejectWorkflowRequest: controller.rejectRequest.bind(controller),
  getPendingWorkflowApprovals: controller.getPendingApprovals.bind(controller),
  getWorkflowApprovalsByWorkflow: controller.getApprovalsByWorkflow.bind(controller),
  getWorkflowApprovalHistory: controller.getApprovalHistory.bind(controller),
  cancelWorkflowRequest: controller.cancelRequest.bind(controller)
};