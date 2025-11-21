const BaseRepository = require('./BaseRepository');
const ClientHistory = require('../models/ClientHistory');

/**
 * Client History Repository
 * Handles all database operations for ClientHistory model
 */
class ClientHistoryRepository extends BaseRepository {
  constructor() {
    super(ClientHistory);
  }

  /**
   * Find history by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of client history records
   */
  async findByClientId(clientId, options = {}) {
    try {
      const defaultOptions = {
        sort: { createdAt: -1 },
        ...options
      };
      return await this.find({ clientId }, defaultOptions);
    } catch (error) {
      throw new Error(`Failed to find history by client ID: ${error.message}`);
    }
  }

  /**
   * Find history by field name
   * @param {string} fieldName - Field name that was changed
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of history records
   */
  async findByFieldName(fieldName, options = {}) {
    try {
      return await this.find({ fieldName }, options);
    } catch (error) {
      throw new Error(`Failed to find history by field name: ${error.message}`);
    }
  }

  /**
   * Find history by action type
   * @param {string} actionType - Action type (create, update, delete)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of history records
   */
  async findByActionType(actionType, options = {}) {
    try {
      return await this.find({ actionType }, options);
    } catch (error) {
      throw new Error(`Failed to find history by action type: ${error.message}`);
    }
  }

  /**
   * Find history by user who made the change
   * @param {string} updatedBy - User ID who made the change
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of history records
   */
  async findByUpdatedBy(updatedBy, options = {}) {
    try {
      return await this.find({ updatedBy }, options);
    } catch (error) {
      throw new Error(`Failed to find history by updated by: ${error.message}`);
    }
  }

  /**
   * Find history within date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of history records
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
      throw new Error(`Failed to find history by date range: ${error.message}`);
    }
  }

  /**
   * Find history for specific client and field
   * @param {string} clientId - Client ID
   * @param {string} fieldName - Field name
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of history records
   */
  async findByClientAndField(clientId, fieldName, options = {}) {
    try {
      const defaultOptions = {
        sort: { createdAt: -1 },
        ...options
      };
      return await this.find({ clientId, fieldName }, defaultOptions);
    } catch (error) {
      throw new Error(`Failed to find history by client and field: ${error.message}`);
    }
  }

