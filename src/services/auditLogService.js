const AuditLogRepository = require('../repositories/AuditLogRepository');
const UserRepository = require('../repositories/UserRepository');

/**
 * Audit Log Service
 * Business logic for audit log and system activity tracking
 */
class AuditLogService {
  constructor() {
    this.auditLogRepository = new AuditLogRepository();
    this.userRepository = new UserRepository();
  }

  /**
   * Get all audit logs with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated audit logs
   */
  async getAllAuditLogs(filters = {}, options = {}) {
    try {
      return await this.auditLogRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get audit logs: ${error.message}`);
    }
  }

  /**
   * Get audit log by ID
   * @param {string} id - Audit log ID
   * @returns {Promise<Object|null>} Audit log or null
   */
  async getAuditLogById(id) {
    try {
      return await this.auditLogRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get audit log: ${error.message}`);
    }
  }

  /**
   * Create new audit log
   * @param {Object} auditLogData - Audit log data
   * @returns {Promise<Object>} Created audit log
   */
  async createAuditLog(auditLogData) {
    try {
      // Validate user exists if provided
      if (auditLogData.userId) {
        const user = await this.userRepository.findById(auditLogData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      // Validate performer exists if provided
      if (auditLogData.performedBy) {
        const performer = await this.userRepository.findById(auditLogData.performedBy);
        if (!performer) {
          throw new Error('Performer not found');
        }
      }

      // Set default values
      const auditLogDefaults = {
        timestamp: new Date(),
        severity: auditLogData.severity || this.determineSeverity(auditLogData.action),
        status: 'logged'
      };

      // Validate action and resource type
      this.validateAuditLogData(auditLogData);

      // Detect security events
      const isSecurityEvent = this.isSecurityEvent(auditLogData.action);
      if (isSecurityEvent) {
        auditLogDefaults.isSecurityEvent = true;
        auditLogDefaults.severity = 'high';
      }

      const auditLog = await this.auditLogRepository.create({
        ...auditLogDefaults,
        ...auditLogData
      });

      // Handle security events
      if (isSecurityEvent) {
        await this.handleSecurityEvent(auditLog);
      }

      return auditLog;
    } catch (error) {
      throw new Error(`Failed to create audit log: ${error.message}`);
    }
  }

  /**
   * Get audit logs by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated audit logs
   */
  async getAuditLogsByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.auditLogRepository.paginate(combinedFilters, {
        ...options,
        populate: [{ path: 'performedBy', select: 'firstName lastName' }]
      });
    } catch (error) {
      throw new Error(`Failed to get user audit logs: ${error.message}`);
    }
  }

  /**
   * Get audit logs by resource
   * @param {string} resourceType - Resource type
   * @param {string} resourceId - Resource ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated audit logs
   */
  async getAuditLogsByResource(resourceType, resourceId, filters = {}, options = {}) {
    try {
      const combinedFilters = {
        resourceType,
        resourceId,
        ...filters
      };

      return await this.auditLogRepository.paginate(combinedFilters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get resource audit logs: ${error.message}`);
    }
  }

  /**
   * Get audit log statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (hour, day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getAuditLogStats(filters = {}, groupBy = 'day') {
    try {
      // Action distribution
      const actionPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$action',
            count: { $sum: 1 },
            avgSeverity: {
              $avg: {
                $switch: {
                  branches: [
                    { case: { $eq: ['$severity', 'low'] }, then: 1 },
                    { case: { $eq: ['$severity', 'medium'] }, then: 2 },
                    { case: { $eq: ['$severity', 'high'] }, then: 3 },
                    { case: { $eq: ['$severity', 'critical'] }, then: 4 }
                  ],
                  default: 1
                }
              }
            }
          }
        },
        { $sort: { count: -1 } }
      ];

      const actionStats = await this.auditLogRepository.aggregate(actionPipeline);

      // Resource type distribution
      const resourcePipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$resourceType',
            count: { $sum: 1 },
            uniqueResources: { $addToSet: '$resourceId' }
          }
        },
        {
          $addFields: {
            uniqueResourceCount: { $size: '$uniqueResources' }
          }
        },
        { $sort: { count: -1 } }
      ];

      const resourceStats = await this.auditLogRepository.aggregate(resourcePipeline);

      // Severity distribution
      const severityPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$severity',
            count: { $sum: 1 }
          }
        }
      ];

      const severityStats = await this.auditLogRepository.aggregate(severityPipeline);

      // Time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timePipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            securityEvents: {
              $sum: { $cond: [{ $eq: ['$isSecurityEvent', true] }, 1, 0] }
            },
            criticalEvents: {
              $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] }
            },
            uniqueUsers: { $addToSet: '$userId' }
          }
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.auditLogRepository.aggregate(timePipeline);

      // User activity statistics
      const userActivityPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$userId',
            activityCount: { $sum: 1 },
            lastActivity: { $max: '$timestamp' },
            actions: { $addToSet: '$action' }
          }
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user'
          }
        },
        {
          $addFields: {
            actionCount: { $size: '$actions' },
            userName: {
              $concat: [
                { $arrayElemAt: ['$user.firstName', 0] },
                ' ',
                { $arrayElemAt: ['$user.lastName', 0] }
              ]
            }
          }
        },
        { $sort: { activityCount: -1 } },
        { $limit: 10 }
      ];

      const userActivityStats = await this.auditLogRepository.aggregate(userActivityPipeline);

      return {
        actionStats,
        resourceStats,
        severityStats,
        timeStats,
        userActivityStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get audit log statistics: ${error.message}`);
    }
  }

  /**
   * Export audit logs
   * @param {Object} filters - Filter criteria
   * @param {string} format - Export format
   * @returns {Promise<Object|null>} Export data
   */
  async exportAuditLogs(filters = {}, format = 'csv') {
    try {
      const auditLogs = await this.auditLogRepository.find(filters, {
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ],
        sort: { timestamp: -1 },
        limit: 10000 // Limit for performance
      });

      if (!auditLogs || auditLogs.length === 0) {
        return null;
      }

      const exportData = await this.generateExportData(auditLogs, format);
      const filename = `audit_logs_${new Date().toISOString().split('T')[0]}.${format}`;
      const contentType = this.getContentType(format);

      return {
        filename,
        contentType,
        buffer: Buffer.from(exportData, 'utf8')
      };
    } catch (error) {
      throw new Error(`Failed to export audit logs: ${error.message}`);
    }
  }

  /**
   * Get security events
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Security events
   */
  async getSecurityEvents(filters = {}, options = {}) {
    try {
      const securityFilters = {
        ...filters,
        isSecurityEvent: true
      };

      return await this.auditLogRepository.paginate(securityFilters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get security events: ${error.message}`);
    }
  }

  /**
   * Get failed login attempts
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Failed login attempts
   */
  async getFailedLoginAttempts(filters = {}, options = {}) {
    try {
      const loginFilters = {
        ...filters,
        action: 'FAILED_LOGIN'
      };

      return await this.auditLogRepository.paginate(loginFilters, {
        ...options,
        populate: [{ path: 'userId', select: 'firstName lastName email' }]
      });
    } catch (error) {
      throw new Error(`Failed to get failed login attempts: ${error.message}`);
    }
  }

  /**
   * Get data access logs
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Data access logs
   */
  async getDataAccessLogs(filters = {}, options = {}) {
    try {
      const accessActions = ['READ', 'VIEW', 'DOWNLOAD', 'EXPORT', 'ACCESS'];
      const accessFilters = {
        ...filters,
        action: { $in: accessActions }
      };

      return await this.auditLogRepository.paginate(accessFilters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get data access logs: ${error.message}`);
    }
  }

  /**
   * Get system changes
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} System changes
   */
  async getSystemChanges(filters = {}, options = {}) {
    try {
      const changeActions = ['CREATE', 'UPDATE', 'DELETE', 'CONFIGURE', 'MODIFY'];
      const changeFilters = {
        ...filters,
        action: { $in: changeActions }
      };

      return await this.auditLogRepository.paginate(changeFilters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get system changes: ${error.message}`);
    }
  }

  /**
   * Search audit logs
   * @param {string} searchTerm - Search term
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Search results
   */
  async searchAuditLogs(searchTerm, filters = {}, options = {}) {
    try {
      const searchFilters = {
        ...filters,
        $or: [
          { action: { $regex: searchTerm, $options: 'i' } },
          { resourceType: { $regex: searchTerm, $options: 'i' } },
          { 'details.description': { $regex: searchTerm, $options: 'i' } },
          { ipAddress: { $regex: searchTerm, $options: 'i' } },
          { userAgent: { $regex: searchTerm, $options: 'i' } }
        ]
      };

      return await this.auditLogRepository.paginate(searchFilters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'performedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to search audit logs: ${error.message}`);
    }
  }

  /**
   * Get audit log summary
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Summary statistics
   */
  async getAuditLogSummary(filters = {}) {
    try {
      const pipeline = [
        { $match: filters },
        {
          $group: {
            _id: null,
            totalLogs: { $sum: 1 },
            securityEvents: {
              $sum: { $cond: [{ $eq: ['$isSecurityEvent', true] }, 1, 0] }
            },
            criticalEvents: {
              $sum: { $cond: [{ $eq: ['$severity', 'critical'] }, 1, 0] }
            },
            highSeverityEvents: {
              $sum: { $cond: [{ $eq: ['$severity', 'high'] }, 1, 0] }
            },
            uniqueUsers: { $addToSet: '$userId' },
            uniqueResources: { $addToSet: '$resourceId' },
            firstLogDate: { $min: '$timestamp' },
            lastLogDate: { $max: '$timestamp' },
            topActions: {
              $push: '$action'
            }
          }
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' },
            uniqueResourceCount: { $size: '$uniqueResources' }
          }
        }
      ];

      const summaryResult = await this.auditLogRepository.aggregate(pipeline);
      const summary = summaryResult[0] || {
        totalLogs: 0,
        securityEvents: 0,
        criticalEvents: 0,
        highSeverityEvents: 0,
        uniqueUserCount: 0,
        uniqueResourceCount: 0
      };

      // Get top actions
      if (summary.topActions) {
        const actionCounts = {};
        summary.topActions.forEach(action => {
          actionCounts[action] = (actionCounts[action] || 0) + 1;
        });
        
        summary.topActions = Object.entries(actionCounts)
          .sort(([,a], [,b]) => b - a)
          .slice(0, 5)
          .map(([action, count]) => ({ action, count }));
      }

      // Calculate security score (0-100)
      const securityScore = this.calculateSecurityScore(summary);
      summary.securityScore = securityScore;

      return summary;
    } catch (error) {
      throw new Error(`Failed to get audit log summary: ${error.message}`);
    }
  }

  /**
   * Validate audit log data
   * @param {Object} auditLogData - Audit log data to validate
   */
  validateAuditLogData(auditLogData) {
    if (!auditLogData.action) {
      throw new Error('Action is required');
    }

    if (!auditLogData.resourceType) {
      throw new Error('Resource type is required');
    }

    const validSeverities = ['low', 'medium', 'high', 'critical'];
    if (auditLogData.severity && !validSeverities.includes(auditLogData.severity)) {
      throw new Error('Invalid severity level');
    }
  }

  /**
   * Determine severity based on action
   * @param {string} action - Action performed
   * @returns {string} Severity level
   */
  determineSeverity(action) {
    const criticalActions = ['DELETE_USER', 'DELETE_SYSTEM', 'SECURITY_BREACH', 'UNAUTHORIZED_ACCESS'];
    const highActions = ['CREATE_USER', 'UPDATE_PERMISSIONS', 'FAILED_LOGIN', 'PASSWORD_CHANGE'];
    const mediumActions = ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'];

    if (criticalActions.includes(action)) return 'critical';
    if (highActions.includes(action)) return 'high';
    if (mediumActions.includes(action)) return 'medium';
    return 'low';
  }

  /**
   * Check if action is a security event
   * @param {string} action - Action performed
   * @returns {boolean} Is security event
   */
  isSecurityEvent(action) {
    const securityActions = [
      'FAILED_LOGIN',
      'UNAUTHORIZED_ACCESS',
      'PERMISSION_DENIED',
      'SECURITY_BREACH',
      'SUSPICIOUS_ACTIVITY',
      'PASSWORD_CHANGE',
      'ACCOUNT_LOCKED',
      'MULTIPLE_FAILED_ATTEMPTS'
    ];
    
    return securityActions.includes(action);
  }

  /**
   * Handle security event
   * @param {Object} auditLog - Audit log object
   */
  async handleSecurityEvent(auditLog) {
    try {
      // Here you would implement security event handling
      // Such as sending alerts, triggering security protocols, etc.
      
      // For now, we'll just log it
      console.log(`Security event detected: ${auditLog.action} by user ${auditLog.userId}`);
      
      // You could also:
      // - Send email alerts to administrators
      // - Trigger automated security responses
      // - Update security metrics
      // - Log to external security systems
    } catch (error) {
      console.error('Failed to handle security event:', error);
    }
  }

  /**
   * Generate export data
   * @param {Array} auditLogs - Audit logs to export
   * @param {string} format - Export format
   * @returns {Promise<string>} Export data
   */
  async generateExportData(auditLogs, format) {
    switch (format) {
      case 'csv':
        return this.convertToCSV(auditLogs);
      case 'json':
        return JSON.stringify(auditLogs, null, 2);
      case 'xml':
        return this.convertToXML(auditLogs);
      default:
        return JSON.stringify(auditLogs, null, 2);
    }
  }

  /**
   * Convert audit logs to CSV format
   * @param {Array} auditLogs - Audit logs to convert
   * @returns {string} CSV data
   */
  convertToCSV(auditLogs) {
    const headers = [
      'Timestamp',
      'Action',
      'Resource Type',
      'Resource ID',
      'User',
      'Performed By',
      'Severity',
      'IP Address',
      'Details'
    ];

    const csvRows = [headers.join(',')];

    auditLogs.forEach(log => {
      const row = [
        log.timestamp,
        log.action,
        log.resourceType,
        log.resourceId || '',
        log.userId ? `${log.userId.firstName} ${log.userId.lastName}` : '',
        log.performedBy ? `${log.performedBy.firstName} ${log.performedBy.lastName}` : '',
        log.severity,
        log.ipAddress || '',
        JSON.stringify(log.details || {})
      ];
      csvRows.push(row.map(field => `"${field}"`).join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * Convert audit logs to XML format
   * @param {Array} auditLogs - Audit logs to convert
   * @returns {string} XML data
   */
  convertToXML(auditLogs) {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<auditLogs>\n';
    
    auditLogs.forEach(log => {
      xml += '  <auditLog>\n';
      xml += `    <timestamp>${log.timestamp}</timestamp>\n`;
      xml += `    <action>${log.action}</action>\n`;
      xml += `    <resourceType>${log.resourceType}</resourceType>\n`;
      xml += `    <resourceId>${log.resourceId || ''}</resourceId>\n`;
      xml += `    <userId>${log.userId ? log.userId._id : ''}</userId>\n`;
      xml += `    <performedBy>${log.performedBy ? log.performedBy._id : ''}</performedBy>\n`;
      xml += `    <severity>${log.severity}</severity>\n`;
      xml += `    <ipAddress>${log.ipAddress || ''}</ipAddress>\n`;
      xml += `    <details>${JSON.stringify(log.details || {})}</details>\n`;
      xml += '  </auditLog>\n';
    });
    
    xml += '</auditLogs>';
    return xml;
  }

  /**
   * Get content type for format
   * @param {string} format - File format
   * @returns {string} Content type
   */
  getContentType(format) {
    const contentTypes = {
      'csv': 'text/csv',
      'json': 'application/json',
      'xml': 'application/xml',
      'excel': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };
    return contentTypes[format] || 'application/octet-stream';
  }

  /**
   * Calculate security score based on audit log summary
   * @param {Object} summary - Audit log summary
   * @returns {number} Security score (0-100)
   */
  calculateSecurityScore(summary) {
    if (summary.totalLogs === 0) return 100;

    const securityEventRatio = summary.securityEvents / summary.totalLogs;
    const criticalEventRatio = summary.criticalEvents / summary.totalLogs;
    const highSeverityRatio = summary.highSeverityEvents / summary.totalLogs;

    // Calculate score (lower ratios = higher score)
    let score = 100;
    score -= securityEventRatio * 30; // Security events reduce score by up to 30 points
    score -= criticalEventRatio * 40; // Critical events reduce score by up to 40 points
    score -= highSeverityRatio * 20;  // High severity events reduce score by up to 20 points

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Get time grouping for aggregation
   * @param {string} groupBy - Group by period
   * @returns {Object} MongoDB grouping expression
   */
  getTimeGrouping(groupBy) {
    switch (groupBy) {
      case 'hour':
        return {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' },
          day: { $dayOfMonth: '$timestamp' },
          hour: { $hour: '$timestamp' }
        };
      case 'day':
        return {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' },
          day: { $dayOfMonth: '$timestamp' }
        };
      case 'week':
        return {
          year: { $year: '$timestamp' },
          week: { $week: '$timestamp' }
        };
      case 'month':
        return {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' }
        };
      default:
        return {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' },
          day: { $dayOfMonth: '$timestamp' }
        };
    }
  }
}

module.exports = AuditLogService;