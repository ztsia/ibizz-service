const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const IncomeService = require('../services/incomeService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorization');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * @swagger
 * components:
 *   schemas:
 *     Income:
 *       type: object
 *       required:
 *         - userId
 *         - type
 *         - amount
 *         - taxYear
 *       properties:
 *         _id:
 *           type: string
 *           description: Unique identifier for the income record
 *         userId:
 *           type: string
 *           description: ID of the user who owns this income
 *         type:
 *           type: string
 *           enum: [employment, business, investment, rental, pension, other]
 *           description: Type of income
 *         amount:
 *           type: number
 *           description: Income amount
 *         currency:
 *           type: string
 *           default: MYR
 *           description: Currency of the income
 *         description:
 *           type: string
 *           description: Description of the income source
 *         taxYear:
 *           type: number
 *           description: Tax year for this income
 *         isRecurring:
 *           type: boolean
 *           default: false
 *           description: Whether this is a recurring income
 *         frequency:
 *           type: string
 *           enum: [monthly, quarterly, annually, one-time]
 *           description: Frequency of the income if recurring
 *         taxWithheld:
 *           type: number
 *           default: 0
 *           description: Amount of tax withheld from this income
 *         documents:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of document IDs related to this income
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/income:
 *   get:
 *     summary: Get all income records for authenticated user
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [employment, business, investment, rental, pension, other]
 *         description: Filter by income type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *     responses:
 *       200:
 *         description: Income records retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Income'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     pages:
 *                       type: integer
 */
const getAllIncomes = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('type').optional().isIn(['employment', 'business', 'investment', 'rental', 'pension', 'other']).withMessage('Invalid income type'),
    query('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { page = 1, limit = 10, type, taxYear } = req.query;
      const userId = req.user.id;
      
      const filters = { userId };
      if (type) filters.type = type;
      if (taxYear) filters.taxYear = parseInt(taxYear);

      const result = await IncomeService.getAllIncomes(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      });

      return apiResponse.success(res, 'Income records retrieved successfully', result.data, result.pagination);
    } catch (error) {
      console.error('Error in getAllIncomes:', error);
      return apiResponse.error(res, 'Failed to retrieve income records', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/income/{id}:
 *   get:
 *     summary: Get income record by ID
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Income record ID
 *     responses:
 *       200:
 *         description: Income record retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Income'
 *       404:
 *         description: Income record not found
 */
const getIncomeById = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid income ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const income = await IncomeService.getIncomeById(id, userId);
      if (!income) {
        return apiResponse.notFound(res, 'Income record not found');
      }

      return apiResponse.success(res, 'Income record retrieved successfully', income);
    } catch (error) {
      console.error('Error in getIncomeById:', error);
      return apiResponse.error(res, 'Failed to retrieve income record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/income:
 *   post:
 *     summary: Create a new income record
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - amount
 *               - taxYear
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [employment, business, investment, rental, pension, other]
 *               amount:
 *                 type: number
 *                 minimum: 0
 *               currency:
 *                 type: string
 *                 default: MYR
 *               description:
 *                 type: string
 *               taxYear:
 *                 type: number
 *               isRecurring:
 *                 type: boolean
 *               frequency:
 *                 type: string
 *                 enum: [monthly, quarterly, annually, one-time]
 *               taxWithheld:
 *                 type: number
 *                 minimum: 0
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Income record created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Income'
 */
const createIncome = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    body('type').isIn(['employment', 'business', 'investment', 'rental', 'pension', 'other']).withMessage('Invalid income type'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
    body('currency').optional().isString().withMessage('Currency must be a string'),
    body('description').optional().isString().withMessage('Description must be a string'),
    body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year'),
    body('isRecurring').optional().isBoolean().withMessage('isRecurring must be a boolean'),
    body('frequency').optional().isIn(['monthly', 'quarterly', 'annually', 'one-time']).withMessage('Invalid frequency'),
    body('taxWithheld').optional().isFloat({ min: 0 }).withMessage('Tax withheld must be a positive number'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const incomeData = {
        ...req.body,
        userId: req.user.id
      };

      const income = await IncomeService.createIncome(incomeData);
      return apiResponse.created(res, 'Income record created successfully', income);
    } catch (error) {
      console.error('Error in createIncome:', error);
      return apiResponse.error(res, 'Failed to create income record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/income/{id}:
 *   put:
 *     summary: Update income record
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Income record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [employment, business, investment, rental, pension, other]
 *               amount:
 *                 type: number
 *                 minimum: 0
 *               currency:
 *                 type: string
 *               description:
 *                 type: string
 *               taxYear:
 *                 type: number
 *               isRecurring:
 *                 type: boolean
 *               frequency:
 *                 type: string
 *                 enum: [monthly, quarterly, annually, one-time]
 *               taxWithheld:
 *                 type: number
 *                 minimum: 0
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Income record updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Income'
 *       404:
 *         description: Income record not found
 */
const updateIncome = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid income ID'),
    body('type').optional().isIn(['employment', 'business', 'investment', 'rental', 'pension', 'other']).withMessage('Invalid income type'),
    body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
    body('currency').optional().isString().withMessage('Currency must be a string'),
    body('description').optional().isString().withMessage('Description must be a string'),
    body('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year'),
    body('isRecurring').optional().isBoolean().withMessage('isRecurring must be a boolean'),
    body('frequency').optional().isIn(['monthly', 'quarterly', 'annually', 'one-time']).withMessage('Invalid frequency'),
    body('taxWithheld').optional().isFloat({ min: 0 }).withMessage('Tax withheld must be a positive number'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;
      const updateData = req.body;

      const income = await IncomeService.updateIncome(id, updateData, userId);
      if (!income) {
        return apiResponse.notFound(res, 'Income record not found');
      }

      return apiResponse.success(res, 'Income record updated successfully', income);
    } catch (error) {
      console.error('Error in updateIncome:', error);
      return apiResponse.error(res, 'Failed to update income record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/income/{id}:
 *   delete:
 *     summary: Delete income record
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Income record ID
 *     responses:
 *       200:
 *         description: Income record deleted successfully
 *       404:
 *         description: Income record not found
 */
const deleteIncome = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid income ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const deleted = await IncomeService.deleteIncome(id, userId);
      if (!deleted) {
        return apiResponse.notFound(res, 'Income record not found');
      }

      return apiResponse.success(res, 'Income record deleted successfully');
    } catch (error) {
      console.error('Error in deleteIncome:', error);
      return apiResponse.error(res, 'Failed to delete income record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/income/summary/{taxYear}:
 *   get:
 *     summary: Get income summary for a tax year
 *     tags: [Income]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxYear
 *         required: true
 *         schema:
 *           type: integer
 *         description: Tax year
 *     responses:
 *       200:
 *         description: Income summary retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalIncome:
 *                       type: number
 *                     totalTaxWithheld:
 *                       type: number
 *                     incomeByType:
 *                       type: object
 *                     count:
 *                       type: integer
 */
const getIncomeSummary = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { taxYear } = req.params;
      const userId = req.user.id;

      const summary = await IncomeService.getIncomeSummary(userId, parseInt(taxYear));
      return apiResponse.success(res, 'Income summary retrieved successfully', summary);
    } catch (error) {
      console.error('Error in getIncomeSummary:', error);
      return apiResponse.error(res, 'Failed to retrieve income summary', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

module.exports = {
  getAllIncomes,
  getIncomeById,
  createIncome,
  updateIncome,
  deleteIncome,
  getIncomeSummary
};