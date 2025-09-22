const BaseRepository = require('./BaseRepository');
const AuditLog = require('../models/AuditLog');

/**
 * Repository for AuditLog model
 * Handles CRUD operations and business logic for audit logs
 */
class AuditLogRepository extends BaseRepository {
  constructor() {
    super(AuditLog);
  }

  /**
   * Find audit logs by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByUser(userId, options = {}) {
    try {
      return await this.find({ userId }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by user: ${error.message}`);
    }
  }

  /**
   * Find audit logs by entity type
   * @param {string} entityType - Entity type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByEntityType(entityType, options = {}) {
    try {
      return await this.find({ entityType }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by entity type: ${error.message}`);
    }
  }

  /**
   * Find audit logs by entity ID
   * @param {string} entityId - Entity ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByEntity(entityId, options = {}) {
    try {
      return await this.find({ entityId }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by entity: ${error.message}`);
    }
  }

  /**
   * Find audit logs by entity type and ID
   * @param {string} entityType - Entity type
   * @param {string} entityId - Entity ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByEntityTypeAndId(entityType, entityId, options = {}) {
    try {
      return await this.find({
        entityType,
        entityId: this.toObjectId(entityId)
      }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by entity type and ID: ${error.message}`);
    }
  }

  /**
   * Find audit logs by action type
   * @param {string} actionType - Action type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByActionType(actionType, options = {}) {
    try {
      return await this.find({ actionType }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by action type: ${error.message}`);
    }
  }

  /**
   * Find audit logs by IP address
   * @param {string} ipAddress - IP address
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByIpAddress(ipAddress, options = {}) {
    try {
      return await this.find({ ipAddress }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by IP address: ${error.message}`);
    }
  }

  /**
   * Find audit logs by session ID
   * @param {string} sessionId - Session ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findBySessionId(sessionId, options = {}) {
    try {
      return await this.find({ sessionId }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by session ID: ${error.message}`);
    }
  }

  /**
   * Find audit logs by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Error finding audit logs by date range: ${error.message}`);
    }
  }

  /**
   * Find create actions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of create audit logs
   */
  async findCreateActions(options = {}) {
    try {
      return await this.find({ actionType: 'create' }, options);
    } catch (error) {
      throw new Error(`Error finding create actions: ${error.message}`);
    }
  }

  /**
   * Find update actions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of update audit logs
   */
  async findUpdateActions(options = {}) {
    try {
      return await this.find({ actionType: 'update' }, options);
    } catch (error) {
      throw new Error(`Error finding update actions: ${error.message}`);
    }
  }

  /**
   * Find delete actions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of delete audit logs
   */
  async findDeleteActions(options = {}) {
    try {
      return await this.find({ actionType: 'delete' }, options);
    } catch (error) {
      throw new Error(`Error finding delete actions: ${error.message}`);
    }
  }

  /**
   * Find read actions
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of read audit logs
   */
  async findReadActions(options = {}) {
    try {
      return await this.find({ actionType: 'read' }, options);
    } catch (error) {
      throw new Error(`Error finding read actions: ${error.message}`);
    }
  }

