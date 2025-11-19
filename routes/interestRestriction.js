import express from 'express';
import { getTaxFilingById } from '../repository/TaxFilingRepository.js';
import {
  getInterestRestrictionByTaxFilingId,
  upsertInterestRestrictionByTaxFilingId,
} from '../repository/InterestRestrictionRepository.js';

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
 * /api/interest-restriction/{id}:
 *   get:
 *     summary: Get interest restriction data for a tax filing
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

    const interestRestriction = await getInterestRestrictionByTaxFilingId(
      existing.meta._id,
    );
    res.json(
      interestRestriction || {
        taxFilingId: existing.meta._id,
        entries: [],
        computeMonthlyInterestRestriction: false,
        interestLossSetOff: false,
        selectedActivityType: '',
        totals: {
          totalGrossExpenses: 0,
          totalInvestments: 0,
          interestDisallowed: 0,
          totalInterestAllowable: 0,
        },
      },
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /api/interest-restriction/{id}:
 *   put:
 *     summary: Upsert interest restriction data for a tax filing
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
 *               entries:
 *                 type: array
 *               computeMonthlyInterestRestriction:
 *                 type: boolean
 *               interestLossSetOff:
 *                 type: boolean
 *               selectedActivityType:
 *                 type: string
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
      entries: req.body.entries || [],
      computeMonthlyInterestRestriction: req.body.computeMonthlyInterestRestriction || false,
      interestLossSetOff: req.body.interestLossSetOff || false,
      selectedActivityType: req.body.selectedActivityType || '',
      totals: req.body.totals || {
        totalGrossExpenses: 0,
        totalInvestments: 0,
        interestDisallowed: 0,
        totalInterestAllowable: 0,
      },
    };

    const doc = await upsertInterestRestrictionByTaxFilingId(
      existing.meta._id,
      data,
    );

    res.json({
      success: true,
      data: {
        id: doc._id,
        taxFilingId: doc.taxFilingId,
        entriesCount: doc.entries?.length || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

