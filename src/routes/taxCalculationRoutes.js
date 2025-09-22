const express = require('express');
const router = express.Router();
const taxCalculationController = require('../controllers/taxCalculationController');
const { auth: authenticate, authorize } = require('../middleware/auth');
const { body, param, query } = require('express-validator');

/**
 * @swagger
 * components:
 *   schemas:
 *     TaxCalculation:
 *       type: object
 *       required:
 *         - taxFilingId
 *         - clientId
 *         - calculationType
 *         - resultAmount
 *       properties:
 *         _id:
 *           type: string
 *           description: The auto-generated id of the tax calculation
 *         taxFilingId:
 *           type: string
 *           description: Reference to the tax filing
 *         clientId:
 *           type: string
 *           description: Reference to the client
 *         calculationType:
 *           type: string
 *           enum: [income, deduction, liability, refund]
 *           description: Type of tax calculation
 *         inputData:
 *           type: object
 *           description: Input data for the calculation
 *         calculationSteps:
 *           type: object
 *           description: Steps performed in the calculation
 *         resultAmount:
 *           type: number
 *           description: Final calculated amount
 *         breakdown:
 *           type: object
 *           description: Detailed breakdown of the calculation
 *         calculationDate:
 *           type: string
 *           format: date-time
 *           description: Date when calculation was performed
 *         isFinal:
 *           type: boolean
 *           description: Whether this is the final calculation
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * tags:
 *   name: TaxCalculations
 *   description: Tax calculation management
 */

// Validation middleware
const validateTaxCalculation = [
  body('taxFilingId')
    .notEmpty()
    .withMessage('Tax filing ID is required')
    .isMongoId()
    .withMessage('Invalid tax filing ID format'),
  body('clientId')
    .notEmpty()
    .withMessage('Client ID is required')
    .isMongoId()
    .withMessage('Invalid client ID format'),
  body('calculationType')
    .isIn(['income', 'deduction', 'liability', 'refund'])
    .withMessage('Invalid calculation type'),
  body('resultAmount')
    .isNumeric()
    .withMessage('Result amount must be a number'),
  body('inputData')
    .optional()
    .isObject()
    .withMessage('Input data must be an object'),
  body('calculationSteps')
    .optional()
    .isObject()
    .withMessage('Calculation steps must be an object'),
  body('breakdown')
    .optional()
    .isObject()
    .withMessage('Breakdown must be an object'),
  body('isFinal')
    .optional()
    .isBoolean()
    .withMessage('isFinal must be a boolean')
];

const validateTaxCalculationUpdate = [
  body('taxFilingId')
    .optional()
    .isMongoId()
    .withMessage('Invalid tax filing ID format'),
  body('clientId')
    .optional()
    .isMongoId()
    .withMessage('Invalid client ID format'),
  body('calculationType')
    .optional()
    .isIn(['income', 'deduction', 'liability', 'refund'])
    .withMessage('Invalid calculation type'),
  body('resultAmount')
    .optional()
    .isNumeric()
    .withMessage('Result amount must be a number'),
  body('inputData')
    .optional()
    .isObject()
    .withMessage('Input data must be an object'),
  body('calculationSteps')
    .optional()
    .isObject()
    .withMessage('Calculation steps must be an object'),
  body('breakdown')
    .optional()
    .isObject()
    .withMessage('Breakdown must be an object'),
  body('isFinal')
    .optional()
    .isBoolean()
    .withMessage('isFinal must be a boolean')
];

const validateMongoId = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ID format')
];

const validateTaxFilingId = [
  param('taxFilingId')
    .isMongoId()
    .withMessage('Invalid tax filing ID format')
];

const validateClientId = [
  param('clientId')
    .isMongoId()
    .withMessage('Invalid client ID format')
];

/**
 * @swagger
 * /api/tax-calculations:
 *   post:
 *     summary: Create a new tax calculation
 *     tags: [TaxCalculations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TaxCalculation'
 *     responses:
 *       201:
 *         description: Tax calculation created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TaxCalculation'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       500:
 *         description: Internal server error
 */
