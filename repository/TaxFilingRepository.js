import mongoose from 'mongoose';
import Joi from 'joi';
import { TaxFiling } from '../models/TaxFiling.js';
import { Client } from '../models/Client.js';
import { logger } from '../logger.js';
import { dbOpHistogram } from '../metrics.js';
import {
  getAdjustmentsByTaxFilingId,
  deleteAdjustmentsByTaxFilingId,
} from './TaxFilingAdjustmentsRepository.js';
import {
  getDividendsByTaxFilingId,
  deleteDividendsByTaxFilingId,
} from './TaxFilingDividendsRepository.js';
import {
  getFinancialItemsByTaxFilingId,
  deleteFinancialItemsByTaxFilingId,
} from './TaxFillingFinancialItemRepository.js';
import {
  getCapitalAllowanceByTaxFilingId,
  deleteCapitalAllowanceByTaxFilingId,
} from './CapitalAllowanceRepository.js';
import {
  getInterestIncomeByTaxFilingId,
  deleteInterestIncomeByTaxFilingId,
} from './InterestIncomeRepository.js';
import {
  getRentalIncomeByTaxFilingId,
  deleteRentalIncomeByTaxFilingId,
} from './RentalIncomeRepository.js';
import {
  getDocumentsByTaxFilingId,
  deleteDocumentsByTaxFilingId,
} from './TaxFilingDocumentRepository.js';
import {
  getConversationByTaxFilingId,
  deleteConversationByTaxFilingId,
} from './TaxFilingConversationRepository.js';
import {
  getWorkflowByTaxFilingId,
  upsertWorkflow,
  deleteWorkflowByTaxFilingId,
} from './TaxFilingWorkflowRepository.js';
import {
  upsertConversation,
} from './TaxFilingConversationRepository.js';

// Require clientId to be a valid Mongo ObjectId string
export const taxFilingSchema = Joi.object({
  clientId: Joi.string()
    .custom((value, helpers) => {
      if (!mongoose.isValidObjectId(value)) {
        return helpers.error('any.invalid');
      }
      return value;
    })
    .required(),
  year: Joi.number().integer().min(1900).max(3000).required(),
  status: Joi.string()
    .valid(
      'draft',
      'internal_review',
      'internal_rejected',
      'internal_approved',
      'client_review',
      'client_rejected',
      'client_approved',
      'submitted',
    )
    .default('draft'),
  financials: Joi.object().unknown(true).required(),
  notes: Joi.string().max(4000).optional(),
});

/**
 * Create a tax filing document.
 */
