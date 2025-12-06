// const WorkflowApprovalRepository = require('../repositories/WorkflowApprovalRepository'); // Commented out - repository not found
// const WorkflowInstanceRepository = require('../repositories/WorkflowInstanceRepository'); // Commented out - repository not found
const WorkflowStepExecutionRepository = require('../../repositories/WorkflowStepExecutionRepository');
const UserRepository = require('../repositories/UserRepository');
const { AppError } = require('../utils/AppError');

/**
 * Workflow Approval Service
 * Business logic for workflow approval operations
 */
class WorkflowApprovalService {
  /**
   * Create a new workflow approval request
   */
  async createApprovalRequest(approvalData, user) {
    try {
      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        throw new AppError('Insufficient permissions to create approval requests', 403);
      }

      // Validate workflow instance exists
      if (approvalData.workflowInstanceId) {
        const workflowInstance = await WorkflowInstanceRepository.findById(approvalData.workflowInstanceId);
        if (!workflowInstance) {
          throw new AppError('Workflow instance not found', 404);
        }
      }

      // Validate step execution exists
      if (approvalData.stepExecutionId) {
        const stepExecution = await WorkflowStepExecutionRepository.findById(approvalData.stepExecutionId);
        if (!stepExecution) {
          throw new AppError('Step execution not found', 404);
        }
      }

      // Validate approver exists
      if (approvalData.approver) {
        const approver = await UserRepository.findById(approvalData.approver);
        if (!approver) {
          throw new AppError('Approver not found', 404);
        }
        if (!['admin', 'tax_preparer'].includes(approver.role)) {
          throw new AppError('Invalid approver role', 400);
        }
      }

      // Set default values
      approvalData.requestedBy = user._id;
      approvalData.requestedAt = new Date();
      approvalData.status = 'pending';

      const approval = await WorkflowApprovalRepository.create(approvalData);
      return approval;
    } catch (error) {
      console.error('Error in createApprovalRequest:', error);
      throw error;
    }
  }

  /**
   * Get workflow approvals with filtering and pagination
   */
  async getApprovals(filters, pagination, user) {
    try {
      // Apply role-based filtering
      const queryFilters = { ...filters };
      
      if (user.role === 'tax_preparer') {
        // Tax preparers can see approvals they requested or are assigned to approve
        queryFilters.$or = [
          { requestedBy: user._id },
          { approver: user._id }
        ];
      }

      // Remove undefined filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '') {
          delete queryFilters[key];
        }
      });

      const result = await WorkflowApprovalRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      console.error('Error in getApprovals:', error);
      throw error;
    }
  }

  /**
   * Get workflow approval by ID
   */
  async getApprovalById(approvalId, user) {
    try {
      const approval = await WorkflowApprovalRepository.findById(approvalId);
      
      if (!approval) {
        return null;
      }

      // Check permissions
      if (user.role === 'tax_preparer') {
        if (approval.requestedBy.toString() !== user._id.toString() && 
            approval.approver.toString() !== user._id.toString()) {
          throw new AppError('Access denied to this approval', 403);
        }
      }

      return approval;
    } catch (error) {
      console.error('Error in getApprovalById:', error);
      throw error;
    }
  }

  /**
   * Update workflow approval
   */
  async updateApproval(approvalId, updateData, user) {
    try {
      // Check if approval exists and user has permission
      const existingApproval = await this.getApprovalById(approvalId, user);
      if (!existingApproval) {
        return null;
      }

      // Validate user permissions for update
      if (user.role !== 'admin' && 
          existingApproval.requestedBy.toString() !== user._id.toString()) {
        throw new AppError('Insufficient permissions to update this approval', 403);
      }

      // Prevent updating completed approvals
      if (['approved', 'rejected', 'cancelled'].includes(existingApproval.status)) {
        throw new AppError('Cannot update completed approval', 400);
      }

      // Validate references if being updated
      if (updateData.approver && updateData.approver !== existingApproval.approver.toString()) {
        const approver = await UserRepository.findById(updateData.approver);
        if (!approver) {
          throw new AppError('Approver not found', 404);
        }
        if (!['admin', 'tax_preparer'].includes(approver.role)) {
          throw new AppError('Invalid approver role', 400);
        }
      }

      const approval = await WorkflowApprovalRepository.update(approvalId, updateData);
      return approval;
    } catch (error) {
      console.error('Error in updateApproval:', error);
      throw error;
    }
  }

  /**
   * Delete workflow approval
   */
  async deleteApproval(approvalId, user) {
    try {
      // Check if approval exists and user has permission
      const existingApproval = await this.getApprovalById(approvalId, user);
      if (!existingApproval) {
        return false;
      }

      // Validate user permissions
      if (user.role !== 'admin' && 
          existingApproval.requestedBy.toString() !== user._id.toString()) {
        throw new AppError('Insufficient permissions to delete this approval', 403);
      }

      // Prevent deleting completed approvals
      if (['approved', 'rejected'].includes(existingApproval.status)) {
        throw new AppError('Cannot delete completed approval', 400);
      }

      await WorkflowApprovalRepository.delete(approvalId);
      return true;
    } catch (error) {
      console.error('Error in deleteApproval:', error);
      throw error;
    }
  }

  /**
   * Approve a workflow approval request
   */
  async approveRequest(approvalId, comments, user) {
    try {
      const approval = await WorkflowApprovalRepository.findById(approvalId);
      if (!approval) {
        return null;
      }

      // Check if user is the assigned approver
      if (approval.approver.toString() !== user._id.toString() && user.role !== 'admin') {
        throw new AppError('You are not authorized to approve this request', 403);
      }

      // Check if approval is still pending
      if (approval.status !== 'pending') {
        throw new AppError('This approval request is no longer pending', 400);
      }

      const updateData = {
        status: 'approved',
        comments: comments || '',
        respondedAt: new Date()
      };

      const updatedApproval = await WorkflowApprovalRepository.update(approvalId, updateData);
      
      // Update related step execution status if applicable
      if (approval.stepExecutionId) {
        await WorkflowStepExecutionRepository.update(approval.stepExecutionId, {
          status: 'completed'
        });
      }

      return updatedApproval;
    } catch (error) {
      console.error('Error in approveRequest:', error);
      throw error;
    }
  }

  /**
   * Reject a workflow approval request
   */
  async rejectRequest(approvalId, comments, user) {
    try {
      const approval = await WorkflowApprovalRepository.findById(approvalId);
      if (!approval) {
        return null;
      }

      // Check if user is the assigned approver
      if (approval.approver.toString() !== user._id.toString() && user.role !== 'admin') {
        throw new AppError('You are not authorized to reject this request', 403);
      }

      // Check if approval is still pending
      if (approval.status !== 'pending') {
        throw new AppError('This approval request is no longer pending', 400);
      }

      const updateData = {
        status: 'rejected',
        comments: comments || '',
        respondedAt: new Date()
      };

      const updatedApproval = await WorkflowApprovalRepository.update(approvalId, updateData);
      
      // Update related step execution status if applicable
      if (approval.stepExecutionId) {
        await WorkflowStepExecutionRepository.update(approval.stepExecutionId, {
          status: 'failed'
        });
      }

      return updatedApproval;
    } catch (error) {
      console.error('Error in rejectRequest:', error);
      throw error;
    }
  }

  /**
   * Get pending approvals for a user
   */
  async getPendingApprovals(pagination, user) {
    try {
      const filters = {
        approver: user._id,
        status: 'pending'
      };

      const result = await WorkflowApprovalRepository.findWithPagination(filters, pagination);
      return result;
    } catch (error) {
      console.error('Error in getPendingApprovals:', error);
      throw error;
    }
  }

  /**
   * Get approvals by workflow instance
   */
  async getApprovalsByWorkflow(workflowInstanceId, user) {
    try {
      // Validate workflow instance exists
      const workflowInstance = await WorkflowInstanceRepository.findById(workflowInstanceId);
      if (!workflowInstance) {
        throw new AppError('Workflow instance not found', 404);
      }

      const approvals = await WorkflowApprovalRepository.findByWorkflowInstance(workflowInstanceId);
      return approvals;
    } catch (error) {
      console.error('Error in getApprovalsByWorkflow:', error);
      throw error;
    }
  }

  /**
   * Get approval history for a workflow instance
   */
  async getApprovalHistory(workflowInstanceId, user) {
    try {
      // Validate workflow instance exists
      const workflowInstance = await WorkflowInstanceRepository.findById(workflowInstanceId);
      if (!workflowInstance) {
        throw new AppError('Workflow instance not found', 404);
      }

      const history = await WorkflowApprovalRepository.findApprovalHistory(workflowInstanceId);
      return history;
    } catch (error) {
      console.error('Error in getApprovalHistory:', error);
      throw error;
    }
  }

  /**
   * Cancel a pending approval request
   */
  async cancelRequest(approvalId, reason, user) {
    try {
      const approval = await WorkflowApprovalRepository.findById(approvalId);
      if (!approval) {
        return null;
      }

      // Check if user can cancel (requester or admin)
      if (approval.requestedBy.toString() !== user._id.toString() && user.role !== 'admin') {
        throw new AppError('You are not authorized to cancel this request', 403);
      }

      // Check if approval is still pending
      if (approval.status !== 'pending') {
        throw new AppError('This approval request is no longer pending', 400);
      }

      const updateData = {
        status: 'cancelled',
        comments: reason || 'Cancelled by requester',
        respondedAt: new Date()
      };

      const updatedApproval = await WorkflowApprovalRepository.update(approvalId, updateData);
      return updatedApproval;
    } catch (error) {
      console.error('Error in cancelRequest:', error);
      throw error;
    }
  }
}

module.exports = new WorkflowApprovalService();