const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const DeductionService = require('../services/deductionService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorization');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * @swagger
 * components:
 *   schemas:
 *     Deduction:
 *       type: object
 *       required:
 *         - userId
 *         - type
 *         - amount
 *         - taxYear
 *       properties:
 *         _id:
 *           type: string
 *           description: Unique identifier for the deduction record
 *         userId:
 *           type: string
 *           description: ID of the user who owns this deduction
 *         type:
 *           type: string
 *           enum: [medical, education, insurance, donation, business, personal_relief, other]
 *           description: Type of deduction
 *         amount:
 *           type: number
 *           description: Deduction amount
 *         currency:
 *           type: string
 *           default: MYR
 *           description: Currency of the deduction
 *         description:
 *           type: string
 *           description: Description of the deduction
 *         taxYear:
 *           type: number
 *           description: Tax year for this deduction
 *         category:
 *           type: string
 *           description: Specific category within the type
 *         isEligible:
 *           type: boolean
 *           default: true
 *           description: Whether this deduction is eligible for tax relief
 *         maxAllowable:
 *           type: number
 *           description: Maximum allowable amount for this deduction type
 *         documents:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of document IDs supporting this deduction
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/deduction:
 *   get:
 *     summary: Get all deduction records for authenticated user
 *     tags: [Deduction]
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
 *           enum: [medical, education, insurance, donation, business, personal_relief, other]
 *         description: Filter by deduction type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: integer
 *         description: Filter by tax year
 *       - in: query
 *         name: isEligible
 *         schema:
 *           type: boolean
 *         description: Filter by eligibility status
 *     responses:
 *       200:
 *         description: Deduction records retrieved successfully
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
 *                     $ref: '#/components/schemas/Deduction'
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
const getAllDeductions = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('type').optional().isIn(['medical', 'education', 'insurance', 'donation', 'business', 'personal_relief', 'other']).withMessage('Invalid deduction type'),
    query('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year'),
    query('isEligible').optional().isBoolean().withMessage('isEligible must be a boolean')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { page = 1, limit = 10, type, taxYear, isEligible } = req.query;
      const userId = req.user.id;
      
      const filters = { userId };
      if (type) filters.type = type;
      if (taxYear) filters.taxYear = parseInt(taxYear);
      if (isEligible !== undefined) filters.isEligible = isEligible === 'true';

      const result = await DeductionService.getAllDeductions(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      });

      return apiResponse.success(res, 'Deduction records retrieved successfully', result.data, result.pagination);
    } catch (error) {
      console.error('Error in getAllDeductions:', error);
      return apiResponse.error(res, 'Failed to retrieve deduction records', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/deduction/{id}:
 *   get:
 *     summary: Get deduction record by ID
 *     tags: [Deduction]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Deduction record ID
 *     responses:
 *       200:
 *         description: Deduction record retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Deduction'
 *       404:
 *         description: Deduction record not found
 */
const getDeductionById = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid deduction ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const deduction = await DeductionService.getDeductionById(id, userId);
      if (!deduction) {
        return apiResponse.notFound(res, 'Deduction record not found');
      }

      return apiResponse.success(res, 'Deduction record retrieved successfully', deduction);
    } catch (error) {
      console.error('Error in getDeductionById:', error);
      return apiResponse.error(res, 'Failed to retrieve deduction record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/deduction:
 *   post:
 *     summary: Create a new deduction record
 *     tags: [Deduction]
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
 *                 enum: [medical, education, insurance, donation, business, personal_relief, other]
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
 *               category:
 *                 type: string
 *               isEligible:
 *                 type: boolean
 *               maxAllowable:
 *                 type: number
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Deduction record created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Deduction'
 */
const createDeduction = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    body('type').isIn(['medical', 'education', 'insurance', 'donation', 'business', 'personal_relief', 'other']).withMessage('Invalid deduction type'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
    body('currency').optional().isString().withMessage('Currency must be a string'),
    body('description').optional().isString().withMessage('Description must be a string'),
    body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year'),
    body('category').optional().isString().withMessage('Category must be a string'),
    body('isEligible').optional().isBoolean().withMessage('isEligible must be a boolean'),
    body('maxAllowable').optional().isFloat({ min: 0 }).withMessage('Max allowable must be a positive number'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const deductionData = {
        ...req.body,
        userId: req.user.id
      };

      const deduction = await DeductionService.createDeduction(deductionData);
      return apiResponse.created(res, 'Deduction record created successfully', deduction);
    } catch (error) {
      console.error('Error in createDeduction:', error);
      return apiResponse.error(res, 'Failed to create deduction record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/deduction/{id}:
 *   put:
 *     summary: Update deduction record
 *     tags: [Deduction]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Deduction record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [medical, education, insurance, donation, business, personal_relief, other]
 *               amount:
 *                 type: number
 *                 minimum: 0
 *               currency:
 *                 type: string
 *               description:
 *                 type: string
 *               taxYear:
 *                 type: number
 *               category:
 *                 type: string
 *               isEligible:
 *                 type: boolean
 *               maxAllowable:
 *                 type: number
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Deduction record updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Deduction'
 *       404:
 *         description: Deduction record not found
 */
const updateDeduction = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid deduction ID'),
    body('type').optional().isIn(['medical', 'education', 'insurance', 'donation', 'business', 'personal_relief', 'other']).withMessage('Invalid deduction type'),
    body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
    body('currency').optional().isString().withMessage('Currency must be a string'),
    body('description').optional().isString().withMessage('Description must be a string'),
    body('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid tax year'),
    body('category').optional().isString().withMessage('Category must be a string'),
    body('isEligible').optional().isBoolean().withMessage('isEligible must be a boolean'),
    body('maxAllowable').optional().isFloat({ min: 0 }).withMessage('Max allowable must be a positive number'),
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

      const deduction = await DeductionService.updateDeduction(id, updateData, userId);
      if (!deduction) {
        return apiResponse.notFound(res, 'Deduction record not found');
      }

      return apiResponse.success(res, 'Deduction record updated successfully', deduction);
    } catch (error) {
      console.error('Error in updateDeduction:', error);
      return apiResponse.error(res, 'Failed to update deduction record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/deduction/{id}:
 *   delete:
 *     summary: Delete deduction record
 *     tags: [Deduction]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Deduction record ID
 *     responses:
 *       200:
 *         description: Deduction record deleted successfully
 *       404:
 *         description: Deduction record not found
 */
const deleteDeduction = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid deduction ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const deleted = await DeductionService.deleteDeduction(id, userId);
      if (!deleted) {
        return apiResponse.notFound(res, 'Deduction record not found');
      }

      return apiResponse.success(res, 'Deduction record deleted successfully');
    } catch (error) {
      console.error('Error in deleteDeduction:', error);
      return apiResponse.error(res, 'Failed to delete deduction record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/deduction/summary/{taxYear}:
 *   get:
 *     summary: Get deduction summary for a tax year
 *     tags: [Deduction]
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
 *         description: Deduction summary retrieved successfully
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
 *                     totalDeductions:
 *                       type: number
 *                     eligibleDeductions:
 *                       type: number
 *                     deductionsByType:
 *                       type: object
 *                     count:
 *                       type: integer
 */
const getDeductionSummary = [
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

      const summary = await DeductionService.getDeductionSummary(userId, parseInt(taxYear));
      return apiResponse.success(res, 'Deduction summary retrieved successfully', summary);
    } catch (error) {
      console.error('Error in getDeductionSummary:', error);
      return apiResponse.error(res, 'Failed to retrieve deduction summary', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/deduction/eligible/{taxYear}:
 *   get:
 *     summary: Get eligible deductions for a tax year
 *     tags: [Deduction]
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
 *         description: Eligible deductions retrieved successfully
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
 *                     $ref: '#/components/schemas/Deduction'
 */
const getEligibleDeductions = [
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

      const deductions = await DeductionService.getEligibleDeductions(userId, parseInt(taxYear));
      return apiResponse.success(res, 'Eligible deductions retrieved successfully', deductions);
    } catch (error) {
      console.error('Error in getEligibleDeductions:', error);
      return apiResponse.error(res, 'Failed to retrieve eligible deductions', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

module.exports = {
  getAllDeductions,
  getDeductionById,
  createDeduction,
  updateDeduction,
  deleteDeduction,
  getDeductionSummary,
  getEligibleDeductions
};