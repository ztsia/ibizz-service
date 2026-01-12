const {
  TaxFilingRepository,
  ClientRepository,
  TaxCalculationRepository,
  TaxFilingWorkflowRepository,
  TaxFilingConversationRepository,
  TaxFilingDocumentRepository,
  TaxFilingAdjustmentsRepository,
  TaxFilingDividendsRepository,
  TaxFillingFinancialItemRepository,
  InterestIncomeRepository,
  RentalIncomeRepository,
  CapitalAllowanceRepository,
  TaxFilingTaxResultsRepository,
  TaxFilingManualEntryRepository,
  TaxFilingReviewStatusesRepository,
  InterestRestrictionRepository,
} = require('../repositories');
const IncomeStatement = require('../models/IncomeStatement');
const BalanceSheet = require('../models/BalanceSheet');
const ManufacturingAccount = require('../models/ManufacturingAccount');
const { calculateAllDueDates } = require('../utils/dueDateCalculator');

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
    // Normalize field names: support both 'year' and 'taxYear' from frontend
    const normalizedTaxYear = taxFilingData.taxYear || taxFilingData.year;
    const { clientId, filingType } = taxFilingData;

    // Validate required fields
    if (!clientId) {
      throw new Error('CLIENT_ID_REQUIRED');
    }
    if (!normalizedTaxYear) {
      throw new Error('TAX_YEAR_REQUIRED');
    }
    if (!filingType) {
      throw new Error('FILING_TYPE_REQUIRED');
    }

    // Verify client exists
    const clientRepo = new ClientRepository();
    const client = await clientRepo.findById(clientId);
    if (!client) {
      throw new Error('CLIENT_NOT_FOUND');
    }

    // Check if tax filing already exists for this client and tax year
    // This validation prevents database constraint errors and provides user-friendly error messages
    const taxFilingRepo = new TaxFilingRepository();
    const existingFiling = await taxFilingRepo.findByClientAndYear(clientId, normalizedTaxYear);
    if (existingFiling) {
      throw new Error('TAX_FILING_ALREADY_EXISTS');
    }

    // Prepare data for creation - remove _id, id, and year fields to let MongoDB auto-generate _id
    // Frontend may send custom IDs (e.g., "tf_1765052383170_1jn24lxxy") which are not valid ObjectIds
    // Also remove 'year' field to prevent conflicts with old index on 'year' field
    // eslint-disable-next-line no-unused-vars
    const { _id, id, year, ...cleanTaxFilingData } = taxFilingData;

    // Create tax filing - ensure taxYear is always set (not year)
    const taxFiling = await taxFilingRepo.create({
      ...cleanTaxFilingData,
      taxYear: normalizedTaxYear, // Always use taxYear, not year
      userId,
      filingStatus: 'draft',
      submissionStatus: 'pending',
      progressPercentage: 0,
      stepCompletionStatus: {}
    });

    // If accounting period data is provided, save it to workflow collection
    if (taxFilingData.selectedAccountingPeriod) {
      try {
        const workflowRepo = new TaxFilingWorkflowRepository();
        await workflowRepo.upsertWorkflow(taxFiling._id || taxFiling.id, {
          selectedAccountingPeriod: taxFilingData.selectedAccountingPeriod,
        });
      } catch (error) {
        // eslint-disable-next-line no-console
        console.warn('Failed to save accounting period to workflow:', error);
        // Don't fail the creation if workflow save fails
      }
    }

    // Auto-calculate due dates after creation
    try {
      let financialPeriod = null;

      // Get financial period from selectedAccountingPeriod (if provided during creation)
      if (taxFilingData.selectedAccountingPeriod?.accountingPeriod) {
        const { startDate, endDate } = taxFilingData.selectedAccountingPeriod.accountingPeriod;
        if (startDate && endDate) {
          financialPeriod = `${startDate} - ${endDate}`;
        }
      }

      // Fallback: Try to get from client record
      if (!financialPeriod && client.financialPeriod) {
        financialPeriod = client.financialPeriod;
      }

      // Calculate due dates if we have financial period
      if (financialPeriod) {
        const calculatedDueDates = calculateAllDueDates(financialPeriod, normalizedTaxYear);

        if (calculatedDueDates) {
          const dueDates = {
            formC: calculatedDueDates.formC,
            cp204Original: calculatedDueDates.cp204Original,
            cp204Revision6: calculatedDueDates.cp204Revision6,
            cp204Revision9: calculatedDueDates.cp204Revision9,
            cp204Revision11: calculatedDueDates.cp204Revision11
          };

          // Update the tax filing with due dates and basis period
          await taxFilingRepo.updateDueDates(taxFiling._id || taxFiling.id, dueDates, calculatedDueDates.basisPeriod);
        }
      }
    } catch (dueDateError) {
      // Log but don't fail creation if due date calculation fails
      // eslint-disable-next-line no-console
      console.warn('Failed to calculate due dates on creation:', dueDateError.message);
    }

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
      const companyName = clientId.companyName || clientId.displayName || clientId.company || clientId.name || '';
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
        year: doc.taxYear || doc.year,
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
    if (userRole === 'tax_preparer' && (!taxFiling.userId || taxFiling.userId.toString() !== userId)) {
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

    // Load all related data from separate collections in parallel
    const DocumentExtraction = require('../models/DocumentExtraction');
    const NotesToAccount = require('../models/NotesToAccount');
    const NotesToAccountDetail = require('../models/NotesToAccountDetail');
    const [
      workflow,
      conversation,
      documents,
      financialItems,
      reviewStatuses,
      dividends,
      interestIncome,
      rentalIncome,
      capitalAllowance,
      adjustments,
      manualEntry,
      taxResults,
      incomeStatements,
      balanceSheets,
      manufacturingAccounts,
      notesToAccountParents,
      notesToAccountDetails,
      interestRestriction,
    ] = await Promise.all([
      new TaxFilingWorkflowRepository().getWorkflowByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingConversationRepository().getConversationByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingDocumentRepository().getDocumentCollectionByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFillingFinancialItemRepository().getFinancialItemsByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingReviewStatusesRepository().findByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingDividendsRepository().getDividendsByTaxFilingId(taxFilingId).catch(() => null),
      new InterestIncomeRepository().getInterestIncomeByTaxFilingId(taxFilingId).catch(() => null),
      new RentalIncomeRepository().getRentalIncomeByTaxFilingId(taxFilingId).catch(() => null),
      new CapitalAllowanceRepository().getCapitalAllowanceByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingAdjustmentsRepository().getAdjustmentsByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingManualEntryRepository().findByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingTaxResultsRepository().findByTaxFilingId(taxFilingId).catch(() => null),
      IncomeStatement.getLatestByTaxFiling(taxFilingId).catch(() => null),
      BalanceSheet.getLatestByTaxFiling(taxFilingId).catch(() => null),
      ManufacturingAccount.getLatestByTaxFiling(taxFilingId).catch(() => null),
      NotesToAccount.find({ taxFilingId }).sort({ sequence: 1, createdAt: 1 }).lean().catch(() => []),
      NotesToAccountDetail.find({ taxFilingId }).sort({ sequence: 1, createdAt: 1 }).lean().catch(() => []),
      new InterestRestrictionRepository().getInterestRestrictionByTaxFilingId(taxFilingId).catch(() => null),
    ]);

    // Combine NotesToAccount parents with their details to create flat array of notes
    // Create a map of parentId -> parent for quick lookup
    const parentsMap = new Map();
    (notesToAccountParents || []).forEach((parent) => {
      parentsMap.set(parent._id.toString(), parent);
    });

    // Recalculate summaries for all parents to ensure they're up to date
    const mongoose = require('mongoose');
    const updateParentSummary = async (taxFilingId, linkedItemId) => {
      const parent = await NotesToAccount.findOne({
        taxFilingId: new mongoose.Types.ObjectId(taxFilingId),
        'linkedItem.id': linkedItemId,
      }).lean();
      
      if (!parent) return;
      
      const details = await NotesToAccountDetail.find({
        parentId: parent._id,
      }).lean();

      const summary = {
        totalS390: 0,
        totalS60F: 0,
        totalAmount: 0,
        notesCount: details.length,
      };

      details.forEach((detail) => {
        const amount = Number(detail.amount) || 0;
        const absorb = Number(detail.absorb) || 0;
        
        summary.totalAmount += amount;
        
        if (detail.s390) {
          summary.totalS390 += amount * (absorb / 100);
        }
        
        if (detail.s60f) {
          summary.totalS60F += amount * (absorb / 100);
        }
      });

      await NotesToAccount.findByIdAndUpdate(
        parent._id,
        {
          $set: {
            totalS390: summary.totalS390,
            totalS60F: summary.totalS60F,
            totalAmount: summary.totalAmount,
            notesCount: summary.notesCount,
            updatedAt: new Date(),
          },
        },
        { new: true }
      );
    };

    // Recalculate all parent summaries
    for (const parent of (notesToAccountParents || [])) {
      if (parent.linkedItem?.id) {
        await updateParentSummary(taxFilingId, parent.linkedItem.id);
      }
    }

    // Fetch updated parents after recalculation
    const updatedParents = await NotesToAccount.find({ taxFilingId })
      .sort({ sequence: 1, createdAt: 1 })
      .lean()
      .catch(() => []);

    // Combine details with their parent's linkedItem info, sequence, and parentId
    const notesToAccount = updatedParents;


    // Process messages to ensure proper structure and restore workflow messages
    // All messages (chat + workflow) are stored in messages array - no conversationHistory
    let processedMessages = [];
    if (conversation?.messages && Array.isArray(conversation.messages)) {
      processedMessages = conversation.messages.map((msg) => {
        // Ensure timestamp is a Date object
        const processedMsg = {
          ...msg,
          timestamp: msg.timestamp ? new Date(msg.timestamp) : new Date(),
        };

        // For workflow messages, ensure all workflow data is preserved
        if (msg.type === 'workflow' || msg.component || msg.workflowStep) {
          processedMsg.type = msg.type || 'workflow';
          processedMsg.isWorkflowStep = msg.isWorkflowStep !== undefined ? msg.isWorkflowStep : true;
          // Preserve all workflow-specific fields
          if (msg.workflowStep) processedMsg.workflowStep = msg.workflowStep;
          if (msg.component) processedMsg.component = msg.component;
          if (msg.data) processedMsg.data = msg.data;
        }

        return processedMsg;
      });
    }

    // Combine all data into financials object for frontend compatibility
    taxFiling.financials = {
      // Workflow data
      workflowStep: workflow?.workflowStep,
      currentWorkflowStep: workflow?.currentWorkflowStep,
      workflowActive: workflow?.workflowActive,
      workflowSteps: workflow?.workflowSteps || [],
      sidebarCollapsed: workflow?.sidebarCollapsed || false,
      worksheetsSidebarVisible: workflow?.worksheetsSidebarVisible !== undefined ? workflow.worksheetsSidebarVisible : true,
      selectedClient: workflow?.selectedClient,
      selectedAccountingPeriod: workflow?.selectedAccountingPeriod,
      selectedDataEntryMethod: workflow?.selectedDataEntryMethod,
      extractedData: workflow?.extractedData,

      // Conversation data - messages include workflow messages with full state
      messages: processedMessages,

      // Document data
      uploadedFiles: documents?.uploadedFiles || [],


      // Review statuses - convert array back to Map format for frontend
      reviewStatuses: reviewStatuses?.statuses && reviewStatuses.statuses.length > 0
        ? new Map(reviewStatuses.statuses.map(s => [s.key, s.status || s]))
        : (reviewStatuses?.statusesMap ? new Map(Object.entries(reviewStatuses.statusesMap)) : new Map()),

      // Income data
      dividendIncomeItems: dividends?.items || [],
      interestIncomeItems: interestIncome?.items || [],
      rentalIncomeItems: rentalIncome?.items || [],

      // Interest restriction
      interestRestrictionEntries: interestRestriction?.entries || [],
      interestRestriction: interestRestriction ? {
        entries: interestRestriction.entries || [],
        computeMonthlyInterestRestriction: interestRestriction.computeMonthlyInterestRestriction || false,
        interestLossSetOff: interestRestriction.interestLossSetOff || false,
        selectedActivityType: interestRestriction.selectedActivityType || '',
        totals: interestRestriction.totals || {
          totalGrossExpenses: 0,
          totalInvestments: 0,
          interestDisallowed: 0,
          totalInterestAllowable: 0,
        },
      } : null,

      // Capital allowance - convert assets to items format
      capitalAllowanceItems: capitalAllowance?.assets ? capitalAllowance.assets.map(asset => ({
        id: asset.id,
        assetDescription: asset.description,
        assetCategory: asset.assetType,
        purchaseDate: asset.dateAcquired,
        purchaseCost: asset.cost,
        allowanceRate: asset.allowanceRate,
        allowanceAmount: asset.allowanceAmount,
        remainingValue: asset.writtenDownValue,
        year: asset.yearAcquired,
        remarks: asset.remarks,
      })) : [],

      // Adjustments
      adjustmentNotes: adjustments?.adjustmentNotes,
      adjustmentsClaimsData: adjustments?.adjustmentsClaimsData,
      groupReliefItems: adjustments?.groupReliefItems || [],

      // Manual entry
      manualEntryData: manualEntry?.manualEntryData,

      // Tax results
      taxResults: taxResults?.taxResults,

      // Extraction records - include full documents for visualization
      extractionRecords: {
        incomeStatement: incomeStatements,
        balanceSheet: balanceSheets,
        manufacturingAccount: manufacturingAccounts,
      },

      notesToAccount: notesToAccount,

      // Income selections - return directly from TaxFiling model
      incomeSelections: Array.isArray(taxFiling.incomeSelections) ? taxFiling.incomeSelections : [],

      // Also include full workflowData for backward compatibility
      workflowData: taxFiling.workflowData || {},
      
      // Tax Analysis Job State
      taxAnalysisJob: workflow?.taxAnalysisJob || {
        jobId: null,
        status: 'idle',
        progress: 0,
        results: null,
        startedAt: null,
      },
      
      // AI Analysis Status (load from top-level TaxFiling model)
      aiAnalysisStatus: taxFiling.aiAnalysisStatus || {
        isAnalyzing: false,
        analysisJobId: null,
        analysisStartedAt: null,
        analysisEndsAt: null,
      },
    };

    // Ensure incomeSelections is directly accessible on taxFiling object
    taxFiling.incomeSelections = Array.isArray(taxFiling.incomeSelections) ? taxFiling.incomeSelections : [];

    // Ensure aiAnalysisStatus is directly accessible on taxFiling object (for backward compatibility)
    if (!taxFiling.aiAnalysisStatus) {
      taxFiling.aiAnalysisStatus = {
        isAnalyzing: false,
        analysisJobId: null,
        analysisStartedAt: null,
        analysisEndsAt: null,
      };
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
  /**
   * Update tax filing with financial items from extraction result
   * Simplified method for extraction job service to update financial items directly
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} financialItems - Financial items data (pLItems, bSItems)
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Updated financial items
   */
  static async updateTaxFilingFromExtraction(taxFilingId, financialItems) {
    const taxFilingRepo = new TaxFilingRepository();
    const taxFiling = await taxFilingRepo.findById(taxFilingId);

    if (!taxFiling) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }


    // Check if already submitted
    if (taxFiling.isSubmitted) {
      throw new Error('TAX_FILING_ALREADY_SUBMITTED');
    }

    const result = true

    return result;
  }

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
    if (userRole === 'tax_preparer' && (!taxFiling.userId || taxFiling.userId.toString() !== userId)) {
      throw new Error('TAX_FILING_NOT_FOUND');
    }

    // Prevent updating clientId and year (taxYear) - these are immutable
    const existingClientId = taxFiling.clientId?._id?.toString();
    const existingYear = taxFiling.year || taxFiling.taxYear;
    
    // Check if updateData contains clientId or year
    if (updateData.clientId !== undefined) {
      const updateClientId = typeof updateData.clientId === 'string' 
        ? updateData.clientId 
        : (updateData.clientId?.toString() || updateData.clientId?._id?.toString());
      
      if (updateClientId && updateClientId !== existingClientId) {
        throw new Error('CLIENT_ID_CANNOT_BE_UPDATED');
      }
    }

    // Check nested clientId in data object
    if (updateData.data?.clientId !== undefined || updateData.data?.selectedClient?.id !== undefined) {
      const nestedClientId = updateData.data.clientId?.toString() || updateData.data.selectedClient?.id?.toString();
      if (nestedClientId && nestedClientId !== existingClientId) {
        throw new Error('CLIENT_ID_CANNOT_BE_UPDATED');
      }
    }

    // Check if updateData contains year or taxYear
    if (updateData.year !== undefined || updateData.taxYear !== undefined) {
      const updateYear = updateData.year || updateData.taxYear;
      if (updateYear !== undefined && updateYear !== existingYear) {
        throw new Error('TAX_YEAR_CANNOT_BE_UPDATED');
      }
    }

    // Check nested year in data object
    if (updateData.data?.year !== undefined || updateData.data?.taxYear !== undefined) {
      const nestedYear = updateData.data.year || updateData.data.taxYear;
      if (nestedYear !== undefined && nestedYear !== existingYear) {
        throw new Error('TAX_YEAR_CANNOT_BE_UPDATED');
      }
    }

    // Verify that financials.selectedClient matches existing clientId if provided
    if (updateData.data?.financials?.selectedClient?.id !== undefined) {
      const financialsClientId = updateData.data.financials.selectedClient.id?.toString();
      if (financialsClientId && financialsClientId !== existingClientId) {
        throw new Error('CLIENT_ID_MISMATCH');
      }
    }

    // Handle financials field - split data into multiple collections
    const updateQuery = { ...updateData };
    const financials = updateData.data?.financials || {};

    // Handle incomeSelections directly (store directly on TaxFiling model, not in workflowData)
    const incomeSelections = updateData.data?.incomeSelections;

    // Handle aiAnalysisStatus directly (store directly on TaxFiling model)
    const aiAnalysisStatus = updateData.data?.aiAnalysisStatus || updateData.aiAnalysisStatus;

    // Remove immutable fields (clientId, year, taxYear) from update query
    delete updateQuery.clientId;
    delete updateQuery.year;
    delete updateQuery.taxYear;
    if (updateQuery.data) {
      delete updateQuery.data.clientId;
      delete updateQuery.data.year;
      delete updateQuery.data.taxYear;
    }

    // Remove financials, incomeSelections, and aiAnalysisStatus from main update query (will be handled separately)
    delete updateQuery.financials;
    delete updateQuery.incomeSelections;
    delete updateQuery.aiAnalysisStatus;
    if (updateQuery.data) {
      delete updateQuery.data.financials;
      delete updateQuery.data.aiAnalysisStatus;
    }

    // Handle formData updates (deep merge with existing formData)
    const incomingFormData = updateData.data?.formData || updateData.formData;
    if (incomingFormData) {
      const existingFormData = taxFiling.formData || {};
      updateQuery.formData = {
        ...existingFormData,
        ...incomingFormData,
      };
      // Remove formData from nested data to avoid incorrect structure
      if (updateQuery.data?.formData) {
        delete updateQuery.data.formData;
      }
    }

    // Add incomeSelections directly to update query (not nested in workflowData)
    if (incomeSelections !== undefined) {
      updateQuery.incomeSelections = incomeSelections;
    }

    // Add aiAnalysisStatus directly to update query (not nested in workflowData)
    if (aiAnalysisStatus !== undefined) {
      updateQuery.aiAnalysisStatus = aiAnalysisStatus;
    }

    // Clean up: if updateQuery.data is now empty, remove it to avoid setting an empty 'data' field
    if (updateQuery.data && Object.keys(updateQuery.data).length === 0) {
      delete updateQuery.data;
    }

    // Clean up: remove expectedVersion from updateQuery (it's for conflict detection, not storage)
    delete updateQuery.expectedVersion;

    // Update main tax filing document (incomeSelections is saved directly on the model)
    const updatedTaxFiling = await taxFilingRepo.update(taxFilingId, updateQuery);

    // Save data to separate collections in parallel
    const collectionUpdates = [];

    // 1. Workflow data
    if (financials.workflowStep !== undefined || financials.workflowActive !== undefined ||
      financials.currentWorkflowStep !== undefined || financials.workflowSteps !== undefined ||
      financials.selectedClient !== undefined || financials.selectedAccountingPeriod !== undefined ||
      financials.selectedDataEntryMethod !== undefined || financials.sidebarCollapsed !== undefined ||
      financials.worksheetsSidebarVisible !== undefined || financials.extractedData !== undefined) {
      const workflowRepo = new TaxFilingWorkflowRepository();
      collectionUpdates.push(
        workflowRepo.upsertWorkflow(taxFilingId, {
          workflowStep: financials.workflowStep,
          workflowActive: financials.workflowActive,
          currentWorkflowStep: financials.currentWorkflowStep,
          workflowSteps: financials.workflowSteps,
          selectedClient: financials.selectedClient,
          selectedAccountingPeriod: financials.selectedAccountingPeriod,
          selectedDataEntryMethod: financials.selectedDataEntryMethod,
          sidebarCollapsed: financials.sidebarCollapsed,
          worksheetsSidebarVisible: financials.worksheetsSidebarVisible,
          extractedData: financials.extractedData,
        })
      );
    }

    // 2. Conversation data (messages) - store all message types including workflow
    // All messages (chat + workflow) go to messages array - no conversationHistory
    // Always save messages if provided (even if empty array) to ensure new messages are persisted
    if (financials.messages !== undefined && financials.messages !== null) {
      const conversationRepo = new TaxFilingConversationRepository();

      // Process messages to ensure proper structure before saving
      const processedMessages = (Array.isArray(financials.messages) ? financials.messages : []).map((msg) => {
        const processedMsg = {
          ...msg,
          // Ensure timestamp is properly formatted (convert to Date object for MongoDB)
          timestamp: msg.timestamp
            ? (msg.timestamp instanceof Date
              ? msg.timestamp
              : (typeof msg.timestamp === 'string'
                ? new Date(msg.timestamp)
                : new Date(msg.timestamp)))
            : new Date(),
        };

        // For workflow messages, ensure type is set correctly and all fields preserved
        if (msg.component || msg.workflowStep) {
          processedMsg.type = msg.type || 'workflow';
          processedMsg.isWorkflowStep = msg.isWorkflowStep !== undefined ? msg.isWorkflowStep : true;
          // Preserve all workflow-specific fields
          if (msg.workflowStep) processedMsg.workflowStep = msg.workflowStep;
          if (msg.component) processedMsg.component = msg.component;
          if (msg.data) processedMsg.data = msg.data;
        }

        return processedMsg;
      });

      collectionUpdates.push(
        conversationRepo.upsertConversation(taxFilingId, {
          messages: processedMessages,
          // Don't save conversationHistory - everything is in messages
        })
      );
    }

    // 3. Document data (uploaded files)
    if (financials.uploadedFiles !== undefined) {
      const documentRepo = new TaxFilingDocumentRepository();
      collectionUpdates.push(
        documentRepo.upsertDocumentCollection(taxFilingId, {
          uploadedFiles: financials.uploadedFiles,
        })
      );
    }


    // 5. Review statuses
    if (financials.reviewStatuses !== undefined) {
      const reviewStatusesRepo = new TaxFilingReviewStatusesRepository();
      // Convert Map entries or array to proper format
      let statusesArray = [];
      if (Array.isArray(financials.reviewStatuses)) {
        // If it's already an array of [key, value] pairs
        statusesArray = financials.reviewStatuses.map(([key, value]) => ({
          key,
          status: typeof value === 'string' ? value : value.status || 'pending',
        }));
      } else if (financials.reviewStatuses instanceof Map) {
        // If it's a Map
        statusesArray = Array.from(financials.reviewStatuses.entries()).map(([key, value]) => ({
          key,
          status: typeof value === 'string' ? value : value.status || 'pending',
        }));
      } else if (typeof financials.reviewStatuses === 'object') {
        // If it's a plain object
        statusesArray = Object.entries(financials.reviewStatuses).map(([key, value]) => ({
          key,
          status: typeof value === 'string' ? value : value.status || 'pending',
        }));
      }
      collectionUpdates.push(
        reviewStatusesRepo.upsertByTaxFilingId(taxFilingId, {
          statuses: statusesArray,
        })
      );
    }

    // 6. Dividend income
    if (financials.dividendIncomeItems !== undefined) {
      const dividendsRepo = new TaxFilingDividendsRepository();
      collectionUpdates.push(
        dividendsRepo.upsertDividendsByTaxFilingId(taxFilingId, financials.dividendIncomeItems)
      );
    }

    // 7. Interest and rental income
    if (financials.interestIncomeItems !== undefined) {
      const interestIncomeRepo = new InterestIncomeRepository();
      collectionUpdates.push(
        interestIncomeRepo.upsertInterestIncomeByTaxFilingId(taxFilingId, {
          items: financials.interestIncomeItems,
        })
      );
    }
    if (financials.rentalIncomeItems !== undefined) {
      const rentalIncomeRepo = new RentalIncomeRepository();
      collectionUpdates.push(
        rentalIncomeRepo.upsertRentalIncomeByTaxFilingId(taxFilingId, {
          items: financials.rentalIncomeItems,
        })
      );
    }

    // 8. Capital allowance
    if (financials.capitalAllowanceItems !== undefined) {
      const capitalAllowanceRepo = new CapitalAllowanceRepository();
      // Convert items format to assets format for the repository
      // Accept both legacy field names (assetDescription, assetCategory, etc.) and new field names (description, assetType, etc.)
      const assets = financials.capitalAllowanceItems.map(item => ({
        id: item.id,
        description: item.assetDescription || item.description,
        assetType: item.assetCategory || item.assetType,
        yearAcquired: item.year || item.yearAcquired,
        dateAcquired: item.purchaseDate || item.dateAcquired,
        cost: item.purchaseCost || item.cost,
        allowanceRate: item.allowanceRate,
        allowanceAmount: item.allowanceAmount || item.currentYearAllowance,
        writtenDownValue: item.remainingValue || item.netBookValue,
        remarks: item.remarks,
        // Preserve additional fields from frontend if present
        ia: item.ia,
        aa: item.aa,
        notionalAllowanceApplied: item.notionalAllowanceApplied,
      }));
      collectionUpdates.push(
        capitalAllowanceRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
          assets,
        })
      );
    }

    // 9. Interest restriction
    if (financials.interestRestrictionEntries !== undefined || financials.interestRestriction !== undefined) {
      const interestRestrictionRepo = new InterestRestrictionRepository();

      // Get existing interest restriction to preserve metadata if only entries are being updated
      const existingInterestRestriction = await interestRestrictionRepo.getInterestRestrictionByTaxFilingId(taxFilingId).catch(() => null);

      // Use interestRestriction object if provided, otherwise construct from entries and preserve existing metadata
      const interestRestrictionData = financials.interestRestriction || {};
      const entries = financials.interestRestrictionEntries !== undefined
        ? financials.interestRestrictionEntries
        : (interestRestrictionData.entries || existingInterestRestriction?.entries || []);

      collectionUpdates.push(
        interestRestrictionRepo.upsertInterestRestrictionByTaxFilingId(taxFilingId, {
          entries: entries,
          computeMonthlyInterestRestriction: interestRestrictionData.computeMonthlyInterestRestriction !== undefined
            ? interestRestrictionData.computeMonthlyInterestRestriction
            : (existingInterestRestriction?.computeMonthlyInterestRestriction ?? false),
          interestLossSetOff: interestRestrictionData.interestLossSetOff !== undefined
            ? interestRestrictionData.interestLossSetOff
            : (existingInterestRestriction?.interestLossSetOff ?? false),
          selectedActivityType: interestRestrictionData.selectedActivityType !== undefined
            ? interestRestrictionData.selectedActivityType
            : (existingInterestRestriction?.selectedActivityType || ''),
          totals: interestRestrictionData.totals || existingInterestRestriction?.totals || {
            totalGrossExpenses: 0,
            totalInvestments: 0,
            interestDisallowed: 0,
            totalInterestAllowable: 0,
          },
        })
      );
    }



    // 11. Manual entry data
    if (financials.manualEntryData !== undefined) {
      const manualEntryRepo = new TaxFilingManualEntryRepository();
      collectionUpdates.push(
        manualEntryRepo.upsertByTaxFilingId(taxFilingId, {
          manualEntryData: financials.manualEntryData,
        })
      );
    }

    // 12. Tax results
    if (financials.taxResults !== undefined) {
      const taxResultsRepo = new TaxFilingTaxResultsRepository();
      collectionUpdates.push(
        taxResultsRepo.upsertByTaxFilingId(taxFilingId, {
          taxResults: financials.taxResults,
        })
      );
    }

    // Execute all collection updates in parallel
    if (collectionUpdates.length > 0) {
      try {
        await Promise.all(collectionUpdates);
      } catch (error) {
        // Re-throw to ensure caller knows about the failure
        throw new Error(`Failed to save some data to collections: ${error.message}`);
      }
    }

    return updatedTaxFiling;
  }

  /**
   * Delete tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} Success status
   */
  // eslint-disable-next-line no-unused-vars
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
    //if (userRole !== 'admin') {
    // if (!taxFiling.userId) {
    //throw new Error('TAX_FILING_NOT_FOUND');
    //}
    //const filingUserId = taxFiling.userId.toString ? taxFiling.userId.toString() : String(taxFiling.userId);
    //if (filingUserId !== userId) {
    //throw new Error('TAX_FILING_NOT_FOUND');
    //}
    // }

    await taxFilingRepo.delete(taxFilingId);
    return true;
  }

  /**
   * Calculate tax liability
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax calculation
   */
  // eslint-disable-next-line no-unused-vars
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
  // eslint-disable-next-line no-unused-vars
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
    const Client = require('../models/Client');

    // Build base query based on user role
    let baseQuery = {};
    if (userRole === 'tax_preparer') {
      baseQuery.userId = userId;
    }

    // Apply filters
    if (filters.taxYear) baseQuery.taxYear = parseInt(filters.taxYear);
    if (filters.filingType) baseQuery.filingType = filters.filingType;
    if (filters.clientId) baseQuery.clientId = filters.clientId;

    // Filter by financial period end
    if (filters.financialPeriodEnd) {
      let clients;

      if (filters.financialPeriodEnd === 'no_fye_set') {
        // Special case: Find clients without financial period
        clients = await Client.find({
          $or: [
            { financialPeriod: { $exists: false } },
            { financialPeriod: null },
            { financialPeriod: '' }
          ]
        }).select('_id').lean();
      } else {
        // Find all clients whose financial period ends with this date
        // Handle both " - " and " to " separators
        clients = await Client.find({
          $or: [
            { financialPeriod: { $regex: ' - ' + filters.financialPeriodEnd + '$' } },
            { financialPeriod: { $regex: ' to ' + filters.financialPeriodEnd + '$' } }
          ]
        }).select('_id').lean();
      }

      const clientIds = clients.map(c => c._id);

      if (clientIds.length > 0) {
        baseQuery.clientId = { $in: clientIds };
      } else {
        // No clients match, return empty stats
        return {
          summary: { totalFilings: 0, avgProgress: 0 },
          statusDistribution: [],
          filingTypeDistribution: [],
          statusByFormType: [],
        };
      }
    }

    const statistics = await taxFilingRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get available financial period end dates
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Object with periodEnds array and hasClientsWithoutFYE flag
   */
  static async getAvailableFinancialPeriodEnds(userRole, userId) {
    const Client = require('../models/Client');
    const TaxFiling = require('../models/TaxFiling');

    // Get all clients with financial periods
    const clientsWithFYE = await Client.find({
      financialPeriod: { $exists: true, $ne: null, $ne: '' }
    }).select('financialPeriod').lean();

    // Get all tax filings with basis period end dates
    const taxFilingsWithFYE = await TaxFiling.find({
      'basisPeriod.end': { $exists: true, $ne: null }
    }).select('basisPeriod.end').lean();

    // Check if there are clients without financial period
    const clientsWithoutFYE = await Client.countDocuments({
      $or: [
        { financialPeriod: { $exists: false } },
        { financialPeriod: null },
        { financialPeriod: '' }
      ]
    });

    // Extract end dates from financial period strings
    const endDates = new Set();

    clientsWithFYE.forEach(client => {
      if (client.financialPeriod) {
        // financialPeriod format can be: "2023-01-01 - 2023-12-31" OR "2023-01-01 to 2023-12-31"
        const separator = client.financialPeriod.includes(' to ') ? ' to ' : ' - ';
        const parts = client.financialPeriod.split(separator);
        if (parts.length === 2) {
          endDates.add(parts[1].trim()); // Get the end date
        }
      }
    });

    // Extract end dates from tax filing basis periods
    taxFilingsWithFYE.forEach(taxFiling => {
      if (taxFiling.basisPeriod?.end) {
        // Convert Date to YYYY-MM-DD format to match client format
        const endDate = new Date(taxFiling.basisPeriod.end);
        const formattedDate = endDate.toISOString().split('T')[0];
        endDates.add(formattedDate);
      }
    });

    // Convert to array and sort (most recent first)
    const periodEnds = Array.from(endDates).sort().reverse();

    return {
      periodEnds,
      hasClientsWithoutFYE: clientsWithoutFYE > 0
    };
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

  /**
   * Dynamically extract items from raw data object
   * Recursively traverses objects and extracts numeric key-value pairs as items
   */
  static extractItemsFromRawData(obj, excludeKeys = ['Total', 'total', 'TOTAL', 'Page', 'Year', 'RM'], path = '', items = []) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return items;

    for (const [key, value] of Object.entries(obj)) {
      // Skip excluded keys
      if (excludeKeys.some(exclude => key.includes(exclude))) continue;

      const currentPath = path ? `${path}.${key}` : key;

      if (typeof value === 'number') {
        // Found a numeric value - create an item
        items.push({
          description: key,
          amount: value,
          isReviewed: false,
          path: currentPath
        });
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        // Recursively process nested objects
        this.extractItemsFromRawData(value, excludeKeys, currentPath, items);
      }
    }

    return items;
  }

  /**
   * Aggregate financial items from new models (IncomeStatement, BalanceSheet, ManufacturingAccount)
   * and convert to FinancialItem format compatible with frontend
   * Supports both structured fields and dynamic extraction from rawData
   * @param {Object} models - Object containing model documents
   * @param {Object} models.incomeStatements - IncomeStatement document
   * @param {Object} models.balanceSheets - BalanceSheet document
   * @param {Object} models.manufacturingAccounts - ManufacturingAccount document
   * @param {Object} models.legacyFinancialItems - Legacy financial items from TaxFillingFinancialItem collection
   * @returns {Object} Object with pLItems and bSItems arrays
   */
  static aggregateFinancialItemsFromModels({ incomeStatements, balanceSheets, manufacturingAccounts, legacyFinancialItems }) {
    const pLItems = [];
    const bSItems = [];

    // Helper function to create FinancialItem from model item
    const createFinancialItem = (item, type, sheetSource, index) => {
      const itemId = item._id ? item._id.toString() : `${type}-${index}-${Date.now()}`;
      return {
        id: itemId,
        description: item.description || '',
        amount: item.amount || 0,
        sheet_source: sheetSource,
        type: type,
        editable: item.editable !== undefined ? item.editable : true,
        isReviewed: item.isReviewed !== undefined ? item.isReviewed : false,
      };
    };

    // Helper function to dynamically extract and categorize items from rawData
    const extractFromRawData = (rawData, sheetSource) => {
      if (!rawData || typeof rawData !== 'object') return { pl: [], bs: [] };

      const plItems = [];
      const bsItems = [];

      // Extract all numeric items from rawData
      const allItems = TaxFilingService.extractItemsFromRawData(rawData);

      // Categorize items based on common patterns in description or path
      allItems.forEach((item, index) => {
        const desc = item.description?.toLowerCase() || '';
        const path = item.path?.toLowerCase() || '';

        // Categorize as P&L items
        if (
          desc.includes('revenue') || desc.includes('sales') || desc.includes('income') ||
          desc.includes('expense') || desc.includes('cost') || desc.includes('profit') ||
          desc.includes('loss') || desc.includes('gross') || desc.includes('net') ||
          path.includes('revenue') || path.includes('income') || path.includes('expense') ||
          path.includes('profit') || path.includes('loss') || path.includes('cost')
        ) {
          // Determine specific type
          let type = 'operating-expense';
          if (desc.includes('revenue') || desc.includes('sales')) type = 'sales';
          else if (desc.includes('other income') || (desc.includes('income') && !desc.includes('expense'))) type = 'other-income';
          else if (desc.includes('cost of sales') || desc.includes('cost')) type = 'direct-cost';

          plItems.push({
            id: `pl-${index}-${Date.now()}`,
            description: item.description,
            amount: item.amount,
            sheet_source: sheetSource,
            type: type,
            editable: true,
            isReviewed: item.isReviewed || false,
          });
        }
        // Categorize as Balance Sheet items
        else if (
          desc.includes('asset') || desc.includes('liability') || desc.includes('capital') ||
          desc.includes('equity') || desc.includes('investment') || desc.includes('debtor') ||
          desc.includes('creditor') || desc.includes('bank') || desc.includes('cash') ||
          path.includes('asset') || path.includes('liability') || path.includes('capital')
        ) {
          // Determine specific type
          let type = 'current-asset';
          if (desc.includes('fixed asset') || desc.includes('non-current')) type = 'fixed-asset';
          else if (desc.includes('investment')) type = 'investment';
          else if (desc.includes('liability') || desc.includes('payable') || desc.includes('creditor')) {
            type = desc.includes('long-term') || desc.includes('non-current') ? 'long-term-liability' : 'current-liability';
          }
          else if (desc.includes('capital') || desc.includes('equity')) type = 'capital';

          bsItems.push({
            id: `bs-${index}-${Date.now()}`,
            description: item.description,
            amount: item.amount,
            sheet_source: sheetSource,
            type: type,
            editable: true,
            isReviewed: item.isReviewed || false,
          });
        }
      });

      return { pl: plItems, bs: bsItems };
    };

    // Process IncomeStatement (Profit & Loss)
    if (incomeStatements) {
      const sheetSource = incomeStatements.sourceFileName
        ? `Income Statement - ${incomeStatements.sourceFileName}`
        : 'Income Statement';

      // Try structured fields first (for backward compatibility)
      if (incomeStatements.profitAndLoss) {
        const pl = incomeStatements.profitAndLoss;

        // Revenue items (sales)
        if (pl.revenueItems && Array.isArray(pl.revenueItems) && pl.revenueItems.length > 0) {
          pl.revenueItems.forEach((item, index) => {
            pLItems.push(createFinancialItem(item, 'sales', sheetSource, index));
          });
        }

        // Cost of Sales items (COGS)
        if (pl.costOfSalesItems && Array.isArray(pl.costOfSalesItems) && pl.costOfSalesItems.length > 0) {
          pl.costOfSalesItems.forEach((item, index) => {
            pLItems.push(createFinancialItem(item, 'direct-cost', sheetSource, index));
          });
        } else if (pl.costOfSales && pl.costOfSales !== 0) {
          // Fallback: if stored as a single value, create an item
          pLItems.push({
            id: `direct-cost-${Date.now()}`,
            description: 'Cost of Sales',
            amount: pl.costOfSales,
            sheet_source: sheetSource,
            type: 'direct-cost',
            editable: true,
            isReviewed: false,
          });
        }

        // Other income items
        if (pl.otherIncomeItems && Array.isArray(pl.otherIncomeItems) && pl.otherIncomeItems.length > 0) {
          pl.otherIncomeItems.forEach((item, index) => {
            pLItems.push(createFinancialItem(item, 'other-income', sheetSource, index));
          });
        }

        // Operating expense items
        if (pl.operatingExpenseItems && Array.isArray(pl.operatingExpenseItems) && pl.operatingExpenseItems.length > 0) {
          pl.operatingExpenseItems.forEach((item, index) => {
            pLItems.push(createFinancialItem(item, 'operating-expense', sheetSource, index));
          });
        }
      }

      // If no structured items found, extract dynamically from rawData
      if (pLItems.length === 0 && incomeStatements.rawData) {
        const extracted = extractFromRawData(incomeStatements.rawData, sheetSource);
        pLItems.push(...extracted.pl);
      }
    }

    // Process BalanceSheet
    if (balanceSheets) {
      const sheetSource = balanceSheets.sourceFileName
        ? `Balance Sheet - ${balanceSheets.sourceFileName}`
        : 'Balance Sheet';

      // Try structured fields first (for backward compatibility)
      if (balanceSheets.balanceSheet) {
        const bs = balanceSheets.balanceSheet;

        // Fixed asset items
        if (bs.fixedAssetItems && Array.isArray(bs.fixedAssetItems) && bs.fixedAssetItems.length > 0) {
          bs.fixedAssetItems.forEach((item, index) => {
            bSItems.push(createFinancialItem(item, 'fixed-asset', sheetSource, index));
          });
        }

        // Current asset items
        if (bs.currentAssetItems && Array.isArray(bs.currentAssetItems) && bs.currentAssetItems.length > 0) {
          bs.currentAssetItems.forEach((item, index) => {
            bSItems.push(createFinancialItem(item, 'current-asset', sheetSource, index));
          });
        }

        // Investment items
        if (bs.investmentItems && Array.isArray(bs.investmentItems) && bs.investmentItems.length > 0) {
          bs.investmentItems.forEach((item, index) => {
            bSItems.push(createFinancialItem(item, 'investment', sheetSource, index));
          });
        }

        // Current liability items
        if (bs.currentLiabilityItems && Array.isArray(bs.currentLiabilityItems) && bs.currentLiabilityItems.length > 0) {
          bs.currentLiabilityItems.forEach((item, index) => {
            bSItems.push(createFinancialItem(item, 'current-liability', sheetSource, index));
          });
        }

        // Long-term liability items
        if (bs.longTermLiabilityItems && Array.isArray(bs.longTermLiabilityItems) && bs.longTermLiabilityItems.length > 0) {
          bs.longTermLiabilityItems.forEach((item, index) => {
            bSItems.push(createFinancialItem(item, 'long-term-liability', sheetSource, index));
          });
        }

        // Share capital
        if (bs.shareCapital && bs.shareCapital !== 0) {
          bSItems.push({
            id: `capital-${Date.now()}`,
            description: 'Share Capital',
            amount: bs.shareCapital,
            sheet_source: sheetSource,
            type: 'capital',
            editable: true,
            isReviewed: false,
          });
        }

        // Retained earnings
        if (bs.retainedEarnings && bs.retainedEarnings !== 0) {
          bSItems.push({
            id: `capital-retained-${Date.now()}`,
            description: 'Retained Earnings',
            amount: bs.retainedEarnings,
            sheet_source: sheetSource,
            type: 'capital',
            editable: true,
            isReviewed: false,
          });
        }
      }

      // If no structured items found, extract dynamically from rawData
      if (bSItems.length === 0 && balanceSheets.rawData) {
        const extracted = extractFromRawData(balanceSheets.rawData, sheetSource);
        bSItems.push(...extracted.bs);
      }
    }

    // Process ManufacturingAccount (if needed for P&L)
    if (manufacturingAccounts) {
      const sheetSource = manufacturingAccounts.sourceFileName
        ? `Manufacturing Account - ${manufacturingAccounts.sourceFileName}`
        : 'Manufacturing Account';

      // Try structured fields first (for backward compatibility)
      if (manufacturingAccounts.manufacturingAccount) {
        const ma = manufacturingAccounts.manufacturingAccount;

        // Raw materials items can be part of cost of sales
        if (ma.rawMaterials) {
          const raw = ma.rawMaterials;

          // Opening stock items
          if (raw.openingStockItems && Array.isArray(raw.openingStockItems) && raw.openingStockItems.length > 0) {
            raw.openingStockItems.forEach((item, index) => {
              pLItems.push(createFinancialItem(item, 'direct-cost', sheetSource, index));
            });
          }

          // Purchase items
          if (raw.purchaseItems && Array.isArray(raw.purchaseItems) && raw.purchaseItems.length > 0) {
            raw.purchaseItems.forEach((item, index) => {
              pLItems.push(createFinancialItem(item, 'direct-cost', sheetSource, index));
            });
          }

          // Closing stock items (negative for cost calculation)
          if (raw.closingStockItems && Array.isArray(raw.closingStockItems) && raw.closingStockItems.length > 0) {
            raw.closingStockItems.forEach((item, index) => {
              pLItems.push({
                ...createFinancialItem(item, 'direct-cost', sheetSource, index),
                amount: -(item.amount || 0), // Negative for closing stock
              });
            });
          }
        }

        // Direct labour items
        if (ma.directLabourItems && Array.isArray(ma.directLabourItems) && ma.directLabourItems.length > 0) {
          ma.directLabourItems.forEach((item, index) => {
            pLItems.push(createFinancialItem(item, 'direct-cost', sheetSource, index));
          });
        }

        // Factory overhead items
        if (ma.factoryOverheadItems && Array.isArray(ma.factoryOverheadItems) && ma.factoryOverheadItems.length > 0) {
          ma.factoryOverheadItems.forEach((item, index) => {
            pLItems.push(createFinancialItem(item, 'operating-expense', sheetSource, index));
          });
        }
      }

      // If no structured items found, extract dynamically from rawData
      if (pLItems.length === 0 && manufacturingAccounts.rawData) {
        const extracted = extractFromRawData(manufacturingAccounts.rawData, sheetSource);
        pLItems.push(...extracted.pl);
      }
    }

    // Fallback to legacy financial items if new models don't have data
    if (pLItems.length === 0 && legacyFinancialItems?.pLItems) {
      pLItems.push(...(legacyFinancialItems.pLItems || []));
    }
    if (bSItems.length === 0 && legacyFinancialItems?.bSItems) {
      bSItems.push(...(legacyFinancialItems.bSItems || []));
    }

    return { pLItems, bSItems };
  }

  /**
   * Aggregate notes to account from NotesToAccount collection
   * Converts array of notes to Map format grouped by itemIdOrKey
   * @param {Array} notesToAccount - Array of notes from NotesToAccount collection
   * @param {Object} legacyAdjustmentNotes - Legacy adjustment notes from TaxFilingAdjustments (for backward compatibility)
   * @returns {Object} Map of itemIdOrKey to array of notes
   */
  static aggregateNotesToAccount(notesToAccount, legacyAdjustmentNotes) {
    const aggregated = {};

    // Process notes from NotesToAccount collection
    if (Array.isArray(notesToAccount) && notesToAccount.length > 0) {
      notesToAccount.forEach((note) => {
        const itemIdOrKey = note.itemIdOrKey || 'standalone';
        if (!aggregated[itemIdOrKey]) {
          aggregated[itemIdOrKey] = [];
        }

        // Convert to AdjustmentNote format
        aggregated[itemIdOrKey].push({
          id: note._id ? note._id.toString() : note.id,
          date: note.date || null,
          payee: note.payee || '',
          s390: note.s390 || false,
          s60f: note.s60f || false,
          absorb: note.absorb || 0,
          amount: note.amount || 0,
          description: note.description || '',
          deductionItems: note.deductionItems || [],
          linkedItem: note.linkedItem || undefined,
          sequence: note.sequence || 0, // Preserve sequence
        });
      });
    }

    // Merge with legacy adjustment notes if they exist (for backward compatibility)
    if (legacyAdjustmentNotes && typeof legacyAdjustmentNotes === 'object') {
      // If legacy notes is a Map, convert to object
      let legacyNotesObj = legacyAdjustmentNotes;
      if (legacyAdjustmentNotes instanceof Map) {
        legacyNotesObj = {};
        legacyAdjustmentNotes.forEach((value, key) => {
          legacyNotesObj[key] = value;
        });
      }

      // Merge legacy notes (only if no notes exist for that key in new collection)
      Object.entries(legacyNotesObj).forEach(([key, notes]) => {
        if (!aggregated[key] || aggregated[key].length === 0) {
          aggregated[key] = Array.isArray(notes) ? notes : [];
        }
      });
    }

    return aggregated;
  }
}

module.exports = TaxFilingService;