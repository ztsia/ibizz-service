import mongoose from 'mongoose';
import Joi from 'joi';
import { TaxFiling } from '../models/TaxFiling';
import type { TaxFilingDoc, TaxFilingPayload } from '../models/TaxFiling';
import { encryptObject, decryptObject, tryDecryptObject } from '../crypto';
import { logger } from '../logger';
import { dbOpHistogram } from '../metrics';

export const taxFilingSchema = Joi.object<TaxFilingPayload>({
  clientName: Joi.string().min(1).max(256).required(),
  clientId: Joi.string().min(1).max(128).required(),
  year: Joi.number().integer().min(1900).max(3000).required(),
  financials: Joi.object().unknown(true).required(),
  notes: Joi.string().max(4000).optional(),
});

/**
 * Create a tax filing document.
 * - Validates input via Joi
 * - Encrypts payload with AES-256-GCM
 * - Persists within a MongoDB transaction
 */
export async function createTaxFiling(
  data: TaxFilingPayload,
): Promise<TaxFilingDoc> {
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
      const encrypted = encryptObject(data);
      const doc = await TaxFiling.create(
        [{ clientId: data.clientId, year: data.year, payload: encrypted }],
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
 */
export async function getTaxFilingById(
  id: string,
): Promise<{ meta: TaxFilingDoc; data: TaxFilingPayload } | null> {
  const end = dbOpHistogram.startTimer();
  const doc = await TaxFiling.findById(id).lean();
  if (!doc) return null;
  const res = tryDecryptObject(doc.payload);
  end();
  if (res.ok) {
    return { meta: doc as any, data: res.value as TaxFilingPayload };
  }
  logger.debug('Failed to decrypt tax filing payload', { id, error: res.error });
  // Gracefully treat as not found if decryption fails (e.g., key rotated)
  return null;
}

/**
 * List tax filings by optional criteria.
 * - Decrypts each payload
 */
export async function listTaxFilings(
  criteria: Partial<{ clientId: string; year: number }>,
) {
  const end = dbOpHistogram.startTimer();
  const docs = await TaxFiling.find(criteria).sort({ updatedAt: -1 }).lean();
  const items: Array<{ meta: TaxFilingDoc; data: TaxFilingPayload }> = [];
  for (const doc of docs) {
    const res = tryDecryptObject(doc.payload);
    if (res.ok) {
      items.push({ meta: doc as any, data: res.value as TaxFilingPayload });
    } else {
      logger.debug('Skipping tax filing due to decryption failure', {
        id: (doc as any)._id,
        error: res.error,
      });
    }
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
export async function updateTaxFiling(
  id: string,
  data: Partial<TaxFilingPayload>,
  expectedVersion: number,
) {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      const existing = await TaxFiling.findById(id).session(session);
      if (!existing) {
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }
      if (existing.version !== expectedVersion) {
        throw Object.assign(new Error('Version conflict'), { status: 409 });
      }
      let currentData: TaxFilingPayload;
      const res = tryDecryptObject(existing.payload);
      if (!res.ok) {
        // Return 410 Gone to indicate payload encrypted with old key and no longer accessible
        throw Object.assign(new Error('Decryption failed'), { status: 410 });
      }
      currentData = res.value as TaxFilingPayload;
      // Deep-merge nested objects to preserve existing financials and other nested fields
      const nextData = {
        ...currentData,
        ...data,
        financials: {
          ...(currentData as any).financials,
          ...(data as any).financials,
        },
      } as TaxFilingPayload;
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
export async function deleteTaxFiling(id: string) {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      const res = await TaxFiling.findByIdAndDelete(id).session(session);
      if (!res) {
        throw Object.assign(new Error('Not Found'), { status: 404 });
      }
      logger.info('TaxFiling deleted', { id });
      return true;
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}
