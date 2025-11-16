import mongoose from 'mongoose';
import { InterestIncome } from '../models/InterestIncome.js';

export async function getInterestIncomeByTaxFilingId(taxFilingId) {
  return (
    (await InterestIncome.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertInterestIncomeByTaxFilingId(taxFilingId, data) {
  const { items, interestIncurredNotRelated, totalGrossInterest, totals } =
    data;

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

  const doc = await InterestIncome.findOneAndUpdate(
    { taxFilingId },
    {
      taxFilingId,
      items: processedItems,
      interestIncurredNotRelated: interestIncurredNotRelated || 0,
      totalGrossInterest: totalGrossInterest || 0,
      totals: totals || {
        totalAmount: 0,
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

export async function deleteInterestIncomeByTaxFilingId(
  taxFilingId,
  session,
) {
  await InterestIncome.deleteOne({ taxFilingId }).session(session);
}

