import { TaxFilingDocument } from '../models/TaxFilingDocument.js';
import { logger } from '../logger.js';

/**
 * Get all documents for a tax filing
 */
export async function getDocumentsByTaxFilingId(taxFilingId) {
  try {
    const documents = await TaxFilingDocument.find({
      taxFilingId,
    })
      .sort({ uploadedAt: -1 })
      .lean();
    return documents;
  } catch (error) {
    logger.error('Failed to get documents by tax filing ID', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Create a document for a tax filing
 */
export async function createTaxFilingDocument(taxFilingId, documentData) {
  try {
    const document = await TaxFilingDocument.create({
      taxFilingId,
      ...documentData,
    });
    logger.info('Tax filing document created', {
      taxFilingId,
      documentId: document._id,
    });
    return document;
  } catch (error) {
    logger.error('Failed to create tax filing document', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Update a document
 */
export async function updateTaxFilingDocument(documentId, updates) {
  try {
    const document = await TaxFilingDocument.findByIdAndUpdate(
      documentId,
      updates,
      { new: true },
    );
    return document;
  } catch (error) {
    logger.error('Failed to update tax filing document', {
      documentId,
      error,
    });
    throw error;
  }
}

/**
 * Delete a document
 */
export async function deleteTaxFilingDocument(documentId) {
  try {
    await TaxFilingDocument.findByIdAndDelete(documentId);
    logger.info('Tax filing document deleted', { documentId });
  } catch (error) {
    logger.error('Failed to delete tax filing document', {
      documentId,
      error,
    });
    throw error;
  }
}

/**
 * Delete all documents for a tax filing
 */
export async function deleteDocumentsByTaxFilingId(taxFilingId) {
  try {
    const result = await TaxFilingDocument.deleteMany({ taxFilingId });
    logger.info('Tax filing documents deleted', {
      taxFilingId,
      count: result.deletedCount,
    });
    return result;
  } catch (error) {
    logger.error('Failed to delete documents by tax filing ID', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