router.post('/', 
  authenticate, 
  authorize(['admin', 'tax_preparer']), 
  validateTaxCalculation, 
  taxCalculationController.createCalculation
);

/**
 * @swagger
 * /api/tax-calculations:
 *   get:
 *     summary: Get all tax calculations with filtering
 *     tags: [TaxCalculations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: calculationType
 *         schema:
 *           type: string
 *           enum: [income, deduction, liability, refund]
 *         description: Filter by calculation type
 *       - in: query
 *         name: clientId
 *         schema:
 *           type: string
 *         description: Filter by client ID
 *       - in: query
 *         name: taxFilingId
 *         schema:
 *           type: string
 *         description: Filter by tax filing ID
 *     responses:
 *       200:
 *         description: Tax calculations retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 calculations:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/TaxCalculation'
 *                 total:
 *                   type: integer
 *                 page:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticate, 
  taxCalculationController.getCalculations
);

/**
 * @swagger
 * /api/tax-calculations/{id}:
 *   get:
 *     summary: Get tax calculation by ID
 *     tags: [TaxCalculations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax calculation ID
 *     responses:
 *       200:
 *         description: Tax calculation retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TaxCalculation'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Tax calculation not found
 *       500:
 *         description: Internal server error
 */
router.get('/:id', 
  authenticate, 
  validateMongoId, 
  taxCalculationController.getCalculationById
);

/**
 * @swagger
 * /api/tax-calculations/{id}:
 *   put:
 *     summary: Update tax calculation
 *     tags: [TaxCalculations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax calculation ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TaxCalculation'
 *     responses:
 *       200:
 *         description: Tax calculation updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TaxCalculation'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Tax calculation not found
 *       500:
 *         description: Internal server error
 */
router.put('/:id', 
  authenticate, 
  authorize(['admin', 'tax_preparer']), 
  validateMongoId, 
  validateTaxCalculationUpdate, 
  taxCalculationController.updateCalculation
);

/**
 * @swagger
 * /api/tax-calculations/{id}:
 *   delete:
 *     summary: Delete tax calculation
 *     tags: [TaxCalculations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax calculation ID
 *     responses:
 *       200:
 *         description: Tax calculation deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Tax calculation not found
 *       500:
 *         description: Internal server error
 */
router.delete('/:id', 
  authenticate, 
  authorize(['admin', 'tax_preparer']), 
  validateMongoId, 
  taxCalculationController.deleteCalculation
);

/**
 * @swagger
 * /api/tax-calculations/filing/{taxFilingId}:
 *   get:
 *     summary: Get calculations by tax filing ID
 *     tags: [TaxCalculations]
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
 *         description: Tax filing calculations retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TaxCalculation'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Tax filing not found
 *       500:
 *         description: Internal server error
 */
router.get('/filing/:taxFilingId', 
  authenticate, 
  validateTaxFilingId, 
  taxCalculationController.getCalculationsByTaxFiling
);

/**
 * @swagger
 * /api/tax-calculations/client/{clientId}:
 *   get:
 *     summary: Get calculations by client ID
 *     tags: [TaxCalculations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: Client ID
 *     responses:
 *       200:
 *         description: Client calculations retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TaxCalculation'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Client not found
 *       500:
 *         description: Internal server error
 */
router.get('/client/:clientId', 
  authenticate, 
  validateClientId, 
  taxCalculationController.getCalculationsByClient
);

/**
 * @swagger
 * /api/tax-calculations/recalculate/{taxFilingId}:
 *   post:
 *     summary: Recalculate tax for a filing
 *     tags: [TaxCalculations]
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
 *         description: Tax recalculated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 newCalculation:
 *                   $ref: '#/components/schemas/TaxCalculation'
 *                 previousCalculations:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/TaxCalculation'
 *                 recalculatedAt:
 *                   type: string
 *                   format: date-time
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Tax filing not found
 *       500:
 *         description: Internal server error
 */
router.post('/recalculate/:taxFilingId', 
  authenticate, 
  authorize(['admin', 'tax_preparer']), 
  validateTaxFilingId, 
  taxCalculationController.recalculateTax
);

module.exports = router;