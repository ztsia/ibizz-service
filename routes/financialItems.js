import express from 'express';
import { getTaxFilingById } from '../repository/TaxFilingRepository.js';
import {
  upsertFinancialItemsByTaxFilingId,
  getFinancialItemsByTaxFilingId,
} from '../repository/TaxFillingFinancialItemRepository.js';

const router = express.Router();

function requireRoles(roles) {
  return (req, res, next) => {
    const header = req.headers['x-user-roles'] || '';
    const userRoles = new Set(
      header
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean),
    );
    const allowed = roles.some((r) => userRoles.has(r));
    if (!allowed) return res.status(403).json({ message: 'Forbidden' });
    next();
  };
}

// Get financial items for a tax filing
router.get('/:id', async (req, res, next) => {
  try {
    const taxFilingId = req.params.id;
    const existing = await getTaxFilingById(taxFilingId);
    if (!existing) {
      return res.status(404).json({ message: 'Tax filing not found' });
    }

    const financialItems = await getFinancialItemsByTaxFilingId(
      existing.meta._id,
    );
    res.json(financialItems || { taxFilingId: existing.meta._id, items: [] });
  } catch (error) {
    next(error);
  }
});

// Upsert financial items for a tax filing
router.put('/:id', requireRoles(['admin', 'editor']), async (req, res, next) => {
  try {
    const taxFilingId = req.params.id;
    const existing = await getTaxFilingById(taxFilingId);
    if (!existing) {
      return res.status(404).json({ message: 'Tax filing not found' });
    }

    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    // Helper function to determine statement type based on financial item type
    const getStatementType = (itemType) => {
      const balanceSheetTypes = [
        'current-asset',
        'non-current-asset',
        'intangible-asset',
        'current-liability',
        'capital',
        'long-term-liability',
        'intangible-assets',
        'current-assets',
        'non-current-assets',
        'current-liabilities',
        'non-current-liabilities',
      ];
      return balanceSheetTypes.includes(itemType)
        ? 'balance-sheet'
        : 'profit-loss';
    };

    const items = rawItems.map((item) => ({
      itemId: item.id,
      description: item.description,
      amount: item.amount,
      sheetSource: item.sheet_source || item.sheetSource || '',
      type: item.type,
      statementType: item.statementType || getStatementType(item.type),
      editable: typeof item.editable === 'boolean' ? item.editable : true,
    }));

    const doc = await upsertFinancialItemsByTaxFilingId(existing.meta._id, items);

    res.json({
      success: true,
      data: {
        id: doc._id,
        taxFilingId: doc.taxFilingId,
        itemsCount: doc.items.length,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;



