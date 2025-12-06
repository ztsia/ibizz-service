const ReportRepository = require('../repositories/ReportRepository');
const UserRepository = require('../repositories/UserRepository');
const TaxFormRepository = require('../repositories/TaxFormRepository');
const FinancialStatementRepository = require('../repositories/FinancialStatementRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');
const LhdnSubmissionRepository = require('../repositories/LhdnSubmissionRepository');

/**
 * Report Service
 * Business logic for report generation and management
 */
class ReportService {
  constructor() {
    this.reportRepository = new ReportRepository();
    this.userRepository = new UserRepository();
    this.taxFormRepository = new TaxFormRepository();
    this.financialStatementRepository = new FinancialStatementRepository();
    this.auditLogRepository = new AuditLogRepository();
    this.lhdnSubmissionRepository = new LhdnSubmissionRepository();
  }

  /**
   * Get all reports with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated reports
   */
  async getAllReports(filters = {}, options = {}) {
    try {
      return await this.reportRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email companyName' },
          { path: 'createdBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get reports: ${error.message}`);
    }
  }

  /**
   * Get report by ID
   * @param {string} id - Report ID
   * @returns {Promise<Object|null>} Report or null
   */
  async getReportById(id) {
    try {
      return await this.reportRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email companyName' },
          { path: 'createdBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get report: ${error.message}`);
    }
  }

  /**
   * Create new report
   * @param {Object} reportData - Report data
   * @returns {Promise<Object>} Created report
   */
  async createReport(reportData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(reportData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Generate report reference number
      const referenceNumber = await this.generateReportReference(reportData.reportType);

      // Set default values
      const reportDefaults = {
        status: 'draft',
        referenceNumber,
        generatedAt: null,
        filePath: null,
        fileSize: 0
      };

      // Validate report parameters
      if (reportData.parameters) {
        this.validateReportParameters(reportData.parameters, reportData.reportType);
      }

      const report = await this.reportRepository.create({
        ...reportDefaults,
        ...reportData
      });

      // Create audit log
      await this.auditLogRepository.create({
        userId: reportData.userId,
        action: 'CREATE_REPORT',
        resourceType: 'Report',
        resourceId: report._id,
        details: {
          reportType: reportData.reportType,
          reportName: reportData.reportName,
          referenceNumber
        },
        performedBy: reportData.createdBy
      });

      return report;
    } catch (error) {
      throw new Error(`Failed to create report: ${error.message}`);
    }
  }

  /**
   * Update report
   * @param {string} id - Report ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated report
   */
  async updateReport(id, updateData) {
    try {
      // Check if report exists
      const existingReport = await this.reportRepository.findById(id);
      if (!existingReport) {
        throw new Error('Report not found');
      }

      // Check if report can be updated
      if (existingReport.status === 'generating') {
        throw new Error('Cannot update report while generating');
      }

      // Validate user exists if being updated
      if (updateData.userId) {
        const user = await this.userRepository.findById(updateData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      // Validate report parameters if being updated
      if (updateData.parameters) {
        const reportType = updateData.reportType || existingReport.reportType;
        this.validateReportParameters(updateData.parameters, reportType);
      }

      const updatedReport = await this.reportRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: existingReport.userId,
        action: 'UPDATE_REPORT',
        resourceType: 'Report',
        resourceId: id,
        details: {
          updatedFields: Object.keys(updateData),
          referenceNumber: existingReport.referenceNumber
        },
        performedBy: updateData.updatedBy
      });

      return updatedReport;
    } catch (error) {
      throw new Error(`Failed to update report: ${error.message}`);
    }
  }

  /**
   * Delete report
   * @param {string} id - Report ID
   * @returns {Promise<Object|null>} Deleted report
   */
  async deleteReport(id) {
    try {
      // Check if report can be deleted
      const report = await this.reportRepository.findById(id);
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status === 'generating') {
        throw new Error('Cannot delete report while generating');
      }

      const deletedReport = await this.reportRepository.delete(id);

      // Create audit log
      await this.auditLogRepository.create({
        userId: report.userId,
        action: 'DELETE_REPORT',
        resourceType: 'Report',
        resourceId: id,
        details: {
          reportType: report.reportType,
          reportName: report.reportName,
          referenceNumber: report.referenceNumber
        }
      });

      return deletedReport;
    } catch (error) {
      throw new Error(`Failed to delete report: ${error.message}`);
    }
  }

  /**
   * Get reports by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated reports
   */
  async getReportsByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.reportRepository.paginate(combinedFilters, {
        ...options,
        populate: [{ path: 'createdBy', select: 'firstName lastName' }]
      });
    } catch (error) {
      throw new Error(`Failed to get user reports: ${error.message}`);
    }
  }

  /**
   * Generate report
   * @param {string} id - Report ID
   * @param {string} format - Output format (pdf, excel, csv, html)
   * @param {string} generatedBy - User ID who generated the report
   * @returns {Promise<Object|null>} Updated report
   */
  async generateReport(id, format = 'pdf', generatedBy) {
    try {
      const report = await this.reportRepository.findById(id, {
        populate: [{ path: 'userId', select: 'firstName lastName email companyName' }]
      });
      
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status === 'generating') {
        throw new Error('Report is already being generated');
      }

      // Update status to generating
      await this.reportRepository.update(id, {
        status: 'generating',
        generationStartedAt: new Date()
      });

      try {
        // Generate report data based on type
        const reportData = await this.generateReportData(report);
        
        // Generate file based on format
        const fileResult = await this.generateReportFile(reportData, format, report);

        // Update report with generated file info
        const updatedReport = await this.reportRepository.update(id, {
          status: 'completed',
          generatedAt: new Date(),
          filePath: fileResult.filePath,
          fileSize: fileResult.fileSize,
          format,
          generatedBy
        });

        // Create audit log
        await this.auditLogRepository.create({
          userId: report.userId,
          action: 'GENERATE_REPORT',
          resourceType: 'Report',
          resourceId: id,
          details: {
            format,
            fileSize: fileResult.fileSize,
            referenceNumber: report.referenceNumber
          },
          performedBy: generatedBy
        });

        return updatedReport;
      } catch (generationError) {
        // Update status to failed if generation fails
        await this.reportRepository.update(id, {
          status: 'failed',
          errorMessage: generationError.message,
          generationFailedAt: new Date()
        });
        
        throw generationError;
      }
    } catch (error) {
      throw new Error(`Failed to generate report: ${error.message}`);
    }
  }

  /**
   * Download report
   * @param {string} id - Report ID
   * @param {string} format - Download format
   * @returns {Promise<Object|null>} File data
   */
  async downloadReport(id, format = 'pdf') {
    try {
      const report = await this.reportRepository.findById(id);
      if (!report) {
        return null;
      }

      if (report.status !== 'completed') {
        throw new Error('Report is not ready for download');
      }

      if (!report.filePath) {
        throw new Error('Report file not found');
      }

      // Here you would retrieve the file from storage
      // For now, we'll return a placeholder
      const filename = `${report.reportName}_${report.referenceNumber}.${format}`;
      const contentType = this.getContentType(format);
      
      return {
        filename,
        contentType,
        buffer: Buffer.from(`Report: ${report.reportName}\nGenerated: ${report.generatedAt}`, 'utf8')
      };
    } catch (error) {
      throw new Error(`Failed to download report: ${error.message}`);
    }
  }

  /**
   * Schedule report
   * @param {string} id - Report ID
   * @param {string} frequency - Schedule frequency
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date (optional)
   * @param {Array} recipients - Email recipients
   * @param {string} scheduledBy - User ID who scheduled
   * @returns {Promise<Object|null>} Updated report
   */
  async scheduleReport(id, frequency, startDate, endDate, recipients, scheduledBy) {
    try {
      const report = await this.reportRepository.findById(id);
      if (!report) {
        throw new Error('Report not found');
      }

      const scheduleData = {
        status: 'scheduled',
        schedule: {
          frequency,
          startDate: new Date(startDate),
          endDate: endDate ? new Date(endDate) : null,
          recipients,
          isActive: true,
          nextRunDate: this.calculateNextRunDate(frequency, new Date(startDate))
        },
        scheduledBy,
        scheduledAt: new Date()
      };

      const updatedReport = await this.reportRepository.update(id, scheduleData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: report.userId,
        action: 'SCHEDULE_REPORT',
        resourceType: 'Report',
        resourceId: id,
        details: {
          frequency,
          startDate,
          endDate,
          recipients: recipients.length,
          referenceNumber: report.referenceNumber
        },
        performedBy: scheduledBy
      });

      return updatedReport;
    } catch (error) {
      throw new Error(`Failed to schedule report: ${error.message}`);
    }
  }

  /**
   * Cancel scheduled report
   * @param {string} id - Report ID
   * @param {string} cancelledBy - User ID who cancelled
   * @returns {Promise<Object|null>} Updated report
   */
  async cancelScheduledReport(id, cancelledBy) {
    try {
      const report = await this.reportRepository.findById(id);
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status !== 'scheduled') {
        throw new Error('Report is not scheduled');
      }

      const updateData = {
        status: 'draft',
        'schedule.isActive': false,
        scheduleCancelledBy: cancelledBy,
        scheduleCancelledAt: new Date()
      };

      const updatedReport = await this.reportRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: report.userId,
        action: 'CANCEL_SCHEDULED_REPORT',
        resourceType: 'Report',
        resourceId: id,
        details: {
          referenceNumber: report.referenceNumber
        },
        performedBy: cancelledBy
      });

      return updatedReport;
    } catch (error) {
      throw new Error(`Failed to cancel scheduled report: ${error.message}`);
    }
  }

  /**
   * Get report templates
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Report templates
   */
  async getReportTemplates(filters = {}, options = {}) {
    try {
      // This would typically come from a templates collection
      // For now, we'll return predefined templates
      const templates = [
        {
          _id: '1',
          name: 'Tax Summary Report',
          category: 'tax',
          reportType: 'tax_summary',
          description: 'Comprehensive tax summary for the specified period',
          parameters: ['startDate', 'endDate', 'taxYear'],
          isActive: true
        },
        {
          _id: '2',
          name: 'Financial Statement Report',
          category: 'financial',
          reportType: 'financial_statement',
          description: 'Complete financial statements including P&L and Balance Sheet',
          parameters: ['startDate', 'endDate', 'includeNotes'],
          isActive: true
        },
        {
          _id: '3',
          name: 'Audit Trail Report',
          category: 'audit',
          reportType: 'audit_trail',
          description: 'Detailed audit trail of all system activities',
          parameters: ['startDate', 'endDate', 'userId', 'actionType'],
          isActive: true
        },
        {
          _id: '4',
          name: 'Compliance Report',
          category: 'compliance',
          reportType: 'compliance_report',
          description: 'Regulatory compliance status and submissions',
          parameters: ['startDate', 'endDate', 'regulatoryBody'],
          isActive: true
        }
      ];

      // Apply filters
      let filteredTemplates = templates;
      if (filters.category) {
        filteredTemplates = templates.filter(t => t.category === filters.category);
      }

      // Apply pagination
      const page = options.page || 1;
      const limit = options.limit || 20;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;

      return {
        docs: filteredTemplates.slice(startIndex, endIndex),
        totalDocs: filteredTemplates.length,
        limit,
        page,
        totalPages: Math.ceil(filteredTemplates.length / limit),
        hasNextPage: endIndex < filteredTemplates.length,
        hasPrevPage: page > 1
      };
    } catch (error) {
      throw new Error(`Failed to get report templates: ${error.message}`);
    }
  }

  /**
   * Create report from template
   * @param {string} templateId - Template ID
   * @param {Object} reportData - Report data
   * @returns {Promise<Object>} Created report
   */
  async createReportFromTemplate(templateId, reportData) {
    try {
      // Get template (this would typically come from a templates collection)
      const templates = await this.getReportTemplates();
      const template = templates.docs.find(t => t._id === templateId);
      
      if (!template) {
        throw new Error('Report template not found');
      }

      // Merge template data with provided data
      const mergedData = {
        reportName: reportData.reportName || template.name,
        reportType: template.reportType,
        description: reportData.description || template.description,
        templateId,
        ...reportData
      };

      return await this.createReport(mergedData);
    } catch (error) {
      throw new Error(`Failed to create report from template: ${error.message}`);
    }
  }

  /**
   * Get report statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getReportStats(filters = {}, groupBy = 'month') {
    try {
      // Status distribution
      const statusPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgFileSize: { $avg: '$fileSize' }
          }
        }
      ];

      const statusStats = await this.reportRepository.aggregate(statusPipeline);

      // Report type distribution
      const typePipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$reportType',
            count: { $sum: 1 },
            avgGenerationTime: {
              $avg: {
                $subtract: ['$generatedAt', '$generationStartedAt']
              }
            }
          }
        }
      ];

      const typeStats = await this.reportRepository.aggregate(typePipeline);

      // Time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timePipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            totalFileSize: { $sum: '$fileSize' }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.reportRepository.aggregate(timePipeline);

      return {
        statusStats,
        typeStats,
        timeStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get report statistics: ${error.message}`);
    }
  }

  /**
   * Share report
   * @param {string} id - Report ID
   * @param {Array} recipients - Email recipients
   * @param {string} message - Share message
   * @param {Date} expiresAt - Expiration date
   * @param {string} sharedBy - User ID who shared
   * @returns {Promise<Object|null>} Share result
   */
  async shareReport(id, recipients, message, expiresAt, sharedBy) {
    try {
      const report = await this.reportRepository.findById(id);
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status !== 'completed') {
        throw new Error('Only completed reports can be shared');
      }

      const shareData = {
        sharedWith: recipients,
        sharedBy,
        sharedAt: new Date(),
        shareMessage: message,
        shareExpiresAt: expiresAt ? new Date(expiresAt) : null,
        shareStatus: 'active'
      };

      const updatedReport = await this.reportRepository.update(id, shareData);

      // Here you would send emails to recipients
      // For now, we'll just log the action
      await this.auditLogRepository.create({
        userId: report.userId,
        action: 'SHARE_REPORT',
        resourceType: 'Report',
        resourceId: id,
        details: {
          recipients: recipients.length,
          message: message ? 'with message' : 'without message',
          expiresAt,
          referenceNumber: report.referenceNumber
        },
        performedBy: sharedBy
      });

      return {
        reportId: id,
        sharedWith: recipients,
        shareToken: `share_${id}_${Date.now()}`, // Generate secure token
        expiresAt
      };
    } catch (error) {
      throw new Error(`Failed to share report: ${error.message}`);
    }
  }

  /**
   * Get shared reports
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Shared reports
   */
  async getSharedReports(filters = {}, options = {}) {
    try {
      return await this.reportRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email companyName' },
          { path: 'sharedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get shared reports: ${error.message}`);
    }
  }

  /**
   * Export report data
   * @param {string} id - Report ID
   * @param {string} format - Export format
   * @returns {Promise<Object|null>} Export data
   */
  async exportReportData(id, format = 'csv') {
    try {
      const report = await this.reportRepository.findById(id);
      if (!report) {
        return null;
      }

      // Generate export data based on format
      const exportData = await this.generateExportData(report, format);
      const filename = `${report.reportName}_data_${report.referenceNumber}.${format}`;
      const contentType = this.getContentType(format);

      return {
        filename,
        contentType,
        buffer: Buffer.from(exportData, 'utf8')
      };
    } catch (error) {
      throw new Error(`Failed to export report data: ${error.message}`);
    }
  }

  /**
   * Generate report reference number
   * @param {string} reportType - Report type
   * @returns {Promise<string>} Reference number
   */
  async generateReportReference(reportType) {
    const prefix = this.getReportTypePrefix(reportType);
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    
    return `${prefix}${timestamp}${random}`;
  }

  /**
   * Get report type prefix
   * @param {string} reportType - Report type
   * @returns {string} Prefix
   */
  getReportTypePrefix(reportType) {
    const prefixes = {
      'tax_summary': 'TS',
      'financial_statement': 'FS',
      'audit_trail': 'AT',
      'compliance_report': 'CR',
      'custom': 'CR'
    };
    return prefixes[reportType] || 'RPT';
  }

  /**
   * Validate report parameters
   * @param {Object} parameters - Parameters to validate
   * @param {string} reportType - Report type
   */
  validateReportParameters(parameters, reportType) {
    if (!parameters || typeof parameters !== 'object') {
      throw new Error('Report parameters must be an object');
    }

    // Basic validation based on report type
    const requiredParams = this.getRequiredParameters(reportType);
    for (const param of requiredParams) {
      if (!parameters[param]) {
        throw new Error(`Required parameter '${param}' is missing`);
      }
    }
  }

  /**
   * Get required parameters for report type
   * @param {string} reportType - Report type
   * @returns {Array} Required parameters
   */
  getRequiredParameters(reportType) {
    const paramMap = {
      'tax_summary': ['startDate', 'endDate'],
      'financial_statement': ['startDate', 'endDate'],
      'audit_trail': ['startDate', 'endDate'],
      'compliance_report': ['startDate', 'endDate'],
      'custom': []
    };
    return paramMap[reportType] || [];
  }

  /**
   * Generate report data based on type
   * @param {Object} report - Report object
   * @returns {Promise<Object>} Report data
   */
  async generateReportData(report) {
    try {
      switch (report.reportType) {
        case 'tax_summary':
          return await this.generateTaxSummaryData(report);
        case 'financial_statement':
          return await this.generateFinancialStatementData(report);
        case 'audit_trail':
          return await this.generateAuditTrailData(report);
        case 'compliance_report':
          return await this.generateComplianceReportData(report);
        default:
          return await this.generateCustomReportData(report);
      }
    } catch (error) {
      throw new Error(`Failed to generate report data: ${error.message}`);
    }
  }

  /**
   * Generate tax summary data
   * @param {Object} report - Report object
   * @returns {Promise<Object>} Tax summary data
   */
  async generateTaxSummaryData(report) {
    const { startDate, endDate } = report.parameters;
    
    // Get tax forms for the period
    const taxForms = await this.taxFormRepository.find({
      userId: report.userId,
      createdAt: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    // Get LHDN submissions
    const submissions = await this.lhdnSubmissionRepository.find({
      userId: report.userId,
      submittedAt: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    return {
      period: { startDate, endDate },
      taxForms: taxForms.length,
      submissions: submissions.length,
      totalTaxPayable: taxForms.reduce((sum, form) => sum + (form.taxPayable || 0), 0),
      submissionStatus: submissions.map(s => ({ type: s.submissionType, status: s.status }))
    };
  }

  /**
   * Generate financial statement data
   * @param {Object} report - Report object
   * @returns {Promise<Object>} Financial statement data
   */
  async generateFinancialStatementData(report) {
    const { startDate, endDate } = report.parameters;
    
    // Get financial statements for the period
    const statements = await this.financialStatementRepository.find({
      userId: report.userId,
      statementDate: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    return {
      period: { startDate, endDate },
      statements: statements.map(s => ({
        type: s.statementType,
        date: s.statementDate,
        totalAssets: s.totalAssets,
        totalLiabilities: s.totalLiabilities,
        totalEquity: s.totalEquity
      }))
    };
  }

  /**
   * Generate audit trail data
   * @param {Object} report - Report object
   * @returns {Promise<Object>} Audit trail data
   */
  async generateAuditTrailData(report) {
    const { startDate, endDate, userId, actionType } = report.parameters;
    
    const filters = {
      timestamp: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    };

    if (userId) filters.userId = userId;
    if (actionType) filters.action = actionType;

    const auditLogs = await this.auditLogRepository.find(filters, {
      populate: [{ path: 'userId', select: 'firstName lastName email' }]
    });

    return {
      period: { startDate, endDate },
      totalActivities: auditLogs.length,
      activities: auditLogs.map(log => ({
        timestamp: log.timestamp,
        user: log.userId ? `${log.userId.firstName} ${log.userId.lastName}` : 'System',
        action: log.action,
        resourceType: log.resourceType,
        details: log.details
      }))
    };
  }

  /**
   * Generate compliance report data
   * @param {Object} report - Report object
   * @returns {Promise<Object>} Compliance report data
   */
  async generateComplianceReportData(report) {
    const { startDate, endDate } = report.parameters;
    
    // Get submissions for compliance check
    const submissions = await this.lhdnSubmissionRepository.find({
      userId: report.userId,
      submittedAt: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    });

    const complianceStatus = {
      totalSubmissions: submissions.length,
      acceptedSubmissions: submissions.filter(s => s.status === 'accepted').length,
      rejectedSubmissions: submissions.filter(s => s.status === 'rejected').length,
      pendingSubmissions: submissions.filter(s => s.status === 'pending').length
    };

    return {
      period: { startDate, endDate },
      complianceStatus,
      submissions: submissions.map(s => ({
        type: s.submissionType,
        status: s.status,
        submittedAt: s.submittedAt,
        referenceNumber: s.referenceNumber
      }))
    };
  }

  /**
   * Generate custom report data
   * @param {Object} report - Report object
   * @returns {Promise<Object>} Custom report data
   */
  async generateCustomReportData(report) {
    // Custom report logic would go here
    return {
      reportName: report.reportName,
      generatedAt: new Date(),
      customData: report.parameters || {}
    };
  }

  /**
   * Generate report file
   * @param {Object} reportData - Report data
   * @param {string} format - File format
   * @param {Object} report - Report object
   * @returns {Promise<Object>} File result
   */
  async generateReportFile(reportData, format, report) {
    // Here you would use libraries like PDFKit, ExcelJS, etc.
    // For now, we'll return a placeholder
    const content = JSON.stringify(reportData, null, 2);
    const filePath = `/reports/${report._id}_${Date.now()}.${format}`;
    const fileSize = Buffer.byteLength(content, 'utf8');

    return {
      filePath,
      fileSize
    };
  }

  /**
   * Generate export data
   * @param {Object} report - Report object
   * @param {string} format - Export format
   * @returns {Promise<string>} Export data
   */
  async generateExportData(report, format) {
    const reportData = await this.generateReportData(report);
    
    switch (format) {
      case 'csv':
        return this.convertToCSV(reportData);
      case 'json':
        return JSON.stringify(reportData, null, 2);
      case 'xml':
        return this.convertToXML(reportData);
      default:
        return JSON.stringify(reportData, null, 2);
    }
  }

  /**
   * Convert data to CSV format
   * @param {Object} data - Data to convert
   * @returns {string} CSV data
   */
  convertToCSV(data) {
    // Simple CSV conversion - in production, use a proper CSV library
    const headers = Object.keys(data).join(',');
    const values = Object.values(data).map(v => 
      typeof v === 'object' ? JSON.stringify(v) : v
    ).join(',');
    
    return `${headers}\n${values}`;
  }

  /**
   * Convert data to XML format
   * @param {Object} data - Data to convert
   * @returns {string} XML data
   */
  convertToXML(data) {
    // Simple XML conversion - in production, use a proper XML library
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<report>\n';
    
    for (const [key, value] of Object.entries(data)) {
      xml += `  <${key}>${typeof value === 'object' ? JSON.stringify(value) : value}</${key}>\n`;
    }
    
    xml += '</report>';
    return xml;
  }

  /**
   * Get content type for format
   * @param {string} format - File format
   * @returns {string} Content type
   */
  getContentType(format) {
    const contentTypes = {
      'pdf': 'application/pdf',
      'excel': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'csv': 'text/csv',
      'html': 'text/html',
      'json': 'application/json',
      'xml': 'application/xml'
    };
    return contentTypes[format] || 'application/octet-stream';
  }

  /**
   * Calculate next run date for scheduled reports
   * @param {string} frequency - Schedule frequency
   * @param {Date} startDate - Start date
   * @returns {Date} Next run date
   */
  calculateNextRunDate(frequency, startDate) {
    const nextDate = new Date(startDate);
    
    switch (frequency) {
      case 'daily':
        nextDate.setDate(nextDate.getDate() + 1);
        break;
      case 'weekly':
        nextDate.setDate(nextDate.getDate() + 7);
        break;
      case 'monthly':
        nextDate.setMonth(nextDate.getMonth() + 1);
        break;
      case 'quarterly':
        nextDate.setMonth(nextDate.getMonth() + 3);
        break;
      case 'yearly':
        nextDate.setFullYear(nextDate.getFullYear() + 1);
        break;
      default:
        nextDate.setDate(nextDate.getDate() + 1);
    }
    
    return nextDate;
  }

  /**
   * Get time grouping for aggregation
   * @param {string} groupBy - Group by period
   * @returns {Object} MongoDB grouping expression
   */
  getTimeGrouping(groupBy) {
    switch (groupBy) {
      case 'day':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
      case 'week':
        return {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' }
        };
      case 'month':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        };
      case 'year':
        return {
          year: { $year: '$createdAt' }
        };
      default:
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        };
    }
  }
}

module.exports = ReportService;