  /**
   * Find recent changes for a client
   * @param {string} clientId - Client ID
   * @param {number} hours - Number of hours to look back (default: 24)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of recent history records
   */
  async findRecentChanges(clientId, hours = 24, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setHours(cutoffDate.getHours() - hours);
      
      return await this.find({
        clientId,
        createdAt: { $gte: cutoffDate }
      }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find recent changes: ${error.message}`);
    }
  }

  /**
   * Find all changes made by a specific user
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of history records
   */
  async findChangesByUser(userId, options = {}) {
    try {
      return await this.find({ updatedBy: userId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find changes by user: ${error.message}`);
    }
  }

  /**
   * Get change summary for a client
   * @param {string} clientId - Client ID
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Object>} Change summary
   */
  async getChangeSummary(clientId, startDate = null, endDate = null) {
    try {
      const matchStage = { clientId };
      
      if (startDate && endDate) {
        matchStage.createdAt = {
          $gte: startDate,
          $lte: endDate
        };
      }

      const summary = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalChanges: { $sum: 1 },
            createActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'create'] }, 1, 0] }
            },
            updateActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'update'] }, 1, 0] }
            },
            deleteActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'delete'] }, 1, 0] }
            },
            uniqueFields: { $addToSet: '$fieldName' },
            uniqueUsers: { $addToSet: '$updatedBy' },
            firstChange: { $min: '$createdAt' },
            lastChange: { $max: '$createdAt' }
          }
        },
        {
          $project: {
            totalChanges: 1,
            createActions: 1,
            updateActions: 1,
            deleteActions: 1,
            uniqueFieldsCount: { $size: '$uniqueFields' },
            uniqueUsersCount: { $size: '$uniqueUsers' },
            firstChange: 1,
            lastChange: 1
          }
        }
      ]);

      const fieldChanges = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$fieldName',
            changeCount: { $sum: 1 },
            lastChanged: { $max: '$createdAt' }
          }
        },
        { $sort: { changeCount: -1 } }
      ]);

      const userChanges = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$updatedBy',
            changeCount: { $sum: 1 },
            lastChange: { $max: '$createdAt' }
          }
        },
        { $sort: { changeCount: -1 } }
      ]);

      return {
        summary: summary[0] || {
          totalChanges: 0,
          createActions: 0,
          updateActions: 0,
          deleteActions: 0,
          uniqueFieldsCount: 0,
          uniqueUsersCount: 0,
          firstChange: null,
          lastChange: null
        },
        fieldChanges,
        userChanges
      };
    } catch (error) {
      throw new Error(`Failed to get change summary: ${error.message}`);
    }
  }

  /**
   * Get audit trail for a specific field
   * @param {string} clientId - Client ID
   * @param {string} fieldName - Field name
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Audit trail for the field
   */
  async getFieldAuditTrail(clientId, fieldName, options = {}) {
    try {
      return await this.find({ clientId, fieldName }, {
        sort: { createdAt: 1 },
        populate: {
          path: 'updatedBy',
          select: 'firstName lastName email'
        },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to get field audit trail: ${error.message}`);
    }
  }

  /**
   * Find changes that match specific criteria
   * @param {Object} criteria - Search criteria
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching history records
   */
  async findByCriteria(criteria, options = {}) {
    try {
      const query = {};
      
      if (criteria.clientId) {
        query.clientId = criteria.clientId;
      }
      
      if (criteria.fieldName) {
        query.fieldName = criteria.fieldName;
      }
      
      if (criteria.actionType) {
        query.actionType = criteria.actionType;
      }
      
      if (criteria.updatedBy) {
        query.updatedBy = criteria.updatedBy;
      }
      
      if (criteria.dateFrom || criteria.dateTo) {
        query.createdAt = {};
        if (criteria.dateFrom) {
          query.createdAt.$gte = criteria.dateFrom;
        }
        if (criteria.dateTo) {
          query.createdAt.$lte = criteria.dateTo;
        }
      }
      
      if (criteria.previousValue !== undefined) {
        query.previousValue = criteria.previousValue;
      }
      
      if (criteria.currentValue !== undefined) {
        query.currentValue = criteria.currentValue;
      }

      return await this.find(query, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find by criteria: ${error.message}`);
    }
  }

  /**
   * Get most frequently changed fields
   * @param {string} clientId - Client ID (optional)
   * @param {number} limit - Number of results to return
   * @returns {Promise<Array>} Array of field change statistics
   */
  async getMostChangedFields(clientId = null, limit = 10) {
    try {
      const matchStage = clientId ? { clientId } : {};
      
      return await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$fieldName',
            changeCount: { $sum: 1 },
            lastChanged: { $max: '$createdAt' },
            uniqueClients: { $addToSet: '$clientId' }
          }
        },
        {
          $project: {
            fieldName: '$_id',
            changeCount: 1,
            lastChanged: 1,
            uniqueClientsCount: { $size: '$uniqueClients' }
          }
        },
        { $sort: { changeCount: -1 } },
        { $limit: limit }
      ]);
    } catch (error) {
      throw new Error(`Failed to get most changed fields: ${error.message}`);
    }
  }

  /**
   * Get user activity statistics
   * @param {Date} startDate - Start date (optional)
   * @param {Date} endDate - End date (optional)
   * @returns {Promise<Array>} Array of user activity statistics
   */
  async getUserActivityStats(startDate = null, endDate = null) {
    try {
      const matchStage = {};
      
      if (startDate && endDate) {
        matchStage.createdAt = {
          $gte: startDate,
          $lte: endDate
        };
      }

      return await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$updatedBy',
            totalChanges: { $sum: 1 },
            uniqueClients: { $addToSet: '$clientId' },
            createActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'create'] }, 1, 0] }
            },
            updateActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'update'] }, 1, 0] }
            },
            deleteActions: {
              $sum: { $cond: [{ $eq: ['$actionType', 'delete'] }, 1, 0] }
            },
            firstActivity: { $min: '$createdAt' },
            lastActivity: { $max: '$createdAt' }
          }
        },
        {
          $project: {
            userId: '$_id',
            totalChanges: 1,
            uniqueClientsCount: { $size: '$uniqueClients' },
            createActions: 1,
            updateActions: 1,
            deleteActions: 1,
            firstActivity: 1,
            lastActivity: 1
          }
        },
        { $sort: { totalChanges: -1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get user activity stats: ${error.message}`);
    }
  }

  /**
   * Delete old history records
   * @param {Date} cutoffDate - Date before which to delete records
   * @returns {Promise<Object>} Delete result
   */
  async deleteOldRecords(cutoffDate) {
    try {
      return await this.deleteMany({
        createdAt: { $lt: cutoffDate }
      });
    } catch (error) {
      throw new Error(`Failed to delete old records: ${error.message}`);
    }
  }
}

module.exports = ClientHistoryRepository;