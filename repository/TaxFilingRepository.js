import mongoose from 'mongoose';
import Joi from 'joi';
import { TaxFiling } from '../models/TaxFiling.js';
import { Client } from '../models/Client.js';
import { encryptObject, tryDecryptObject } from '../crypto.js';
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
      const encrypted = encryptObject(data);
      const doc = await TaxFiling.create(
        [
          {
            clientId: data.clientId,
            year: data.year,
            status: data.status,
            payload: encrypted,
          },
        ],
        { session },
      );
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
 * - Decrypts stored payload
 * - Populates client data
 */
export async function getTaxFilingById(id) {
  if (!mongoose.isValidObjectId(id)) {
    return null;
  }
  const end = dbOpHistogram.startTimer();
  const doc = await TaxFiling.findById(id).lean();
  if (!doc) return null;
  const res = tryDecryptObject(doc.payload);
  if (!res.ok) {
    end();
    logger.debug('Failed to decrypt tax filing payload', { id, error: res.error });
    return null;
  }

  const payload = res.value;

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
 * - Decrypts each payload
 * - Populates client data for each filing
 */
export async function listTaxFilings(criteria = {}) {
  const end = dbOpHistogram.startTimer();
  const docs = await TaxFiling.find(criteria).sort({ updatedAt: -1 }).lean();
  const items = [];

  const clientIds = new Set();
  const decryptedDocs = [];

  for (const doc of docs) {
    const res = tryDecryptObject(doc.payload);
    if (res.ok) {
      const payload = res.value;
      decryptedDocs.push({ meta: doc, data: payload });
      if (mongoose.isValidObjectId(payload.clientId)) {
        clientIds.add(payload.clientId);
      }
    } else {
      logger.debug('Skipping tax filing due to decryption failure', {
        id: doc._id,
        error: res.error,
      });
    }
  }

  const clients = await Client.find({
    _id: { $in: Array.from(clientIds) },
  }).lean();

  const clientMap = new Map();
  clients.forEach((client) => {
    clientMap.set(client._id.toString(), client);
  });

  for (const { meta, data } of decryptedDocs) {
    items.push({
      meta,
      data,
      client: clientMap.get(data.clientId) || null,
    });
  }

  end();
  return items;
}

/**
 * Update a tax filing document.
 * - Optimistic concurrency via version check
 * - Validates merged payload
 * - Encrypts new payload and saves in a transaction
 */
export async function updateTaxFiling(id, data, expectedVersion) {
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
      if (existing.version !== expectedVersion) {
        throw Object.assign(new Error('Version conflict'), { status: 409 });
      }
      const res = tryDecryptObject(existing.payload);
      if (!res.ok) {
        throw Object.assign(new Error('Decryption failed'), { status: 410 });
      }
      const currentData = res.value;
      const nextData = {
        ...currentData,
        ...data,
        financials: {
          ...(currentData.financials || {}),
          ...(data.financials || {}),
        },
      };
      const { error } = taxFilingSchema.validate(nextData);
      if (error) {
        throw Object.assign(new Error('Validation failed'), {
          status: 400,
          details: error.details,
        });
      }
      existing.payload = encryptObject(nextData);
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
 * Delete a tax filing document by id, transactional.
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


