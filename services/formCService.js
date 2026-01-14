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
      taxFilingId,
      taxYear,
      companyName,
      registrationNumber,
      basicParticulars,
      sectionA,
      sectionB,
      g17Attachment,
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

    // Extract company name and registration from basicParticulars if available
    const finalCompanyName = companyName || basicParticulars?.companyName || client.name || '';
    const finalRegistrationNumber = registrationNumber || basicParticulars?.registrationNo || '';

    // Prepare assessment year from tax year
    const assessmentYear = new Date(taxYear || new Date().getFullYear(), 0, 1);

    // Create Form C with complete mapping structure
    const formC = await formCRepo.create({
      taxFilingId: taxFilingId || null,
      clientId,
      companyName: finalCompanyName,
      registrationNumber: finalRegistrationNumber,
      taxFileNumber: basicParticulars?.taxIdentificationNumber || '',
      companyType: client.companyType || 'sdn_bhd',
      registeredAddress: businessAddress?.fullAddress || client.address || '',
      
      // Complete mapping structure - 100% matching Excel
      basicParticulars: basicParticulars || {},
      sectionA: sectionA || {},
      sectionB: sectionB || {},
      g17Attachment: g17Attachment || {},
      
      // Legacy fields for backward compatibility
      assessmentYear,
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
    updateData.updatedBy = userId;

    // Update Form C (will automatically calculate totals via pre-save middleware)
    const updatedForm = await formCRepo.update(formId, updateData);
    return updatedForm;
  }

  /**
   * Save or update Form C mapping data from workflow
   * @param {string} taxFilingId - Tax Filing ID
   * @param {Object} mappingData - Complete Form C mapping data
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Saved/Updated Form C
   */
  static async saveFormCMappingData(taxFilingId, mappingData, userId) {
    const formCRepo = new FormCRepository();
    
    // Try to find existing Form C by taxFilingId
    let formC = await formCRepo.findOne({ taxFilingId });

    const {
      clientId,
      taxYear,
      basicParticulars,
      sectionA,
      sectionB,
      g17Attachment
    } = mappingData;

    if (formC) {
      // Update existing Form C - 100% matching Excel
      const updateData = {
        basicParticulars: basicParticulars || formC.basicParticulars || {},
        sectionA: sectionA || formC.sectionA || {},
        sectionB: sectionB || formC.sectionB || {},
        g17Attachment: g17Attachment || formC.g17Attachment || {},
        updatedBy: userId,
        updatedAt: new Date()
      };

      // Update company name and registration if provided in basicParticulars
      if (basicParticulars?.companyName) {
        updateData.companyName = basicParticulars.companyName;
      }
      if (basicParticulars?.registrationNo) {
        updateData.registrationNumber = basicParticulars.registrationNo;
      }
      if (basicParticulars?.taxIdentificationNumber) {
        updateData.taxFileNumber = basicParticulars.taxIdentificationNumber;
      }

      formC = await formCRepo.update(formC._id, updateData);
    } else {
      // Create new Form C with mapping data
      if (!clientId || !taxYear) {
        throw new Error('CLIENT_ID_AND_TAX_YEAR_REQUIRED');
      }

      formC = await this.createFormC({
        taxFilingId,
        clientId,
        taxYear,
        basicParticulars,
        sectionA,
        sectionB,
        g17Attachment
      }, userId);
    }

    return formC;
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

    // Validate Section A calculations - 100% matching Excel formulas
    if (formC.sectionA) {
      const a = formC.sectionA;
      
      // Check A1 total calculation
      if (a.a1) {
        const calculatedA1PartI = (a.a1.partI?.business1 || 0) + (a.a1.partI?.business2 || 0);
        if (a.a1.partI?.total && Math.abs(a.a1.partI.total - calculatedA1PartI) > 0.01) {
          warnings.push(`Section A1 PART I calculation mismatch: expected ${calculatedA1PartI}, got ${a.a1.partI.total}`);
        }
        
        const calculatedA1PartII = (a.a1.partII?.partnership1 || 0) + (a.a1.partII?.partnership2 || 0);
        if (a.a1.partII?.total && Math.abs(a.a1.partII.total - calculatedA1PartII) > 0.01) {
          warnings.push(`Section A1 PART II calculation mismatch: expected ${calculatedA1PartII}, got ${a.a1.partII.total}`);
        }
        
        const calculatedA1Total = (a.a1.partI?.total || 0) + (a.a1.partII?.total || 0);
        if (a.a1.total && Math.abs(a.a1.total - calculatedA1Total) > 0.01) {
          warnings.push(`Section A1 total calculation mismatch: expected ${calculatedA1Total}, got ${a.a1.total}`);
        }
      }
      
      // Check A6 total calculation
      if (a.a6) {
        const calculatedA6Total = (a.a6.i || 0) + (a.a6.ii || 0) + (a.a6.iii || 0) + (a.a6.iv || 0) +
                                   (a.a6.v || 0) + (a.a6.vi || 0) + (a.a6.vii || 0) + (a.a6.viii || 0);
        if (a.a6.total && Math.abs(a.a6.total - calculatedA6Total) > 0.01) {
          warnings.push(`Section A6 total calculation mismatch: expected ${calculatedA6Total}, got ${a.a6.total}`);
        }
      }
      
      // Check A3 calculation
      const calculatedA3 = (a.a1?.total || 0) + (a.a2 || 0);
      if (a.a3 && Math.abs(a.a3 - calculatedA3) > 0.01) {
        warnings.push(`Section A3 calculation mismatch: expected ${calculatedA3}, got ${a.a3}`);
      }

      // Check A5 calculation
      const calculatedA5 = (a.a3 || 0) - (a.a4 || 0);
      if (a.a5 && Math.abs(a.a5 - calculatedA5) > 0.01) {
        warnings.push(`Section A5 calculation mismatch: expected ${calculatedA5}, got ${a.a5}`);
      }

      // Check A8 calculation
      const calculatedA8 = (a.a6?.total || 0) + (a.a7 || 0);
      if (a.a8 && Math.abs(a.a8 - calculatedA8) > 0.01) {
        warnings.push(`Section A8 calculation mismatch: expected ${calculatedA8}, got ${a.a8}`);
      }

      // Check A9 calculation
      const calculatedA9 = (a.a5 || 0) + (a.a8 || 0);
      if (a.a9 && Math.abs(a.a9 - calculatedA9) > 0.01) {
        warnings.push(`Section A9 calculation mismatch: expected ${calculatedA9}, got ${a.a9}`);
      }

      // Check A14 calculation
      const a11Total = (a.a11?.i || 0) + (a.a11?.ii || 0) + (a.a11?.iii || 0) + (a.a11?.iv || 0);
      const calculatedA14 = (a.a9 || 0) - ((a.a10 || 0) + a11Total + (a.a12 || 0) + (a.a13 || 0));
      if (a.a14 && Math.abs(a.a14 - calculatedA14) > 0.01) {
        warnings.push(`Section A14 calculation mismatch: expected ${calculatedA14}, got ${a.a14}`);
      }

      // Check A16 calculation
      const calculatedA16 = (a.a14 || 0) - (a.a15 || 0);
      if (a.a16 && Math.abs(a.a16 - calculatedA16) > 0.01) {
        warnings.push(`Section A16 calculation mismatch: expected ${calculatedA16}, got ${a.a16}`);
      }
      
      // Check A18 calculation
      const calculatedA18 = (a.a16 || 0) + (a.a17 || 0);
      if (a.a18 && Math.abs(a.a18 - calculatedA18) > 0.01) {
        warnings.push(`Section A18 calculation mismatch: expected ${calculatedA18}, got ${a.a18}`);
      }
    }

    // Validate Section B calculations
    if (formC.sectionB) {
      const b = formC.sectionB;
      
      // Check B6 calculation
      const calculatedB6 = (b.b3 || 0) - (b.b4 || 0) - (b.b5 || 0);
      if (b.b6 && Math.abs(b.b6 - calculatedB6) > 0.01) {
        warnings.push(`Section B6 calculation mismatch: expected ${calculatedB6}, got ${b.b6}`);
      }

      // Check B1 calculation
      if (formC.sectionA) {
        const calculatedB1 = (formC.sectionA.a18 || 0) + (formC.sectionA.a19 || 0) + (formC.sectionA.a20 || 0);
        if (b.b1 && Math.abs(b.b1 - calculatedB1) > 0.01) {
          warnings.push(`Section B1 calculation mismatch: expected ${calculatedB1}, got ${b.b1}`);
        }
      }
      
      // Check B10 / B11 calculation
      const taxPayableCalc = (b.b6 || 0) - ((b.b7 || 0) + (b.b8 || 0) + (b.b9 || 0));
      if (taxPayableCalc >= 0) {
        if (b.b10 !== undefined && Math.abs(b.b10 - taxPayableCalc) > 0.01) {
          warnings.push(`Section B10 calculation mismatch: expected ${taxPayableCalc}, got ${b.b10}`);
        }
        if (b.b11 !== undefined && b.b11 !== 0) {
          warnings.push(`Section B11 should be 0 when tax is payable: got ${b.b11}`);
        }
      } else {
        if (b.b11 !== undefined && Math.abs(b.b11 - Math.abs(taxPayableCalc)) > 0.01) {
          warnings.push(`Section B11 calculation mismatch: expected ${Math.abs(taxPayableCalc)}, got ${b.b11}`);
        }
        if (b.b10 !== undefined && b.b10 !== 0) {
          warnings.push(`Section B10 should be 0 when tax is refundable: got ${b.b10}`);
        }
      }

      // Check B13 calculation
      const calculatedB13 = (b.b10 || 0) - (b.b12a || 0) - (b.b12b || 0);
      if (b.b13 !== undefined && Math.abs(b.b13 - calculatedB13) > 0.01) {
        warnings.push(`Section B13 calculation mismatch: expected ${calculatedB13}, got ${b.b13}`);
      }
    }

    // Basic accounting period validation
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

  /**
   * Validate Form C data (for validation endpoint)
   * @param {string} formId - Form ID
   * @param {Object} formData - Form data to validate
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Validation result
   */
  static async validateFormCData(formId, formData, userRole, userId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findById(formId);

    if (!formC) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && formC.createdBy.toString() !== userId) {
      throw new Error('FORM_C_NOT_FOUND');
    }

    // Validate the form data (merge existing with new data)
    const formCData = formC.toObject ? formC.toObject() : formC;
    const validationResult = this.validateFormC({ ...formCData, ...formData });

    return validationResult;
  }

  /**
   * Get Form C by tax filing ID
   * @param {string} taxFilingId - Tax Filing ID
   * @returns {Promise<Object>} Form C
   */
  static async getFormCByTaxFilingId(taxFilingId) {
    const formCRepo = new FormCRepository();
    const formC = await formCRepo.findOne({ taxFilingId }, {
      populate: [
        { path: 'clientId', select: 'name basicParticulars auditorParticulars' },
        { path: 'taxFilingId', select: 'taxYear filingStatus' }
      ]
    });

    return formC;
  }
}

module.exports = FormCService;