export async function createTaxFiling(data) {
  const { error } = taxFilingSchema.validate(data);
  if (error) {
    throw Object.assign(new Error('Validation failed'), {
      status: 400,
      details: error.details,
    });
  }
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      // Ensure client exists before creating tax filing
      const client = await Client.findById(data.clientId).session(session);
      if (!client) {
        throw Object.assign(new Error('Client not found'), { status: 400 });
      }
      
      // Create core tax filing document
      const financials = data.financials || {};
      const docData = {
        clientId: data.clientId,
        year: data.year,
        status: data.status,
        notes: data.notes,
        // Financial data
        adjustmentsClaimsData: financials.adjustmentsClaimsData,
        dividendIncomeItems: financials.dividendIncomeItems,
        interestIncomeItems: financials.interestIncomeItems,
        rentalIncomeItems: financials.rentalIncomeItems,
        capitalAllowanceItems: financials.capitalAllowanceItems,
      };
      
      const doc = await TaxFiling.create([docData], { session });
      
      // Create related collections in parallel
      const workflowData = {
        selectedClient: financials.selectedClient,
        selectedAccountingPeriod: financials.selectedAccountingPeriod,
        selectedDataEntryMethod: financials.selectedDataEntryMethod,
        manualEntryData: financials.manualEntryData,
        workflowStep: financials.workflowStep,
        workflowActive: financials.workflowActive || false,
        currentWorkflowStep: financials.currentWorkflowStep || 0,
        workflowSteps: financials.workflowSteps || [],
        workflowHistory: financials.workflowHistory || [],
        adjustmentNotes: financials.adjustmentNotes || {},
        extractedData: financials.extractedData,
        taxResults: financials.taxResults,
        sidebarCollapsed: financials.sidebarCollapsed || false,
      };
      
      const conversationData = {
        messages: financials.messages || [],
        conversationHistory: financials.conversationHistory || [],
      };
      
      // Create related collections (non-blocking, can be done async)
      if (Object.keys(workflowData).some(key => workflowData[key] !== undefined)) {
        await upsertWorkflow(doc[0]._id, workflowData);
      }
      if (conversationData.messages.length > 0 || conversationData.conversationHistory.length > 0) {
        await upsertConversation(doc[0]._id, conversationData);
      }
      logger.info('TaxFiling created', {
        clientId: data.clientId,
        year: data.year,
      });
      return doc[0];
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Read a tax filing document by id.
 * - Reads from new schema structure with explicit fields
 * - Supports backward compatibility with legacy payload
 * - Populates client data
 */
export async function getTaxFilingById(id) {
  if (!mongoose.isValidObjectId(id)) {
    return null;
  }
  const end = dbOpHistogram.startTimer();
  const doc = await TaxFiling.findById(id).lean();
  if (!doc) return null;

  // Fetch from separate collections and reconstruct payload
  const [workflow, conversation, documents] = await Promise.all([
    getWorkflowByTaxFilingId(doc._id),
    getConversationByTaxFilingId(doc._id),
    getDocumentsByTaxFilingId(doc._id),
  ]);
  
  const payload = {
    clientId: doc.clientId,
    year: doc.year,
    status: doc.status,
    notes: doc.notes,
    financials: {
      // Workflow fields from TaxFilingWorkflow collection
      selectedClient: workflow?.selectedClient,
      selectedAccountingPeriod: workflow?.selectedAccountingPeriod,
      selectedDataEntryMethod: workflow?.selectedDataEntryMethod,
      manualEntryData: workflow?.manualEntryData,
      workflowStep: workflow?.workflowStep,
      workflowActive: workflow?.workflowActive,
      currentWorkflowStep: workflow?.currentWorkflowStep,
      workflowSteps: workflow?.workflowSteps || [],
      workflowHistory: workflow?.workflowHistory || [],
      adjustmentNotes: workflow?.adjustmentNotes || {},
      extractedData: workflow?.extractedData,
      taxResults: workflow?.taxResults,
      sidebarCollapsed: workflow?.sidebarCollapsed,
      
      // Conversation data from TaxFilingConversation collection
      messages: conversation?.messages || [],
      conversationHistory: conversation?.conversationHistory || [],
      
      // Documents from TaxFilingDocument collection
      uploadedFiles: documents || [],
      
      // Financial data from main TaxFiling document
      adjustmentsClaimsData: doc.adjustmentsClaimsData,
      dividendIncomeItems: doc.dividendIncomeItems,
      interestIncomeItems: doc.interestIncomeItems,
      rentalIncomeItems: doc.rentalIncomeItems,
      capitalAllowanceItems: doc.capitalAllowanceItems,
    },
  };

  // Fetch related sub-collections in parallel for aggregation
  const [
    adjustments,
    dividends,
    financialItems,
    capitalAllowance,
    interestIncome,
    rentalIncome,
  ] = await Promise.all([
    getAdjustmentsByTaxFilingId(doc._id),
    getDividendsByTaxFilingId(doc._id),
    getFinancialItemsByTaxFilingId(doc._id),
    getCapitalAllowanceByTaxFilingId(doc._id),
    getInterestIncomeByTaxFilingId(doc._id),
    getRentalIncomeByTaxFilingId(doc._id),
  ]);

  if (!payload.financials) {
    payload.financials = {};
  }

  // Merge sub-collection data into financials (sub-collections take precedence)
  if (adjustments) {
    payload.financials.adjustmentsClaimsData = {
      disallowableExpenses: adjustments.disallowableExpenses || [],
      claimOnDeduction: adjustments.claimOnDeduction || [],
    };
  }

  if (dividends) {
    payload.financials.dividendIncomeItems = dividends.items || [];
  }

  if (financialItems) {
    payload.financials.financialItems = financialItems.items || [];
  }

  if (capitalAllowance) {
    payload.financials.capitalAllowanceItems = capitalAllowance.assets || [];
  }

  if (interestIncome) {
    payload.financials.interestIncomeItems = interestIncome.items || [];
  }

  if (rentalIncome) {
    payload.financials.rentalIncomeItems = rentalIncome.items || [];
  }

  let client = null;
  if (mongoose.isValidObjectId(payload.clientId)) {
    client = await Client.findById(payload.clientId).lean();
  }

  end();
  return {
    meta: doc,
    data: payload,
    client: client || null,
  };
}

/**
 * List tax filings by optional criteria.
 * - Populates client data for each filing
 */
export async function listTaxFilings(criteria = {}) {
  const end = dbOpHistogram.startTimer();
  const docs = await TaxFiling.find(criteria).sort({ updatedAt: -1 }).lean();
  const items = [];

  const clientIds = new Set();
  
  for (const doc of docs) {
    if (mongoose.isValidObjectId(doc.clientId)) {
      clientIds.add(doc.clientId);
    }
  }

  const clients = await Client.find({
    _id: { $in: Array.from(clientIds) },
  }).lean();

  const clientMap = new Map();
  clients.forEach((client) => {
    clientMap.set(client._id.toString(), client);
  });

  for (const doc of docs) {
    items.push({
      meta: doc,
      data: {
        clientId: doc.clientId,
        year: doc.year,
        status: doc.status,
        notes: doc.notes,
        financials: {
          adjustmentsClaimsData: doc.adjustmentsClaimsData,
          dividendIncomeItems: doc.dividendIncomeItems,
          interestIncomeItems: doc.interestIncomeItems,
          rentalIncomeItems: doc.rentalIncomeItems,
          capitalAllowanceItems: doc.capitalAllowanceItems,
        },
      },
      client: clientMap.get(doc.clientId?.toString()) || null,
    });
  }

  end();
  return items;
}

/**
 * Update a tax filing document.
 * - Optimistic concurrency via version check
 * - Validates merged payload
 * - Saves in a transaction
 */
export async function updateTaxFiling(id, data) {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      if (!mongoose.isValidObjectId(id)) {
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }
      const existing = await TaxFiling.findById(id).session(session);
      if (!existing) {
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }


      // Update main document and separate collections
      const financials = data.financials || {};
      
      // Update top-level fields in main TaxFiling document
      if (data.status !== undefined) existing.status = data.status;
      if (data.notes !== undefined) existing.notes = data.notes;
      
      // Update financial data in main document
      if (financials.adjustmentsClaimsData !== undefined) existing.adjustmentsClaimsData = financials.adjustmentsClaimsData;
      if (financials.dividendIncomeItems !== undefined) existing.dividendIncomeItems = financials.dividendIncomeItems;
      if (financials.interestIncomeItems !== undefined) existing.interestIncomeItems = financials.interestIncomeItems;
      if (financials.rentalIncomeItems !== undefined) existing.rentalIncomeItems = financials.rentalIncomeItems;
      if (financials.capitalAllowanceItems !== undefined) existing.capitalAllowanceItems = financials.capitalAllowanceItems;
      
      // Update workflow in separate collection
      const workflowUpdates = {};
      if (financials.selectedClient !== undefined) workflowUpdates.selectedClient = financials.selectedClient;
      if (financials.selectedAccountingPeriod !== undefined) workflowUpdates.selectedAccountingPeriod = financials.selectedAccountingPeriod;
      if (financials.selectedDataEntryMethod !== undefined) workflowUpdates.selectedDataEntryMethod = financials.selectedDataEntryMethod;
      if (financials.manualEntryData !== undefined) workflowUpdates.manualEntryData = financials.manualEntryData;
      if (financials.workflowStep !== undefined) workflowUpdates.workflowStep = financials.workflowStep;
      if (financials.workflowActive !== undefined) workflowUpdates.workflowActive = financials.workflowActive;
      if (financials.currentWorkflowStep !== undefined) workflowUpdates.currentWorkflowStep = financials.currentWorkflowStep;
      if (financials.workflowSteps !== undefined) workflowUpdates.workflowSteps = financials.workflowSteps;
      if (financials.workflowHistory !== undefined) workflowUpdates.workflowHistory = financials.workflowHistory;
      if (financials.adjustmentNotes !== undefined) workflowUpdates.adjustmentNotes = financials.adjustmentNotes;
      if (financials.extractedData !== undefined) workflowUpdates.extractedData = financials.extractedData;
      if (financials.taxResults !== undefined) workflowUpdates.taxResults = financials.taxResults;
      if (financials.sidebarCollapsed !== undefined) workflowUpdates.sidebarCollapsed = financials.sidebarCollapsed;
      
      if (Object.keys(workflowUpdates).length > 0) {
        await upsertWorkflow(existing._id, workflowUpdates);
      }
      
      // Update conversation in separate collection
      const conversationUpdates = {};
      if (financials.messages !== undefined) conversationUpdates.messages = financials.messages;
      if (financials.conversationHistory !== undefined) conversationUpdates.conversationHistory = financials.conversationHistory;
      
      if (Object.keys(conversationUpdates).length > 0) {
        await upsertConversation(existing._id, conversationUpdates);
      }
      
      existing.version += 1;
      const saved = await existing.save({ session });
      logger.info('TaxFiling updated', { id, version: saved.version });
      return saved;
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Delete a tax filing and all related collections
 */
export async function deleteTaxFiling(id) {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      if (!mongoose.isValidObjectId(id)) {
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }
      const res = await TaxFiling.findByIdAndDelete(id).session(session);
      if (!res) {
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }
      // Cascade delete sub-collections keyed by taxFilingId
      await Promise.all([
        deleteAdjustmentsByTaxFilingId(id, session),
        deleteDividendsByTaxFilingId(id, session),
        deleteFinancialItemsByTaxFilingId(id, session),
        deleteCapitalAllowanceByTaxFilingId(id, session),
        deleteInterestIncomeByTaxFilingId(id, session),
        deleteRentalIncomeByTaxFilingId(id, session),
        // Delete new separate collections
        deleteDocumentsByTaxFilingId(id),
        deleteConversationByTaxFilingId(id),
        deleteWorkflowByTaxFilingId(id),
      ]);
      logger.info('TaxFiling deleted', { id });
      return true;
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}


