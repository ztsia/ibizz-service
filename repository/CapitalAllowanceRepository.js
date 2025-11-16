import mongoose from 'mongoose';
import { CapitalAllowance } from '../models/CapitalAllowance.js';

export async function getCapitalAllowanceByTaxFilingId(taxFilingId) {
  return (
    (await CapitalAllowance.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertCapitalAllowanceByTaxFilingId(
  taxFilingId,
  data,
) {
  const { assets, totals } = data;

  // Note: Deletion is handled implicitly - items not included in the assets array
  // will be removed from the database since the entire array is replaced.
  // Ensure all assets have unique IDs using MongoDB ObjectId
  const processedAssets = (assets || []).map((asset) => {
    if (!asset.id || asset.id.trim() === '') {
      // Generate unique ID using MongoDB ObjectId and create new object
      return {
        ...asset,
        id: new mongoose.Types.ObjectId().toString(),
      };
    }
    return asset;
  });

  const doc = await CapitalAllowance.findOneAndUpdate(
    { taxFilingId },
    {
      taxFilingId,
      assets: processedAssets,
      totals: totals || {
        totalCost: 0,
        totalAllowance: 0,
        totalWDV: 0,
        totalAssets: 0,
      },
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

export async function deleteCapitalAllowanceByTaxFilingId(
  taxFilingId,
  session,
) {
  await CapitalAllowance.deleteOne({ taxFilingId }).session(session);
}

