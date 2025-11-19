import mongoose from 'mongoose';
import { InterestRestriction } from '../models/InterestRestriction.js';

export async function getInterestRestrictionByTaxFilingId(taxFilingId) {
  return (
    (await InterestRestriction.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertInterestRestrictionByTaxFilingId(
  taxFilingId,
  data,
) {
  const {
    entries,
    computeMonthlyInterestRestriction,
    interestLossSetOff,
    selectedActivityType,
    totals,
  } = data;

  // Ensure all entries have unique IDs using MongoDB ObjectId
  const processedEntries = (entries || []).map((entry) => {
    if (!entry.id || entry.id.trim() === '') {
      // Generate unique ID using MongoDB ObjectId
      return {
        ...entry,
        id: new mongoose.Types.ObjectId().toString(),
        createdAt: entry.createdAt ? new Date(entry.createdAt) : new Date(),
        updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(),
        dateAdded: entry.dateAdded ? new Date(entry.dateAdded) : new Date(),
      };
    }
    return {
      ...entry,
      createdAt: entry.createdAt ? new Date(entry.createdAt) : new Date(),
      updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(),
      dateAdded: entry.dateAdded ? new Date(entry.dateAdded) : new Date(),
    };
  });

  const doc = await InterestRestriction.findOneAndUpdate(
    { taxFilingId },
    {
      taxFilingId,
      entries: processedEntries,
      computeMonthlyInterestRestriction: computeMonthlyInterestRestriction || false,
      interestLossSetOff: interestLossSetOff || false,
      selectedActivityType: selectedActivityType || '',
      totals: totals || {
        totalGrossExpenses: 0,
        totalInvestments: 0,
        interestDisallowed: 0,
        totalInterestAllowable: 0,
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

export async function deleteInterestRestrictionByTaxFilingId(
  taxFilingId,
  session,
) {
  await InterestRestriction.deleteOne({ taxFilingId }).session(session);
}

