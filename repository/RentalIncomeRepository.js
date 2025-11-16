import mongoose from 'mongoose';
import { RentalIncome } from '../models/RentalIncome.js';

export async function getRentalIncomeByTaxFilingId(taxFilingId) {
  return (
    (await RentalIncome.findOne({ taxFilingId }).lean()) || null
  );
}

export async function upsertRentalIncomeByTaxFilingId(taxFilingId, data) {
  const { items, summaryData, totals } = data;

  // Note: Deletion is handled implicitly - items not included in the items array
  // will be removed from the database since the entire array is replaced.
  // Ensure all items have unique IDs using MongoDB ObjectId
  const processedItems = (items || []).map((item) => {
    let processedItem = { ...item };
    
    if (!item.id || item.id.trim() === '') {
      // Generate unique ID using MongoDB ObjectId
      processedItem.id = new mongoose.Types.ObjectId().toString();
    }
    
    // Ensure otherFields also have IDs
    // Note: Deletion of otherFields is also handled implicitly - fields not included
    // in the otherFields array will be removed when the item is saved.
    if (item.otherFields && Array.isArray(item.otherFields)) {
      processedItem.otherFields = item.otherFields.map((field) => {
        if (!field.id || field.id.trim() === '') {
          // Generate unique ID using MongoDB ObjectId and create new object
          return {
            ...field,
            id: new mongoose.Types.ObjectId().toString(),
          };
        }
        return field;
      });
    }
    
    return processedItem;
  });

  const doc = await RentalIncome.findOneAndUpdate(
    { taxFilingId },
    {
      taxFilingId,
      items: processedItems,
      summaryData: summaryData || {
        partnershipRental: 0,
        interestIncurred: 0,
        claimCABF: 0,
        setOffRentalLoss: false,
        setOffCategory: false,
      },
      totals: totals || {
        totalGrossRent: 0,
        totalNetRent: 0,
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

export async function deleteRentalIncomeByTaxFilingId(taxFilingId, session) {
  await RentalIncome.deleteOne({ taxFilingId }).session(session);
}

