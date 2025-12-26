const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getOther110Relief,
  upsertOther110Relief,
} = require('../controllers/other110ReliefController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/other110relief/{taxFilingId}:
 *   get:
 *     summary: Get other 110 relief for a tax filing
 *     tags: [Other 110 Relief]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Data retrieved successfully
 */
router.get('/:taxFilingId', getOther110Relief);

/**
 * @swagger
 * /api/other110relief/{taxFilingId}:
 *   put:
 *     summary: Create or update other 110 relief for a tax filing
 *     tags: [Other 110 Relief]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               entries:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     description:
 *                       type: string
 *                     amount:
 *                       type: number
 *                     section:
 *                       type: string
 *                     remarks:
 *                       type: string
 *               totalAmount:
 *                 type: number
 *     responses:
 *       200:
 *         description: Data saved successfully
 *       400:
 *         description: Validation error
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertOther110Relief);

module.exports = router;

