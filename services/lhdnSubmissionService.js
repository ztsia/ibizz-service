const LhdnSubmissionRepository = require('../repositories/LhdnSubmissionRepository');
const UserRepository = require('../repositories/UserRepository');
const TaxFormRepository = require('../repositories/TaxFormRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');

/**
 * LHDN Submission Service
 * Business logic for LHDN (Lembaga Hasil Dalam Negeri) submission operations
 */
class LhdnSubmissionService {
  constructor() {
    this.lhdnSubmissionRepository = new LhdnSubmissionRepository();
    this.userRepository = new UserRepository();
    this.taxFormRepository = new TaxFormRepository();
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all LHDN submissions with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated submissions
   */
  async getAllSubmissions(filters = {}, options = {}) {
    try {
      return await this.lhdnSubmissionRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email companyName' },
          { path: 'taxFormId', select: 'formType formName version' },
          { path: 'submittedBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get LHDN submissions: ${error.message}`);
    }
  }

  /**
   * Get LHDN submission by ID
   * @param {string} id - Submission ID
   * @returns {Promise<Object|null>} Submission or null
   */
  async getSubmissionById(id) {
    try {
      return await this.lhdnSubmissionRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email companyName icNumber' },
          { path: 'taxFormId', select: 'formType formName version fields' },
          { path: 'submittedBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get LHDN submission: ${error.message}`);
    }
  }

  /**
   * Create new LHDN submission
   * @param {Object} submissionData - Submission data
   * @returns {Promise<Object>} Created submission
   */
  async createSubmission(submissionData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(submissionData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate tax form exists if provided
      if (submissionData.taxFormId) {
        const taxForm = await this.taxFormRepository.findById(submissionData.taxFormId);
        if (!taxForm) {
          throw new Error('Tax form not found');
        }
      }

      // Check for duplicate submission for the same user, type, and year
      const existingSubmission = await this.lhdnSubmissionRepository.findOne({
        userId: submissionData.userId,
        submissionType: submissionData.submissionType,
        taxYear: submissionData.taxYear,
        status: { $nin: ['cancelled', 'rejected'] }
      });

      if (existingSubmission) {
        throw new Error(`A ${submissionData.submissionType} submission for ${submissionData.taxYear} already exists for this user`);
      }

      // Generate submission reference number
      const referenceNumber = await this.generateReferenceNumber(submissionData.submissionType, submissionData.taxYear);

      // Set default values
      const submissionDefaults = {
        status: 'draft',
        referenceNumber,
        submittedAt: new Date(),
        retryCount: 0
      };

      // Validate form data structure
      if (submissionData.formData) {
        this.validateFormData(submissionData.formData, submissionData.submissionType);
      }

      const submission = await this.lhdnSubmissionRepository.create({
        ...submissionDefaults,
        ...submissionData
      });

      // Create audit log
      await this.auditLogRepository.create({
        userId: submissionData.userId,
        action: 'CREATE_LHDN_SUBMISSION',
        resourceType: 'LhdnSubmission',
        resourceId: submission._id,
        details: {
          submissionType: submissionData.submissionType,
          taxYear: submissionData.taxYear,
          referenceNumber
        },
        performedBy: submissionData.submittedBy
      });

      return submission;
    } catch (error) {
      throw new Error(`Failed to create LHDN submission: ${error.message}`);
    }
  }

  /**
   * Update LHDN submission
   * @param {string} id - Submission ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated submission
   */
  async updateSubmission(id, updateData) {
    try {
      // Check if submission exists
      const existingSubmission = await this.lhdnSubmissionRepository.findById(id);
      if (!existingSubmission) {
        throw new Error('LHDN submission not found');
      }

      // Check if submission can be updated
      if (['submitted', 'accepted'].includes(existingSubmission.status)) {
        throw new Error('Cannot update submitted or accepted submission');
      }

      // Validate user exists if being updated
      if (updateData.userId) {
        const user = await this.userRepository.findById(updateData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      // Validate tax form exists if being updated
      if (updateData.taxFormId) {
        const taxForm = await this.taxFormRepository.findById(updateData.taxFormId);
        if (!taxForm) {
          throw new Error('Tax form not found');
        }
      }

      // Validate form data structure if being updated
      if (updateData.formData) {
        const submissionType = updateData.submissionType || existingSubmission.submissionType;
        this.validateFormData(updateData.formData, submissionType);
      }

      const updatedSubmission = await this.lhdnSubmissionRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: existingSubmission.userId,
        action: 'UPDATE_LHDN_SUBMISSION',
        resourceType: 'LhdnSubmission',
        resourceId: id,
        details: {
          updatedFields: Object.keys(updateData),
          referenceNumber: existingSubmission.referenceNumber
        },
        performedBy: updateData.updatedBy
      });

      return updatedSubmission;
    } catch (error) {
      throw new Error(`Failed to update LHDN submission: ${error.message}`);
    }
  }

  /**
   * Delete LHDN submission
   * @param {string} id - Submission ID
   * @returns {Promise<Object|null>} Deleted submission
   */
  async deleteSubmission(id) {
    try {
      // Check if submission can be deleted
      const submission = await this.lhdnSubmissionRepository.findById(id);
      if (!submission) {
        throw new Error('LHDN submission not found');
      }

      if (['submitted', 'accepted'].includes(submission.status)) {
        throw new Error('Cannot delete submitted or accepted submission');
      }

      const deletedSubmission = await this.lhdnSubmissionRepository.delete(id);

      // Create audit log
      await this.auditLogRepository.create({
        userId: submission.userId,
        action: 'DELETE_LHDN_SUBMISSION',
        resourceType: 'LhdnSubmission',
        resourceId: id,
        details: {
          submissionType: submission.submissionType,
          taxYear: submission.taxYear,
          referenceNumber: submission.referenceNumber
        }
      });

      return deletedSubmission;
    } catch (error) {
      throw new Error(`Failed to delete LHDN submission: ${error.message}`);
    }
  }

  /**
   * Get submissions by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated submissions
   */
  async getSubmissionsByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.lhdnSubmissionRepository.paginate(combinedFilters, {
        ...options,
        populate: [
          { path: 'taxFormId', select: 'formType formName version' },
          { path: 'submittedBy', select: 'firstName lastName' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get user LHDN submissions: ${error.message}`);
    }
  }

  /**
   * Submit to LHDN
   * @param {string} id - Submission ID
   * @param {string} submittedBy - User ID who submitted
   * @returns {Promise<Object|null>} Updated submission
   */
  async submitToLhdn(id, submittedBy) {
    try {
      const submission = await this.lhdnSubmissionRepository.findById(id);
      if (!submission) {
        throw new Error('LHDN submission not found');
      }

      if (submission.status !== 'draft' && submission.status !== 'rejected') {
        throw new Error('Only draft or rejected submissions can be submitted');
      }

      // Validate submission data before submitting
      this.validateSubmissionForSubmit(submission);

      // Here you would integrate with LHDN API
      // For now, we'll simulate the submission process
      const submissionResult = await this.processLhdnSubmission(submission);

      const updateData = {
        status: 'submitted',
        submittedAt: new Date(),
        submittedBy,
        lhdnReferenceNumber: submissionResult.lhdnReferenceNumber,
        submissionData: submissionResult.submissionData,
        retryCount: submission.retryCount + 1
      };

      const updatedSubmission = await this.lhdnSubmissionRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: submission.userId,
        action: 'SUBMIT_TO_LHDN',
        resourceType: 'LhdnSubmission',
        resourceId: id,
        details: {
          lhdnReferenceNumber: submissionResult.lhdnReferenceNumber,
          referenceNumber: submission.referenceNumber
        },
        performedBy: submittedBy
      });

      return updatedSubmission;
    } catch (error) {
      // Update submission status to failed if submission fails
      await this.lhdnSubmissionRepository.update(id, {
        status: 'failed',
        errorMessage: error.message,
        lastAttemptAt: new Date()
      });
      
      throw new Error(`Failed to submit to LHDN: ${error.message}`);
    }
  }

  /**
   * Check submission status from LHDN
   * @param {string} id - Submission ID
   * @returns {Promise<Object|null>} Status information
   */
  async checkSubmissionStatus(id) {
    try {
      const submission = await this.lhdnSubmissionRepository.findById(id);
      if (!submission) {
        throw new Error('LHDN submission not found');
      }

      if (!submission.lhdnReferenceNumber) {
        return {
          status: submission.status,
          message: 'Submission not yet sent to LHDN'
        };
      }

      // Here you would check status with LHDN API
      // For now, we'll simulate the status check
      const lhdnStatus = await this.checkLhdnStatus(submission.lhdnReferenceNumber);

      // Update local status if different
      if (lhdnStatus.status !== submission.status) {
        await this.lhdnSubmissionRepository.update(id, {
          status: lhdnStatus.status,
          statusMessage: lhdnStatus.message,
          lastStatusCheck: new Date()
        });
      }

      return {
        localStatus: submission.status,
        lhdnStatus: lhdnStatus.status,
        message: lhdnStatus.message,
        lastUpdated: lhdnStatus.lastUpdated,
        lhdnReferenceNumber: submission.lhdnReferenceNumber
      };
    } catch (error) {
      throw new Error(`Failed to check submission status: ${error.message}`);
    }
  }

  /**
   * Retry failed submission
   * @param {string} id - Submission ID
   * @param {string} retriedBy - User ID who retried
   * @returns {Promise<Object|null>} Updated submission
   */
  async retrySubmission(id, retriedBy) {
    try {
      const submission = await this.lhdnSubmissionRepository.findById(id);
      if (!submission) {
        throw new Error('LHDN submission not found');
      }

      if (submission.status !== 'failed' && submission.status !== 'rejected') {
        throw new Error('Only failed or rejected submissions can be retried');
      }

      if (submission.retryCount >= 3) {
        throw new Error('Maximum retry attempts exceeded');
      }

      // Reset submission for retry
      const updateData = {
        status: 'pending',
        errorMessage: null,
        lastAttemptAt: new Date(),
        retriedBy
      };

      const updatedSubmission = await this.lhdnSubmissionRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: submission.userId,
        action: 'RETRY_LHDN_SUBMISSION',
        resourceType: 'LhdnSubmission',
        resourceId: id,
        details: {
          retryCount: submission.retryCount + 1,
          referenceNumber: submission.referenceNumber
        },
        performedBy: retriedBy
      });

      // Attempt to submit again
      return await this.submitToLhdn(id, retriedBy);
    } catch (error) {
      throw new Error(`Failed to retry submission: ${error.message}`);
    }
  }

  /**
   * Cancel submission
   * @param {string} id - Submission ID
   * @param {string} reason - Cancellation reason
   * @param {string} cancelledBy - User ID who cancelled
   * @returns {Promise<Object|null>} Cancelled submission
   */
  async cancelSubmission(id, reason, cancelledBy) {
    try {
      const submission = await this.lhdnSubmissionRepository.findById(id);
      if (!submission) {
        throw new Error('LHDN submission not found');
      }

      if (['accepted', 'cancelled'].includes(submission.status)) {
        throw new Error('Cannot cancel accepted or already cancelled submission');
      }

      const updateData = {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy,
        cancellationReason: reason
      };

      const updatedSubmission = await this.lhdnSubmissionRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        userId: submission.userId,
        action: 'CANCEL_LHDN_SUBMISSION',
        resourceType: 'LhdnSubmission',
        resourceId: id,
        details: {
          reason,
          referenceNumber: submission.referenceNumber
        },
        performedBy: cancelledBy
      });

      return updatedSubmission;
    } catch (error) {
      throw new Error(`Failed to cancel submission: ${error.message}`);
    }
  }

  /**
   * Get submission statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getSubmissionStats(filters = {}, groupBy = 'month') {
    try {
      // Status distribution
      const statusPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgRetryCount: { $avg: '$retryCount' }
          }
        }
      ];

      const statusStats = await this.lhdnSubmissionRepository.aggregate(statusPipeline);

      // Submission type distribution
      const typePipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$submissionType',
            count: { $sum: 1 },
            successRate: {
              $avg: {
                $cond: [{ $eq: ['$status', 'accepted'] }, 1, 0]
              }
            }
          }
        }
      ];

      const typeStats = await this.lhdnSubmissionRepository.aggregate(typePipeline);

      // Time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timePipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            successCount: {
              $sum: { $cond: [{ $eq: ['$status', 'accepted'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            avgRetryCount: { $avg: '$retryCount' }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.lhdnSubmissionRepository.aggregate(timePipeline);

      // Calculate success rates
      const successRateStats = timeStats.map(stat => ({
        ...stat,
        successRate: stat.count > 0 ? (stat.successCount / stat.count) * 100 : 0
      }));

      return {
        statusStats,
        typeStats,
        timeStats: successRateStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get submission statistics: ${error.message}`);
    }
  }

  /**
   * Get submission file
   * @param {string} id - Submission ID
   * @returns {Promise<Object|null>} File data
   */
  async getSubmissionFile(id) {
    try {
      const submission = await this.lhdnSubmissionRepository.findById(id);
      if (!submission) {
        return null;
      }

      if (!submission.filePath) {
        return null;
      }

      // Here you would retrieve the file from storage
      // For now, we'll return a placeholder
      return {
        filename: `submission_${submission.referenceNumber}.xml`,
        contentType: 'application/xml',
        buffer: Buffer.from(`<?xml version="1.0"?>\n<submission>${JSON.stringify(submission.formData)}</submission>`, 'utf8')
      };
    } catch (error) {
      throw new Error(`Failed to get submission file: ${error.message}`);
    }
  }

  /**
   * Generate reference number
   * @param {string} submissionType - Submission type
   * @param {number} taxYear - Tax year
   * @returns {Promise<string>} Reference number
   */
  async generateReferenceNumber(submissionType, taxYear) {
    const prefix = this.getSubmissionTypePrefix(submissionType);
    const year = taxYear.toString().slice(-2);
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    
    return `${prefix}${year}${timestamp}${random}`;
  }

  /**
   * Get submission type prefix
   * @param {string} submissionType - Submission type
   * @returns {string} Prefix
   */
  getSubmissionTypePrefix(submissionType) {
    const prefixes = {
      'income_tax': 'IT',
      'gst': 'GST',
      'sst': 'SST',
      'payroll_tax': 'PT',
      'withholding_tax': 'WT'
    };
    return prefixes[submissionType] || 'SUB';
  }

  /**
   * Validate form data structure
   * @param {Object} formData - Form data to validate
   * @param {string} submissionType - Submission type
   */
  validateFormData(formData, submissionType) {
    if (!formData || typeof formData !== 'object') {
      throw new Error('Form data must be an object');
    }

    // Basic validation based on submission type
    const requiredFields = this.getRequiredFields(submissionType);
    for (const field of requiredFields) {
      if (!formData[field]) {
        throw new Error(`Required field '${field}' is missing from form data`);
      }
    }
  }

  /**
   * Get required fields for submission type
   * @param {string} submissionType - Submission type
   * @returns {Array} Required fields
   */
  getRequiredFields(submissionType) {
    const fieldMap = {
      'income_tax': ['taxpayerName', 'icNumber', 'income', 'taxPayable'],
      'gst': ['businessName', 'gstNumber', 'totalSales', 'totalPurchases'],
      'sst': ['businessName', 'sstNumber', 'taxableSales', 'sstPayable'],
      'payroll_tax': ['companyName', 'employeeCount', 'totalSalary', 'taxDeducted'],
      'withholding_tax': ['payerName', 'payeeName', 'paymentAmount', 'taxWithheld']
    };
    return fieldMap[submissionType] || [];
  }

  /**
   * Validate submission for submit
   * @param {Object} submission - Submission to validate
   */
  validateSubmissionForSubmit(submission) {
    if (!submission.formData) {
      throw new Error('Form data is required for submission');
    }

    if (!submission.userId) {
      throw new Error('User ID is required for submission');
    }

    if (!submission.submissionType) {
      throw new Error('Submission type is required');
    }

    if (!submission.taxYear) {
      throw new Error('Tax year is required');
    }
  }

  /**
   * Process LHDN submission (simulate API call)
   * @param {Object} submission - Submission data
   * @returns {Promise<Object>} Submission result
   */
  async processLhdnSubmission(submission) {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Simulate random success/failure for demo
    const success = Math.random() > 0.1; // 90% success rate
    
    if (!success) {
      throw new Error('LHDN API returned an error: Invalid form data');
    }

    return {
      lhdnReferenceNumber: `LHDN${Date.now()}`,
      submissionData: {
        submittedAt: new Date(),
        apiResponse: 'Submission accepted',
        processingTime: '1.2s'
      }
    };
  }

  /**
   * Check LHDN status (simulate API call)
   * @param {string} lhdnReferenceNumber - LHDN reference number
   * @returns {Promise<Object>} Status result
   */
  async checkLhdnStatus(lhdnReferenceNumber) {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // Simulate status progression
    const statuses = ['submitted', 'processing', 'accepted'];
    const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];

    return {
      status: randomStatus,
      message: `Submission ${randomStatus}`,
      lastUpdated: new Date()
    };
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
          year: { $year: '$submittedAt' },
          month: { $month: '$submittedAt' },
          day: { $dayOfMonth: '$submittedAt' }
        };
      case 'week':
        return {
          year: { $year: '$submittedAt' },
          week: { $week: '$submittedAt' }
        };
      case 'month':
        return {
          year: { $year: '$submittedAt' },
          month: { $month: '$submittedAt' }
        };
      case 'year':
        return {
          year: { $year: '$submittedAt' }
        };
      default:
        return {
          year: { $year: '$submittedAt' },
          month: { $month: '$submittedAt' }
        };
    }
  }
}

module.exports = LhdnSubmissionService;