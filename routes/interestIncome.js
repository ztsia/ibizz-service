import express from 'express';
import { getTaxFilingById } from '../repository/TaxFilingRepository.js';
import {
  getInterestIncomeByTaxFilingId,
  upsertInterestIncomeByTaxFilingId,
} from '../repository/InterestIncomeRepository.js';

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
 * /api/interest-income/{id}:
 *   get:
 *     summary: Get interest income for a tax filing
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

    const interestIncome = await getInterestIncomeByTaxFilingId(
      existing.meta._id,
    );
    res.json(
      interestIncome || {
        taxFilingId: existing.meta._id,
        items: [],
        interestIncurredNotRelated: 0,
        totalGrossInterest: 0,
        totals: {
          totalAmount: 0,
        },
      },
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /api/interest-income/{id}:
 *   put:
 *     summary: Upsert interest income for a tax filing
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
 *               items:
 *                 type: array
 *               interestIncurredNotRelated:
 *                 type: number
 *               totalGrossInterest:
 *                 type: number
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
      items: req.body.items || [],
      interestIncurredNotRelated: req.body.interestIncurredNotRelated || 0,
      totalGrossInterest: req.body.totalGrossInterest || 0,
      totals: req.body.totals || {
        totalAmount: 0,
      },
    };

    const doc = await upsertInterestIncomeByTaxFilingId(
      existing.meta._id,
      data,
    );

    res.json({
      success: true,
      data: {
        id: doc._id,
        taxFilingId: doc.taxFilingId,
        itemsCount: doc.items?.length || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

