import express from 'express';
import {
  getTaxFilingById,
  updateTaxFiling,
} from '../repository/TaxFilingRepository.js';

const router = express.Router();

function hasWriteAccess(req) {
  const rolesHeader = req.headers['x-user-roles'] || '';
  const roles = new Set(
    rolesHeader.split(',').map((r) => r.trim().toLowerCase()),
  );
  return roles.has('admin') || roles.has('editor');
}

// Update individual workflow fields in financials
// Merges fields directly into financials (e.g., selectedAccountingPeriod, selectedClient)
// No workflowData structure - fields are stored at the financials level
router.put('/workflow-data/:id', async (req, res, next) => {
  try {
    if (!hasWriteAccess(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const id = req.params.id;
    const existing = await getTaxFilingById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Not Found' });
    }
    const payload = req.body?.data ?? req.body ?? {};
    const current = existing.data || {};
    // Merge individual fields directly into financials
    const fin = {
      ...(current.financials || {}),
      ...payload, // Merge fields directly (e.g., selectedAccountingPeriod, selectedClient, etc.)
      updatedAt: new Date().toISOString(),
    };
    const patch = { financials: fin };
    const saved = await updateTaxFiling(id, patch, existing.meta.version);
    return res.json({ success: true, data: { id, version: saved.version } });
  } catch (error) {
    next(error);
  }
});

// Update extracted data for a tax filing
router.put('/extracted-data/:id', async (req, res, next) => {
  try {
    if (!hasWriteAccess(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const id = req.params.id;
    const existing = await getTaxFilingById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Not Found' });
    }
    const payload = req.body?.data ?? req.body ?? {};
    const current = existing.data || {};
    const fin = {
      ...(current.financials || {}),
      extractedData: payload,
      updatedAt: new Date().toISOString(),
    };
    const patch = { financials: fin };
    const saved = await updateTaxFiling(id, patch, existing.meta.version);
    return res.json({ success: true, data: { id, version: saved.version } });
  } catch (error) {
    next(error);
  }
});

export default router;


