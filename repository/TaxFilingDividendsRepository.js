import mongoose from 'mongoose';
import { TaxFilingDividends } from '../models/TaxFilingDividends.js';

export async function getDividendsByTaxFilingId(taxFilingId) {
  return (
    (await TaxFilingDividends.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertDividendsByTaxFilingId(taxFilingId, items) {
  // Note: Deletion is handled implicitly - items not included in the items array
  // will be removed from the database since the entire array is replaced.
  // Ensure all items have unique IDs using MongoDB ObjectId
  const processedItems = (items || []).map((item) => {
    if (!item.id || item.id.trim() === '') {
      // Generate unique ID using MongoDB ObjectId and create new object
      return {
        ...item,
        id: new mongoose.Types.ObjectId().toString(),
      };
    }
    return item;
  });

  const doc = await TaxFilingDividends.findOneAndUpdate(
    { taxFilingId },
    {
      taxFilingId,
      items: processedItems,
      updatedAt: new Date(),
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    },
  ).lean();
  return doc;
}

export async function deleteDividendsByTaxFilingId(taxFilingId, session) {
  await TaxFilingDividends.deleteOne({ taxFilingId }).session(session);
}


