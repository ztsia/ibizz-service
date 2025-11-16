import { TaxFilingAdjustments } from '../models/TaxFilingAdjustments.js';

export async function getAdjustmentsByTaxFilingId(taxFilingId) {
  return (
    (await TaxFilingAdjustments.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertAdjustmentsByTaxFilingId(taxFilingId, data) {
  const doc = await TaxFilingAdjustments.findOneAndUpdate(
    { taxFilingId },
    {
      ...data,
      taxFilingId,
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

export async function deleteAdjustmentsByTaxFilingId(taxFilingId, session) {
  await TaxFilingAdjustments.deleteOne({ taxFilingId }).session(session);
}


