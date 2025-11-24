const BaseRepository = require('./BaseRepository');
const WorkflowApproval = require('../models/WorkflowApproval');

/**
 * Workflow Approval Repository
 * Handles all database operations for WorkflowApproval model
 */
class WorkflowApprovalRepository extends BaseRepository {
  constructor() {
    super(WorkflowApproval);
  }

  /**
   * Find workflow approvals by workflow instance ID
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByWorkflowInstanceId(workflowInstanceId, options = {}) {
    try {
      return await this.find({ workflowInstanceId }, {
        sort: { requestedAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by workflow instance ID: ${error.message}`);
    }
  }

  /**
   * Find workflow approvals by step execution ID
   * @param {string} stepExecutionId - Step execution ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByStepExecutionId(stepExecutionId, options = {}) {
    try {
      return await this.find({ stepExecutionId }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by step execution ID: ${error.message}`);
    }
  }

  /**
   * Find workflow approvals by requester
   * @param {string} requestedBy - User ID who requested approval
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByRequestedBy(requestedBy, options = {}) {
    try {
      return await this.find({ requestedBy }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by requested by: ${error.message}`);
    }
  }

  /**
   * Find workflow approvals by approver
   * @param {string} approver - User ID of approver
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByApprover(approver, options = {}) {
    try {
      return await this.find({ approver }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by approver: ${error.message}`);
    }
  }

  /**
   * Find workflow approvals by status
   * @param {string} status - Approval status (pending, approved, rejected, cancelled)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByStatus(status, options = {}) {
    try {
      return await this.find({ status }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by status: ${error.message}`);
    }
  }

  /**
   * Find pending workflow approvals
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending workflow approvals
   */
  async findPendingApprovals(options = {}) {
    try {
      return await this.find({ status: 'pending' }, {
        sort: { requestedAt: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find pending workflow approvals: ${error.message}`);
    }
  }

  /**
   * Find pending approvals for specific approver
   * @param {string} approver - User ID of approver
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of pending workflow approvals
   */
  async findPendingApprovalsForUser(approver, options = {}) {
    try {
      return await this.find({
        approver,
        status: 'pending'
      }, {
        sort: { requestedAt: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find pending approvals for user: ${error.message}`);
    }
  }

  /**
   * Find approved workflow approvals
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of approved workflow approvals
   */
  async findApprovedApprovals(options = {}) {
    try {
      return await this.find({ status: 'approved' }, options);
    } catch (error) {
      throw new Error(`Failed to find approved workflow approvals: ${error.message}`);
    }
  }

  /**
   * Find rejected workflow approvals
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of rejected workflow approvals
   */
  async findRejectedApprovals(options = {}) {
    try {
      return await this.find({ status: 'rejected' }, options);
    } catch (error) {
      throw new Error(`Failed to find rejected workflow approvals: ${error.message}`);
    }
  }

  /**
   * Find workflow approvals by approval type
   * @param {string} approvalType - Type of approval
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByApprovalType(approvalType, options = {}) {
    try {
      return await this.find({ approvalType }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by approval type: ${error.message}`);
    }
  }

  /**
   * Find workflow approvals by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of workflow approvals
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        requestedAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find workflow approvals by date range: ${error.message}`);
    }
  }

  /**
   * Find overdue approvals
   * @param {number} hoursOverdue - Hours past request time to consider overdue
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of overdue workflow approvals
   */
  async findOverdueApprovals(hoursOverdue = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hoursOverdue);
      
      return await this.find({
        status: 'pending',
        requestedAt: { $lt: cutoffDate }
      }, {
        sort: { requestedAt: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find overdue approvals: ${error.message}`);
    }
  }

  /**
   * Find recent approvals
   * @param {number} hours - Hours to look back (default: 24)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent workflow approvals
   */
  async findRecentApprovals(hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        requestedAt: { $gte: cutoffDate }
      }, {
        sort: { requestedAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find recent approvals: ${error.message}`);
    }
  }

  /**
   * Get approval statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Approval statistics
   */
  async getApprovalStatistics(startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            requestedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalApprovals: { $sum: 1 },
            pendingApprovals: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            },
            approvedApprovals: {
              $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] }
            },
            rejectedApprovals: {
              $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] }
            },
            cancelledApprovals: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
            },
            averageResponseTime: {
              $avg: {
                $cond: [
                  { $ne: ['$respondedAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$respondedAt', '$requestedAt'] },
                      1000 * 60 * 60 // Convert to hours
                    ]
                  },
                  null
                ]
              }
            },
            maxResponseTime: {
              $max: {
                $cond: [
                  { $ne: ['$respondedAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$respondedAt', '$requestedAt'] },
                      1000 * 60 * 60 // Convert to hours
                    ]
                  },
                  null
                ]
              }
            },
            minResponseTime: {
              $min: {
                $cond: [
                  { $ne: ['$respondedAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$respondedAt', '$requestedAt'] },
                      1000 * 60 * 60 // Convert to hours
                    ]
                  },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            approvalRate: {
              $divide: ['$approvedApprovals', '$totalApprovals']
            },
            rejectionRate: {
              $divide: ['$rejectedApprovals', '$totalApprovals']
            },
            pendingRate: {
              $divide: ['$pendingApprovals', '$totalApprovals']
            }
          }
        }
      ]);
      
      return result[0] || {
        totalApprovals: 0,
        pendingApprovals: 0,
        approvedApprovals: 0,
        rejectedApprovals: 0,
        cancelledApprovals: 0,
        averageResponseTime: 0,
        maxResponseTime: 0,
        minResponseTime: 0,
        approvalRate: 0,
        rejectionRate: 0,
        pendingRate: 0
      };
    } catch (error) {
      throw new Error(`Failed to get approval statistics: ${error.message}`);
    }
  }

  /**
   * Get approver performance statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of approver performance statistics
   */
  async getApproverPerformanceStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            requestedAt: {
              $gte: startDate,
              $lte: endDate
            },
            status: { $in: ['approved', 'rejected'] }
          }
        },
        {
          $group: {
            _id: '$approver',
            totalApprovals: { $sum: 1 },
            approvedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] }
            },
            rejectedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] }
            },
            averageResponseTime: {
              $avg: {
                $divide: [
                  { $subtract: ['$respondedAt', '$requestedAt'] },
                  1000 * 60 * 60 // Convert to hours
                ]
              }
            }
          }
        },
        {
          $addFields: {
            approvalRate: {
              $divide: ['$approvedCount', '$totalApprovals']
            },
            rejectionRate: {
              $divide: ['$rejectedCount', '$totalApprovals']
            }
          }
        },
        { $sort: { totalApprovals: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get approver performance statistics: ${error.message}`);
    }
  }

  /**
   * Get approval type statistics
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Array>} Array of approval type statistics
   */
  async getApprovalTypeStatistics(startDate, endDate) {
    try {
      return await this.model.aggregate([
        {
          $match: {
            requestedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: '$approvalType',
            totalRequests: { $sum: 1 },
            approvedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] }
            },
            rejectedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] }
            },
            pendingCount: {
              $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
            },
            averageResponseTime: {
              $avg: {
                $cond: [
                  { $ne: ['$respondedAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$respondedAt', '$requestedAt'] },
                      1000 * 60 * 60 // Convert to hours
                    ]
                  },
                  null
                ]
              }
            }
          }
        },
        {
          $addFields: {
            approvalRate: {
              $divide: ['$approvedCount', '$totalRequests']
            },
            rejectionRate: {
              $divide: ['$rejectedCount', '$totalRequests']
            }
          }
        },
        { $sort: { totalRequests: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get approval type statistics: ${error.message}`);
    }
  }

  /**
   * Get user approval summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User approval summary
   */
  async getUserApprovalSummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            $or: [
              { requestedBy: mongoose.Types.ObjectId(userId) },
              { approver: mongoose.Types.ObjectId(userId) }
            ],
            requestedAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalRequested: {
              $sum: { $cond: [{ $eq: ['$requestedBy', mongoose.Types.ObjectId(userId)] }, 1, 0] }
            },
            totalApproved: {
              $sum: { $cond: [{ $eq: ['$approver', mongoose.Types.ObjectId(userId)] }, 1, 0] }
            },
            approvalsGiven: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$approver', mongoose.Types.ObjectId(userId)] },
                      { $eq: ['$status', 'approved'] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            rejectionsGiven: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$approver', mongoose.Types.ObjectId(userId)] },
                      { $eq: ['$status', 'rejected'] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            pendingApprovals: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$approver', mongoose.Types.ObjectId(userId)] },
                      { $eq: ['$status', 'pending'] }
                    ]
                  },
                  1,
                  0
                ]
              }
            }
          }
        }
      ]);
      
      return result[0] || {
        totalRequested: 0,
        totalApproved: 0,
        approvalsGiven: 0,
        rejectionsGiven: 0,
        pendingApprovals: 0
      };
    } catch (error) {
      throw new Error(`Failed to get user approval summary: ${error.message}`);
    }
  }
}

module.exports = WorkflowApprovalRepository;