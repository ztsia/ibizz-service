import express from 'express';
import {
  createTaxFiling,
  deleteTaxFiling,
  getTaxFilingById,
  listTaxFilings,
  updateTaxFiling,
} from '../repository/TaxFilingRepository.js';
import Joi from 'joi';

const router = express.Router();

// Simple RBAC: roles provided via header `x-user-roles` as comma list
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
 * /api/tax-filings:
 *   get:
 *     summary: List tax filings
 *     parameters:
 *       - in: query
 *         name: clientId
 *         schema:
 *           type: string
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: OK
 */
router.get('/', async (req, res, next) => {
  try {
    const criteria = {};
    if (req.query.clientId) criteria.clientId = String(req.query.clientId);
    if (req.query.year) criteria.year = Number(req.query.year);
    const list = await listTaxFilings(criteria);
    res.json(list);
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /api/tax-filings/{id}:
 *   get:
 *     summary: Get tax filing by id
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
 *         description: Not Found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const item = await getTaxFilingById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Not Found' });
    res.json(item);
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /api/tax-filings:
 *   post:
 *     summary: Create tax filing
 *     security:
 *       - RolesHeader: []
 *     requestBody:
 *       required: true
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 */
router.post('/', requireRoles(['admin', 'editor']), async (req, res, next) => {
  try {
    const body = req.body || {};
    const payload = {
      clientId: body.clientId,
      year: body.taxYear ?? body.year ?? new Date().getFullYear(),
      status: body.status ?? 'draft',
      financials: body.financials ?? {},
      notes: body.notes,
    };
    const doc = await createTaxFiling(payload);
    res.status(201).json({ id: doc._id, version: doc.version });
  } catch (error) {
    next(error);
  }
});

const updateSchema = Joi.object({
  data: Joi.object().unknown(true).required(),
  expectedVersion: Joi.number().integer().required(),
});

/**
 * @openapi
 * /api/tax-filings/{id}:
 *   put:
 *     summary: Update tax filing
 *     security:
 *       - RolesHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: OK
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 *       409:
 *         description: Conflict
 */
router.put(
  '/:id',
  requireRoles(['admin', 'editor']),
  async (req, res, next) => {
    try {
      const { error } = updateSchema.validate(req.body);
      if (error)
        return res
          .status(400)
          .json({ message: 'Validation failed', details: error.details });
      const saved = await updateTaxFiling(
        req.params.id,
        req.body.data,
        req.body.expectedVersion,
      );
      res.json({ id: saved._id, version: saved.version });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * @openapi
 * /api/tax-filings/{id}:
 *   delete:
 *     summary: Delete tax filing
 *     security:
 *       - RolesHeader: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: No Content
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Not Found
 */
// Allow both 'admin' and 'editor' roles to delete, to align with frontend dev roles.
router.delete('/:id', requireRoles(['admin', 'editor']), async (req, res, next) => {
  try {
    await deleteTaxFiling(req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;


