import express from 'express';
import { getTaxFilingById } from '../repository/TaxFilingRepository.js';
import {
  getCapitalAllowanceByTaxFilingId,
  upsertCapitalAllowanceByTaxFilingId,
} from '../repository/CapitalAllowanceRepository.js';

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

/**
 * @openapi
 * /api/capital-allowance/{id}:
 *   get:
 *     summary: Get capital allowance for a tax filing
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: OK
 *       404:
 *         description: Tax filing not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const taxFilingId = req.params.id;
    const existing = await getTaxFilingById(taxFilingId);
    if (!existing) {
      return res.status(404).json({ message: 'Tax filing not found' });
    }

    const capitalAllowance = await getCapitalAllowanceByTaxFilingId(
      existing.meta._id,
    );
    res.json(
      capitalAllowance || {
        taxFilingId: existing.meta._id,
        assets: [],
        totals: {
          totalCost: 0,
          totalAllowance: 0,
          totalWDV: 0,
          totalAssets: 0,
        },
      },
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /api/capital-allowance/{id}:
 *   put:
 *     summary: Upsert capital allowance for a tax filing
 *     security:
 *       - RolesHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               assets:
 *                 type: array
 *               totals:
 *                 type: object
 *     responses:
 *       200:
 *         description: OK
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Tax filing not found
 */
router.put('/:id', requireRoles(['admin', 'editor']), async (req, res, next) => {
  try {
    const taxFilingId = req.params.id;
    const existing = await getTaxFilingById(taxFilingId);
    if (!existing) {
      return res.status(404).json({ message: 'Tax filing not found' });
    }

    const data = {
      assets: req.body.assets || [],
      totals: req.body.totals || {
        totalCost: 0,
        totalAllowance: 0,
        totalWDV: 0,
        totalAssets: 0,
      },
    };

    const doc = await upsertCapitalAllowanceByTaxFilingId(
      existing.meta._id,
      data,
    );

    res.json({
      success: true,
      data: {
        id: doc._id,
        taxFilingId: doc.taxFilingId,
        assetsCount: doc.assets?.length || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

