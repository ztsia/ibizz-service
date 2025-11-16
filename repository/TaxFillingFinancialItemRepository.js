import { TaxFillingFinancialItem } from '../models/TaxFillingFinancialItem.js';

export async function getFinancialItemsByTaxFilingId(taxFilingId) {
  return (
    (await TaxFillingFinancialItem.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertFinancialItemsByTaxFilingId(
  taxFilingId,
  items,
) {
  const doc = await TaxFillingFinancialItem.findOneAndUpdate(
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

export async function deleteFinancialItemsByTaxFilingId(
  taxFilingId,
  session,
) {
  await TaxFillingFinancialItem.deleteOne({ taxFilingId }).session(session);
}



