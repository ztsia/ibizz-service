import express from 'express';
import { getTaxFilingById } from '../repository/TaxFilingRepository.js';
import {
  getRentalIncomeByTaxFilingId,
  upsertRentalIncomeByTaxFilingId,
} from '../repository/RentalIncomeRepository.js';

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
 * /api/rental-income/{id}:
 *   get:
 *     summary: Get rental income for a tax filing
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

    const rentalIncome = await getRentalIncomeByTaxFilingId(existing.meta._id);
    res.json(
      rentalIncome || {
        taxFilingId: existing.meta._id,
        items: [],
        summaryData: {
          partnershipRental: 0,
          interestIncurred: 0,
          claimCABF: 0,
          setOffRentalLoss: false,
          setOffCategory: false,
        },
        totals: {
          totalGrossRent: 0,
          totalNetRent: 0,
        },
      },
    );
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /api/rental-income/{id}:
 *   put:
 *     summary: Upsert rental income for a tax filing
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
 *               summaryData:
 *                 type: object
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
      summaryData: req.body.summaryData || {
        partnershipRental: 0,
        interestIncurred: 0,
        claimCABF: 0,
        setOffRentalLoss: false,
        setOffCategory: false,
      },
      totals: req.body.totals || {
        totalGrossRent: 0,
        totalNetRent: 0,
      },
    };

    const doc = await upsertRentalIncomeByTaxFilingId(existing.meta._id, data);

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

