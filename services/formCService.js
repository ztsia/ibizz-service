const { FormCRepository, ClientRepository, TaxCalculationRepository, UserRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');
const NotificationService = require('./notificationService');

/**
 * Form C Service
 * Handles business logic for Form C operations
 */
class FormCService {
  /**
   * Create a new Form C
   * @param {Object} formData - Form C data
   * @param {string} userId - User ID creating the form
   * @returns {Promise<Object>} Created Form C
   */
  static async createFormC(formData, userId) {
    const {
      clientId,
      taxYear,
      companyName,
      registrationNumber,
      businessAddress,
      principalActivities,
      accountingPeriod,
      financialData,
      taxComputations,
      metadata
    } = formData;

    // Verify client exists
    const clientRepo = new ClientRepository();
    const client = await clientRepo.findById(clientId);
    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Check if Form C already exists for this client and tax year
    const formCRepo = new FormCRepository();
    const existingForm = await formCRepo.findByClientAndYear(clientId, taxYear);
    if (existingForm) {
      throw new Error('FORM_C_ALREADY_EXISTS');
    }

    // Create Form C
    const formC = await formCRepo.create({
      clientId,
      taxYear,
      companyName,
      registrationNumber,
      businessAddress: businessAddress || {},
      principalActivities: principalActivities || '',
      accountingPeriod: accountingPeriod || {
        startDate: new Date(`${taxYear}-01-01`),
        endDate: new Date(`${taxYear}-12-31`)
      },
      financialData: financialData || {},
      taxComputations: taxComputations || {},
      status: 'draft',
      submissionDate: null,
      approvalDate: null,
      rejectionDate: null,
      approvalNotes: null,
      rejectionReason: null,
      metadata: metadata || {},
      createdBy: userId,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return formC;
  }

  /**
   * Get Form C records with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Form C records and pagination info
   */
  static async getFormCRecords(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;

    // Build query based on user role
    let query = {};

    // Role-based filtering
    if (userRole === 'tax_preparer') {
      query.createdBy = userId; // Tax preparers can only see their own forms
    }
    // Admin can see all forms

    // Apply additional filters
    if (filters.clientId) query.clientId = filters.clientId;
    if (filters.taxYear) query.taxYear = filters.taxYear;
    if (filters.status) query.status = filters.status;
    if (filters.companyName) {
      query.companyName = new RegExp(filters.companyName, 'i');
    }

    const formCRepo = new FormCRepository();
    const result = await formCRepo.paginate(query, {
      page,
      limit,
      sort: { taxYear: -1, createdAt: -1 },
      populate: [
        { path: 'clientId', select: 'companyName contactPerson email phone' },
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    return {
      formCRecords: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get Form C by ID
   * @param {string} formId - Form C ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Form C
   */
  static async getFormCById(formId, userRole, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId, {
      populate: [
        { path: 'clientId', select: 'companyName contactPerson email phone address' },
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && formC.createdBy._id.toString() !== userId) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    return formC;
  }

  /**
   * Update Form C
   * @param {string} formId - Form C ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated Form C
   */
  static async updateFormC(formId, updateData, userRole, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && formC.createdBy.toString() !== userId) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check if form is already submitted
    if (formC.status !== 'draft' && formC.status !== 'rejected') {
      throw new Error('FORM_C_ALREADY_SUBMITTED');
    }

    // Update timestamp
    updateData.updatedAt = new Date();

    // Update Form C
    const updatedForm = await formCRepo.update(formId, updateData);
    return updatedForm;
  }

  /**
   * Delete Form C
   * @param {string} formId - Form C ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteFormC(formId, userRole) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check if form can be deleted (only drafts can be deleted)
    if (formC.status !== 'draft') {
      throw new Error('FORM_C_CANNOT_DELETE');
    }

    // Delete Form C
    await formCRepo.delete(formId);
    return true;
  }

  /**
   * Submit Form C
   * @param {string} formId - Form C ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated Form C
   */
  static async submitFormC(formId, userRole, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && formC.createdBy.toString() !== userId) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check if form is already submitted
    if (formC.status === 'submitted' || formC.status === 'approved') {
      throw new Error('FORM_C_ALREADY_SUBMITTED');
    }

    // Validate form before submission
    const validationResult = this.validateFormC(formC);
    if (!validationResult.isValid) {
      throw new Error('FORM_C_VALIDATION_FAILED');
    }

    // Update form status to submitted
    const updatedForm = await formCRepo.update(formId, {
      status: 'submitted',
      submissionDate: new Date(),
      updatedAt: new Date()
    });

    // Send notification to admin users for approval
    try {
      const userRepo = new UserRepository();
      const adminUsers = await userRepo.find({ role: 'admin' });
      const adminUserIds = adminUsers.map(u => u._id.toString());

      if (adminUserIds.length > 0) {
        const clientName = formC.clientId?.name || formC.companyName || 'Unknown Client';
        const submitterName = formC.createdBy?.firstName
          ? `${formC.createdBy.firstName} ${formC.createdBy.lastName || ''}`.trim()
          : 'A user';

        await NotificationService.createSubmissionApprovalNotification(
          adminUserIds,
          {
            id: formId,
            type: 'Form C',
            clientName,
            taxYear: formC.taxYear
          },
          submitterName
        );
      }
    } catch (notifError) {
      console.error('Failed to send submission notification:', notifError);
      // Don't fail the submission if notification fails
    }

    return updatedForm;
  }

  /**
   * Approve Form C
   * @param {string} formId - Form C ID
   * @param {string} approvalNotes - Approval notes
   * @param {string} userId - User ID approving the form
   * @returns {Promise<Object>} Updated Form C
   */
  static async approveFormC(formId, approvalNotes, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check if form is submitted
    if (formC.status !== 'submitted') {
      throw new Error('FORM_C_NOT_SUBMITTED');
    }

    // Update form status to approved
    const updatedForm = await formCRepo.update(formId, {
      status: 'approved',
      approvalDate: new Date(),
      approvalNotes: approvalNotes || null,
      approvedBy: userId,
      updatedAt: new Date()
    });

    // Send status update notification to the form creator
    try {
      const creatorId = formC.createdBy?._id || formC.createdBy;
      if (creatorId) {
        const clientName = formC.clientId?.name || formC.companyName || 'Unknown Client';
        const userRepo = new UserRepository();
        const approver = await userRepo.findById(userId);
        const approverName = approver?.firstName
          ? `${approver.firstName} ${approver.lastName || ''}`.trim()
          : 'Admin';

        await NotificationService.createStatusUpdateNotification(
          creatorId.toString(),
          {
            id: formId,
            type: 'Form C',
            clientName,
            taxYear: formC.taxYear
          },
          'submitted',
          'approved',
          approverName
        );
      }
    } catch (notifError) {
      console.error('Failed to send approval notification:', notifError);
    }

    return updatedForm;
  }

  /**
   * Reject Form C
   * @param {string} formId - Form C ID
   * @param {string} rejectionReason - Rejection reason
   * @param {string} userId - User ID rejecting the form
   * @returns {Promise<Object>} Updated Form C
   */
  static async rejectFormC(formId, rejectionReason, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check if form is submitted
    if (formC.status !== 'submitted') {
      throw new Error('FORM_C_NOT_SUBMITTED');
    }

    // Update form status to rejected
    const updatedForm = await formCRepo.update(formId, {
      status: 'rejected',
      rejectionDate: new Date(),
      rejectionReason,
      rejectedBy: userId,
      updatedAt: new Date()
    });

    // Send rejection notification to the form creator
    try {
      const creatorId = formC.createdBy?._id || formC.createdBy;
      if (creatorId) {
        const clientName = formC.clientId?.name || formC.companyName || 'Unknown Client';
        const userRepo = new UserRepository();
        const rejector = await userRepo.findById(userId);
        const rejectorName = rejector?.firstName
          ? `${rejector.firstName} ${rejector.lastName || ''}`.trim()
          : 'Admin';

        await NotificationService.createRejectionNotification(
          creatorId.toString(),
          {
            id: formId,
            type: 'Form C',
            clientName,
            taxYear: formC.taxYear
          },
          rejectionReason,
          rejectorName
        );
      }
    } catch (notifError) {
      console.error('Failed to send rejection notification:', notifError);
    }

    return updatedForm;
  }

  /**
   * Calculate tax for Form C
   * @param {string} formId - Form C ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax calculation result
   */
  static async calculateTaxForFormC(formId, userRole, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && formC.createdBy.toString() !== userId) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check if sufficient financial data is available
    if (!formC.financialData || Object.keys(formC.financialData).length === 0) {
      throw new Error('INSUFFICIENT_FINANCIAL_DATA');
    }

    // Perform tax calculation
    const calculationResult = this.performTaxCalculation(formC);

    // Save calculation result
    const taxCalculationRepo = new TaxCalculationRepository();
    const taxCalculation = await taxCalculationRepo.create({
      entityId: formId,
      entityType: 'FormC',
      taxYear: formC.taxYear,
      calculationType: 'corporate_tax',
      inputData: formC.financialData,
      calculationResults: calculationResult,
      calculatedBy: userId,
      calculatedAt: new Date()
    });

    // Update Form C with calculation results
    await formCRepo.update(formId, {
      taxComputations: calculationResult,
      updatedAt: new Date()
    });

    return {
      calculationId: taxCalculation._id,
      ...calculationResult
    };
  }

  /**
   * Validate Form C
   * @param {Object} formC - Form C data
   * @returns {Object} Validation result
   */
  static validateFormC(formC) {
    const errors = [];
    const warnings = [];

    // Required fields validation
    if (!formC.companyName || formC.companyName.trim() === '') {
      errors.push('Company name is required');
    }

    if (!formC.registrationNumber || formC.registrationNumber.trim() === '') {
      errors.push('Registration number is required');
    }

    if (!formC.principalActivities || formC.principalActivities.trim() === '') {
      warnings.push('Principal activities should be specified');
    }

    // Accounting period validation
    if (formC.accountingPeriod) {
      const startDate = new Date(formC.accountingPeriod.startDate);
      const endDate = new Date(formC.accountingPeriod.endDate);

      if (startDate >= endDate) {
        errors.push('Accounting period start date must be before end date');
      }

      const periodLength = (endDate - startDate) / (1000 * 60 * 60 * 24);
      if (periodLength > 366) {
        warnings.push('Accounting period is longer than 12 months');
      }
    }

    // Financial data validation
    if (formC.financialData) {
      if (formC.financialData.revenue && formC.financialData.revenue < 0) {
        errors.push('Revenue cannot be negative');
      }

      if (formC.financialData.expenses && formC.financialData.expenses < 0) {
        errors.push('Expenses cannot be negative');
      }

      if (formC.financialData.revenue && formC.financialData.expenses) {
        const profit = formC.financialData.revenue - formC.financialData.expenses;
        if (profit < 0) {
          warnings.push('Company shows a loss for the tax year');
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Perform tax calculation for Form C
   * @param {Object} formC - Form C data
   * @returns {Object} Tax calculation result
   */
  static performTaxCalculation(formC) {
    const financialData = formC.financialData;
    const taxYear = formC.taxYear;

    // Basic corporate tax calculation for Malaysia
    // This is a simplified version - actual tax calculation would be more complex

    const revenue = financialData.revenue || 0;
    const expenses = financialData.expenses || 0;
    const allowableDeductions = financialData.allowableDeductions || 0;
    const capitalAllowances = financialData.capitalAllowances || 0;

    // Calculate adjusted income
    const grossIncome = revenue;
    const totalDeductions = expenses + allowableDeductions + capitalAllowances;
    const adjustedIncome = Math.max(0, grossIncome - totalDeductions);

    // Apply tax rates (simplified Malaysian corporate tax rates)
    let taxPayable = 0;
    let taxRate = 0;

    if (adjustedIncome <= 600000) {
      // Small and Medium Enterprise (SME) rate
      if (adjustedIncome <= 600000) {
        taxPayable = adjustedIncome * 0.17; // 17% for first RM600k
        taxRate = 17;
      }
    } else {
      // Standard corporate tax rate
      taxPayable = (600000 * 0.17) + ((adjustedIncome - 600000) * 0.24); // 24% above RM600k
      taxRate = 24;
    }

    // Apply tax credits and reliefs
    const taxCredits = financialData.taxCredits || 0;
    const finalTaxPayable = Math.max(0, taxPayable - taxCredits);

    // Calculate installment payments and balance
    const installmentsPaid = financialData.installmentsPaid || 0;
    const taxBalance = finalTaxPayable - installmentsPaid;

    return {
      grossIncome,
      totalDeductions,
      adjustedIncome,
      taxRate,
      taxPayable,
      taxCredits,
      finalTaxPayable,
      installmentsPaid,
      taxBalance: taxBalance > 0 ? taxBalance : 0,
      refundDue: taxBalance < 0 ? Math.abs(taxBalance) : 0,
      calculationDate: new Date(),
      breakdown: {
        revenue,
        expenses,
        allowableDeductions,
        capitalAllowances,
        smeRate: adjustedIncome <= 600000 ? 17 : null,
        standardRate: adjustedIncome > 600000 ? 24 : null
      }
    };
  }

  /**
   * Get Form C statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getFormCStatistics(filters, userRole, userId) {
    const formCRepo = new FormCRepository();

    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.createdBy = userId;
    }

    // Apply filters
    if (filters.taxYear) baseQuery.taxYear = filters.taxYear;
    if (filters.status) baseQuery.status = filters.status;

    // Date range filter
    if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
      baseQuery.createdAt = {};
      if (filters.dateRange.start) {
        baseQuery.createdAt.$gte = new Date(filters.dateRange.start);
      }
      if (filters.dateRange.end) {
        baseQuery.createdAt.$lte = new Date(filters.dateRange.end);
      }
    }

    const statistics = await formCRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get Form C by client and tax year
   * @param {string} clientId - Client ID
   * @param {number} taxYear - Tax year
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Form C
   */
  static async getFormCByClientAndYear(clientId, taxYear, userRole, userId) {
    // Verify client exists and user has access
    const clientRepo = new ClientRepository();
    const client = await clientRepo.findById(clientId);
    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Check access permissions for client
    if (userRole === 'tax_preparer' && client.assignedTo.toString() !== userId) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findByClientAndYear(clientId, taxYear, {
      populate: [
        { path: 'clientId', select: 'companyName contactPerson email phone' },
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    return formC;
  }

  /**
   * Get pending Form C submissions
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {Object} pagination - Pagination options
   * @returns {Promise<Object>} Pending Form C submissions
   */
  static async getPendingFormCSubmissions(userRole, userId, pagination = {}) {
    const { page = 1, limit = 10 } = pagination;

    // Only admin can view pending submissions
    if (userRole !== 'admin') {
      throw new Error('FORM_C_NOT_FOUND');
    }

    const formCRepo = new FormCRepository();
    const result = await formCRepo.paginate(
      { status: 'submitted' },
      {
        page,
        limit,
        sort: { submissionDate: 1 }, // Oldest first
        populate: [
          { path: 'clientId', select: 'companyName contactPerson email' },
          { path: 'createdBy', select: 'firstName lastName email' }
        ]
      }
    );

    return {
      pendingSubmissions: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get Form C summary for dashboard
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @param {number} taxYear - Tax year (optional)
   * @returns {Promise<Object>} Form C summary
   */
  static async getFormCSummary(userRole, userId, taxYear = null) {
    const formCRepo = new FormCRepository();

    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.createdBy = userId;
    }
    if (taxYear) {
      baseQuery.taxYear = taxYear;
    }

    const summary = await formCRepo.getSummary(baseQuery);
    return summary;
  }
}

module.exports = FormCService;