  /**
   * Get audit statistics by action type
   * @param {string} userId - User ID (optional)
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Array>} Audit statistics
   */
  async getAuditStatsByActionType(userId = null, startDate = null, endDate = null) {
    try {
      const matchStage = {};
      
      if (userId) matchStage.userId = this.toObjectId(userId);
      if (startDate && endDate) {
        matchStage.createdAt = { $gte: startDate, $lte: endDate };
      }
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$actionType',
            count: { $sum: 1 },
            uniqueUsers: { $addToSet: '$userId' },
            uniqueEntities: { $addToSet: '$entityId' },
            uniqueIPs: { $addToSet: '$ipAddress' }
          }
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' },
            uniqueEntityCount: { $size: '$uniqueEntities' },
            uniqueIPCount: { $size: '$uniqueIPs' }
          }
        },
        {
          $project: {
            count: 1,
            uniqueUserCount: 1,
            uniqueEntityCount: 1,
            uniqueIPCount: 1
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting audit statistics by action type: ${error.message}`);
    }
  }

  /**
   * Get audit statistics by entity type
   * @param {string} userId - User ID (optional)
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Array>} Audit statistics by entity type
   */
  async getAuditStatsByEntityType(userId = null, startDate = null, endDate = null) {
    try {
      const matchStage = {};
      
      if (userId) matchStage.userId = this.toObjectId(userId);
      if (startDate && endDate) {
        matchStage.createdAt = { $gte: startDate, $lte: endDate };
      }
      
      return await this.model.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$entityType',
            count: { $sum: 1 },
            createCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'create'] }, 1, 0] }
            },
            updateCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'update'] }, 1, 0] }
            },
            deleteCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'delete'] }, 1, 0] }
            },
            readCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'read'] }, 1, 0] }
            },
            uniqueUsers: { $addToSet: '$userId' }
          }
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' }
          }
        },
        {
          $project: {
            count: 1,
            createCount: 1,
            updateCount: 1,
            deleteCount: 1,
            readCount: 1,
            uniqueUserCount: 1
          }
        },
        { $sort: { count: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting audit statistics by entity type: ${error.message}`);
    }
  }

  /**
   * Get user activity summary
   * @param {string} userId - User ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User activity summary
   */
  async getUserActivitySummary(userId, startDate, endDate) {
    try {
      const result = await this.model.aggregate([
        {
          $match: {
            userId: this.toObjectId(userId),
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: null,
            totalActions: { $sum: 1 },
            createActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'create'] }, 1, 0] }
            },
            updateActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'update'] }, 1, 0] }
            },
            deleteActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'delete'] }, 1, 0] }
            },
            readActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'read'] }, 1, 0] }
            },
            uniqueEntities: { $addToSet: '$entityId' },
            uniqueEntityTypes: { $addToSet: '$entityType' },
            uniqueIPs: { $addToSet: '$ipAddress' },
            uniqueSessions: { $addToSet: '$sessionId' },
            firstAction: { $min: '$createdAt' },
            lastAction: { $max: '$createdAt' }
          }
        },
        {
          $addFields: {
            uniqueEntityCount: { $size: '$uniqueEntities' },
            uniqueEntityTypeCount: { $size: '$uniqueEntityTypes' },
            uniqueIPCount: { $size: '$uniqueIPs' },
            uniqueSessionCount: { $size: '$uniqueSessions' }
          }
        },
        {
          $project: {
            totalActions: 1,
            createActions: 1,
            updateActions: 1,
            deleteActions: 1,
            readActions: 1,
            uniqueEntityCount: 1,
            uniqueEntityTypeCount: 1,
            uniqueIPCount: 1,
            uniqueSessionCount: 1,
            firstAction: 1,
            lastAction: 1
          }
        }
      ]);
      
      return result.length > 0 ? result[0] : {
        totalActions: 0,
        createActions: 0,
        updateActions: 0,
        deleteActions: 0,
        readActions: 0,
        uniqueEntityCount: 0,
        uniqueEntityTypeCount: 0,
        uniqueIPCount: 0,
        uniqueSessionCount: 0,
        firstAction: null,
        lastAction: null
      };
    } catch (error) {
      throw new Error(`Error getting user activity summary: ${error.message}`);
    }
  }

  /**
   * Get audit trends by date
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {string} groupBy - Group by period ('day', 'week', 'month')
   * @returns {Promise<Array>} Audit trends
   */
  async getAuditTrends(startDate, endDate, groupBy = 'day') {
    try {
      let dateFormat;
      switch (groupBy) {
        case 'week':
          dateFormat = { $dateToString: { format: '%Y-%U', date: '$createdAt' } };
          break;
        case 'month':
          dateFormat = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
          break;
        default:
          dateFormat = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
      }
      
      return await this.model.aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: dateFormat,
            count: { $sum: 1 },
            createCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'create'] }, 1, 0] }
            },
            updateCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'update'] }, 1, 0] }
            },
            deleteCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'delete'] }, 1, 0] }
            },
            readCount: {
              $sum: { $cond: [{ $eq: ['$actionType', 'read'] }, 1, 0] }
            },
            uniqueUsers: { $addToSet: '$userId' }
          }
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' }
          }
        },
        {
          $project: {
            count: 1,
            createCount: 1,
            updateCount: 1,
            deleteCount: 1,
            readCount: 1,
            uniqueUserCount: 1
          }
        },
        { $sort: { _id: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Error getting audit trends: ${error.message}`);
    }
  }

  /**
   * Find suspicious activities
   * @param {Object} criteria - Suspicious activity criteria
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of suspicious activities
   */
  async findSuspiciousActivities(criteria = {}, options = {}) {
    try {
      const pipeline = [];
      
      // Group by user and IP to find unusual patterns
      pipeline.push({
        $group: {
          _id: {
            userId: '$userId',
            ipAddress: '$ipAddress',
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
          },
          count: { $sum: 1 },
          actions: { $push: '$$ROOT' }
        }
      });
      
      // Filter for high activity (configurable threshold)
      const activityThreshold = criteria.activityThreshold || 100;
      pipeline.push({
        $match: {
          count: { $gte: activityThreshold }
        }
      });
      
      // Sort by count descending
      pipeline.push({ $sort: { count: -1 } });
      
      if (options.limit) {
        pipeline.push({ $limit: options.limit });
      }
      
      return await this.model.aggregate(pipeline);
    } catch (error) {
      throw new Error(`Error finding suspicious activities: ${error.message}`);
    }
  }

  /**
   * Get recent audit logs for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of logs to return
   * @returns {Promise<Array>} Array of recent audit logs
   */
  async findRecentByUser(userId, limit = 50) {
    try {
      return await this.find(
        { userId: this.toObjectId(userId) },
        {
          limit,
          sort: { createdAt: -1 }
        }
      );
    } catch (error) {
      throw new Error(`Error finding recent audit logs: ${error.message}`);
    }
  }

  /**
   * Archive old audit logs
   * @param {number} daysOld - Number of days old
   * @returns {Promise<number>} Number of archived logs
   */
  async archiveOldLogs(daysOld = 365) {
    try {
      const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000));
      
      const result = await this.model.deleteMany({
        createdAt: { $lte: cutoffDate }
      });
      
      return result.deletedCount;
    } catch (error) {
      throw new Error(`Error archiving old audit logs: ${error.message}`);
    }
  }

  /**
   * Search audit logs by multiple criteria
   * @param {Object} searchCriteria - Search criteria
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of audit logs
   */
  async searchLogs(searchCriteria, options = {}) {
    try {
      const query = {};
      
      if (searchCriteria.userId) {
        query.userId = this.toObjectId(searchCriteria.userId);
      }
      
      if (searchCriteria.entityType) {
        query.entityType = searchCriteria.entityType;
      }
      
      if (searchCriteria.actionType) {
        query.actionType = searchCriteria.actionType;
      }
      
      if (searchCriteria.ipAddress) {
        query.ipAddress = searchCriteria.ipAddress;
      }
      
      if (searchCriteria.sessionId) {
        query.sessionId = searchCriteria.sessionId;
      }
      
      if (searchCriteria.dateFrom || searchCriteria.dateTo) {
        query.createdAt = {};
        if (searchCriteria.dateFrom) {
          query.createdAt.$gte = new Date(searchCriteria.dateFrom);
        }
        if (searchCriteria.dateTo) {
          query.createdAt.$lte = new Date(searchCriteria.dateTo);
        }
      }
      
      return await this.find(query, {
        ...options,
        sort: { createdAt: -1 }
      });
    } catch (error) {
      throw new Error(`Error searching audit logs: ${error.message}`);
    }
  }

  /**
   * Get entity change history
   * @param {string} entityType - Entity type
   * @param {string} entityId - Entity ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of entity changes
   */
  async getEntityChangeHistory(entityType, entityId, options = {}) {
    try {
      return await this.find({
        entityType,
        entityId: this.toObjectId(entityId),
        actionType: { $in: ['create', 'update', 'delete'] }
      }, {
        ...options,
        sort: { createdAt: -1 }
      });
    } catch (error) {
      throw new Error(`Error getting entity change history: ${error.message}`);
    }
  }
}

module.exports = AuditLogRepository;