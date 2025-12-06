const { TaxFilingRepository, ClientRepository, TaxCalculationRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Tax Filing Service
 * Handles business logic for tax filing operations
 */
class TaxFilingService {
  /**
   * Create a new tax filing
   * @param {Object} taxFilingData - Tax filing data
   * @param {string} userId - User ID creating the filing
   * @returns {Promise<Object>} Created tax filing
   */
  static async createTaxFiling(taxFilingData, userId) {
    const { clientId, taxYear, filingType } = taxFilingData;

    // Verify client exists
    const clientRepo = new ClientRepository();
    const client = await clientRepo.findById(clientId);
    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Check if tax filing already exists for this client and year
    const taxFilingRepo = new TaxFilingRepository();
    const existingFiling = await taxFilingRepo.findByClientAndYear(clientId, taxYear);
    if (existingFiling) {
      throw new Error('TAX_FILING_ALREADY_EXISTS');
    }

    // Create tax filing
    const taxFiling = await taxFilingRepo.create({
      ...taxFilingData,
      userId,
      filingStatus: 'draft',
      submissionStatus: 'pending',
      progressPercentage: 0,
      stepCompletionStatus: {}
    });

    return taxFiling;
  }

  /**
   * Get tax filings with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax filings and pagination info
   */
  static async getTaxFilings(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query based on user role
    let query = {};
    
    // Role-based filtering
    if (userRole === 'tax_preparer') {
      query.userId = userId;
    } else if (userRole === 'client') {
      // Clients can only see their own filings
      const clientRepo = new ClientRepository();
      const client = await clientRepo.findOne({ assignedPreparer: userId });
      if (client) {
        query.clientId = client._id;
      } else {
        // No access to any filings
        return { taxFilings: [], pagination: { page, limit, total: 0, pages: 0 } };
      }
    }

    // Apply additional filters
    if (filters.clientId) query.clientId = filters.clientId;
    if (filters.taxYear) query.taxYear = parseInt(filters.taxYear);
    if (filters.filingType) query.filingType = filters.filingType;
    if (filters.filingStatus) query.filingStatus = filters.filingStatus;
    if (filters.submissionStatus) query.submissionStatus = filters.submissionStatus;

    const taxFilingRepo = new TaxFilingRepository();
    const result = await taxFilingRepo.paginateWithClient(query, {
      page,
      limit,
      sort: { createdAt: -1 }
    });

    // Transform to list view format - use company as the primary name field
    const taxFilings = result.docs.map(doc => {
      const clientId = doc.clientId || {};
      const companyName = clientId.company || '';
      return {
        _id: doc._id,
        id: doc._id.toString(),
        clientId: {
          _id: clientId._id || clientId.id,
          name: companyName,
          displayName: companyName,
          company: companyName,
          id: clientId._id ? clientId._id.toString() : (clientId.id || '')
        },
        year: doc.year,
        filingType: doc.filingType || 'Form C',
        status: doc.status || doc.filingStatus || 'draft',
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt
      };
    });

    return {
      taxFilings,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get tax filing by ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax filing
   */
  static async getTaxFilingById(taxFilingId, userRole, userId) {
    const taxFilingRepo = new TaxFilingRepository();
    const taxFiling = await taxFilingRepo.findById(taxFilingId, {
      populate: [
        { path: 'clientId', select: 'company name email contactEmail companyRegistrationNumber' },
        { path: 'userId', select: 'firstName lastName email' },
        { path: 'taxFormId', select: 'formName formCode formVersion' },
        { path: 'workflowInstanceId', select: 'status progressPercentage currentStepId' }
      ]
    });

    if (!taxFiling) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && taxFiling.userId.toString() !== userId) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }
    if (userRole === 'client') {
      const clientRepo = new ClientRepository();
      const client = await clientRepo.findById(taxFiling.clientId._id);
      if (!client || client.assignedPreparer.toString() !== userId) {
        throw new Error('TAX_FILING_NOT_FOUND');
      }
    }

    // Transform clientId to use company as the primary name field
    if (taxFiling.clientId) {
      const companyName = taxFiling.clientId.company || taxFiling.clientId.name || '';
      taxFiling.clientId.name = companyName;
      if (!taxFiling.clientId.company) {
        taxFiling.clientId.company = companyName;
      }
    }

    return taxFiling;
  }

  /**
   * Update tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated tax filing
   */
  static async updateTaxFiling(taxFilingId, updateData, userRole, userId) {
    const taxFilingRepo = new TaxFilingRepository();
    const taxFiling = await taxFilingRepo.findById(taxFilingId);

    if (!taxFiling) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    // Check if already submitted
    if (taxFiling.isSubmitted) {
      throw new Error('TAX_FILING_ALREADY_SUBMITTED');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && taxFiling.userId.toString() !== userId) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    // Update tax filing
    const updatedTaxFiling = await taxFilingRepo.update(taxFilingId, updateData);
    return updatedTaxFiling;
  }

  /**
   * Delete tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} Success status
   */
  static async deleteTaxFiling(taxFilingId, userRole, userId) {
    const taxFilingRepo = new TaxFilingRepository();
    const taxFiling = await taxFilingRepo.findById(taxFilingId);

    if (!taxFiling) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    // Check if already submitted
    if (taxFiling.isSubmitted) {
      throw new Error('TAX_FILING_ALREADY_SUBMITTED');
    }

    // Check access permissions (only admin or owner can delete)
    if (userRole !== 'admin' && taxFiling.userId.toString() !== userId) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    await taxFilingRepo.delete(taxFilingId);
    return true;
  }

  /**
   * Calculate tax liability
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax calculation
   */
  static async calculateTaxLiability(taxFilingId, userId) {
    const taxFilingRepo = new TaxFilingRepository();
    const taxFiling = await taxFilingRepo.findById(taxFilingId);

    if (!taxFiling) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    // Calculate tax liability using the model method
    const taxLiability = taxFiling.calculateTaxLiability();

    // Save the calculation
    await taxFilingRepo.update(taxFilingId, {
      taxLiability,
      grossIncome: taxFiling.grossIncome,
      taxableIncome: taxFiling.taxableIncome,
      totalDeductions: taxFiling.totalDeductions
    });

    // Create tax calculation record
    const taxCalculationRepo = new TaxCalculationRepository();
    const calculation = await taxCalculationRepo.create({
      taxFilingId,
      clientId: taxFiling.clientId,
      calculationType: 'liability',
      inputData: {
        grossIncome: taxFiling.grossIncome,
        taxableIncome: taxFiling.taxableIncome,
        totalDeductions: taxFiling.totalDeductions
      },
      resultAmount: taxLiability,
      calculationDate: new Date(),
      isFinal: false
    });

    return {
      taxLiability,
      calculation,
      breakdown: {
        grossIncome: taxFiling.grossIncome,
        taxableIncome: taxFiling.taxableIncome,
        totalDeductions: taxFiling.totalDeductions,
        taxRate: taxFiling.filingType === 'corporate' ? 0.24 : 'progressive'
      }
    };
  }

  /**
   * Submit tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated tax filing
   */
  static async submitTaxFiling(taxFilingId, userId) {
    const taxFilingRepo = new TaxFilingRepository();
    const taxFiling = await taxFilingRepo.findById(taxFilingId);

    if (!taxFiling) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    if (taxFiling.isSubmitted) {
      throw new Error('TAX_FILING_ALREADY_SUBMITTED');
    }

    // Check if filing is complete (basic validation)
    if (!taxFiling.taxableIncome || taxFiling.progressPercentage < 100) {
      throw new Error('TAX_FILING_INCOMPLETE');
    }

    // Update filing status
    const updatedTaxFiling = await taxFilingRepo.update(taxFilingId, {
      filingStatus: 'submitted',
      submissionStatus: 'submitted',
      isSubmitted: true,
      submissionDate: new Date()
    });

    return updatedTaxFiling;
  }

  /**
   * Get tax filing statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getTaxFilingStatistics(filters, userRole, userId) {
    const taxFilingRepo = new TaxFilingRepository();
    
    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.taxYear) baseQuery.taxYear = parseInt(filters.taxYear);
    if (filters.filingType) baseQuery.filingType = filters.filingType;
    if (filters.clientId) baseQuery.clientId = filters.clientId;

    const statistics = await taxFilingRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get tax filings by client
   * @param {string} clientId - Client ID
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax filings and pagination info
   */
  static async getTaxFilingsByClient(clientId, pagination, userRole, userId) {
    // Verify client access
    const clientRepo = new ClientRepository();
    const client = await clientRepo.findById(clientId);
    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Check access permissions
    if (userRole === 'tax_preparer' && client.assignedPreparer.toString() !== userId) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    const taxFilingRepo = new TaxFilingRepository();
    const result = await taxFilingRepo.paginate(
      { clientId },
      {
        page: pagination.page,
        limit: pagination.limit,
        sort: { taxYear: -1, createdAt: -1 }
      }
    );

    return {
      taxFilings: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get tax filing progress
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Progress information
   */
  static async getTaxFilingProgress(taxFilingId, userRole, userId) {
    const taxFiling = await this.getTaxFilingById(taxFilingId, userRole, userId);
    
    return {
      progressPercentage: taxFiling.progressPercentage,
      currentStep: taxFiling.currentWorkflowStep,
      stepCompletionStatus: taxFiling.stepCompletionStatus,
      filingStatus: taxFiling.filingStatus,
      submissionStatus: taxFiling.submissionStatus,
      isSubmitted: taxFiling.isSubmitted,
      submissionDate: taxFiling.submissionDate
    };
  }
}

module.exports = TaxFilingService;