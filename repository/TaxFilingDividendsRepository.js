import { TaxFilingDividends } from '../models/TaxFilingDividends.js';

export async function getDividendsByTaxFilingId(taxFilingId) {
  return (
    (await TaxFilingDividends.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertDividendsByTaxFilingId(taxFilingId, items) {
  const doc = await TaxFilingDividends.findOneAndUpdate(
    { taxFilingId },
    {
      taxFilingId,
      items,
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


