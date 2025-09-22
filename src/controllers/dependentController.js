const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const DependentService = require('../services/dependentService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorization');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * @swagger
 * components:
 *   schemas:
 *     Dependent:
 *       type: object
 *       required:
 *         - userId
 *         - name
 *         - relationship
 *         - dateOfBirth
 *       properties:
 *         _id:
 *           type: string
 *           description: Unique identifier for the dependent record
 *         userId:
 *           type: string
 *           description: ID of the user who owns this dependent
 *         name:
 *           type: string
 *           description: Full name of the dependent
 *         relationship:
 *           type: string
 *           enum: [spouse, child, parent, sibling, other]
 *           description: Relationship to the taxpayer
 *         dateOfBirth:
 *           type: string
 *           format: date
 *           description: Date of birth of the dependent
 *         identificationNumber:
 *           type: string
 *           description: IC number or passport number
 *         isDisabled:
 *           type: boolean
 *           default: false
 *           description: Whether the dependent has a disability
 *         isStudent:
 *           type: boolean
 *           default: false
 *           description: Whether the dependent is a student
 *         educationLevel:
 *           type: string
 *           enum: [primary, secondary, tertiary, postgraduate, other]
 *           description: Current education level if student
 *         annualIncome:
 *           type: number
 *           default: 0
 *           description: Annual income of the dependent
 *         medicalExpenses:
 *           type: number
 *           default: 0
 *           description: Annual medical expenses for the dependent
 *         isEligibleForRelief:
 *           type: boolean
 *           default: true
 *           description: Whether this dependent is eligible for tax relief
 *         reliefAmount:
 *           type: number
 *           description: Tax relief amount for this dependent
 *         documents:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of document IDs related to this dependent
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/dependent:
 *   get:
 *     summary: Get all dependent records for authenticated user
 *     tags: [Dependent]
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
 *         name: relationship
 *         schema:
 *           type: string
 *           enum: [spouse, child, parent, sibling, other]
 *         description: Filter by relationship type
 *       - in: query
 *         name: isEligibleForRelief
 *         schema:
 *           type: boolean
 *         description: Filter by relief eligibility
 *     responses:
 *       200:
 *         description: Dependent records retrieved successfully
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
 *                     $ref: '#/components/schemas/Dependent'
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
const getAllDependents = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('relationship').optional().isIn(['spouse', 'child', 'parent', 'sibling', 'other']).withMessage('Invalid relationship type'),
    query('isEligibleForRelief').optional().isBoolean().withMessage('isEligibleForRelief must be a boolean')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { page = 1, limit = 10, relationship, isEligibleForRelief } = req.query;
      const userId = req.user.id;
      
      const filters = { userId };
      if (relationship) filters.relationship = relationship;
      if (isEligibleForRelief !== undefined) filters.isEligibleForRelief = isEligibleForRelief === 'true';

      const result = await DependentService.getAllDependents(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      });

      return apiResponse.success(res, 'Dependent records retrieved successfully', result.data, result.pagination);
    } catch (error) {
      console.error('Error in getAllDependents:', error);
      return apiResponse.error(res, 'Failed to retrieve dependent records', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/dependent/{id}:
 *   get:
 *     summary: Get dependent record by ID
 *     tags: [Dependent]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Dependent record ID
 *     responses:
 *       200:
 *         description: Dependent record retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Dependent'
 *       404:
 *         description: Dependent record not found
 */
const getDependentById = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid dependent ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const dependent = await DependentService.getDependentById(id, userId);
      if (!dependent) {
        return apiResponse.notFound(res, 'Dependent record not found');
      }

      return apiResponse.success(res, 'Dependent record retrieved successfully', dependent);
    } catch (error) {
      console.error('Error in getDependentById:', error);
      return apiResponse.error(res, 'Failed to retrieve dependent record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/dependent:
 *   post:
 *     summary: Create a new dependent record
 *     tags: [Dependent]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - relationship
 *               - dateOfBirth
 *             properties:
 *               name:
 *                 type: string
 *               relationship:
 *                 type: string
 *                 enum: [spouse, child, parent, sibling, other]
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               identificationNumber:
 *                 type: string
 *               isDisabled:
 *                 type: boolean
 *               isStudent:
 *                 type: boolean
 *               educationLevel:
 *                 type: string
 *                 enum: [primary, secondary, tertiary, postgraduate, other]
 *               annualIncome:
 *                 type: number
 *                 minimum: 0
 *               medicalExpenses:
 *                 type: number
 *                 minimum: 0
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Dependent record created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Dependent'
 */
const createDependent = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    body('name').notEmpty().withMessage('Dependent name is required'),
    body('relationship').isIn(['spouse', 'child', 'parent', 'sibling', 'other']).withMessage('Invalid relationship type'),
    body('dateOfBirth').isISO8601().withMessage('Date of birth must be a valid date'),
    body('identificationNumber').optional().isString().withMessage('Identification number must be a string'),
    body('isDisabled').optional().isBoolean().withMessage('isDisabled must be a boolean'),
    body('isStudent').optional().isBoolean().withMessage('isStudent must be a boolean'),
    body('educationLevel').optional().isIn(['primary', 'secondary', 'tertiary', 'postgraduate', 'other']).withMessage('Invalid education level'),
    body('annualIncome').optional().isFloat({ min: 0 }).withMessage('Annual income must be a positive number'),
    body('medicalExpenses').optional().isFloat({ min: 0 }).withMessage('Medical expenses must be a positive number'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const dependentData = {
        ...req.body,
        userId: req.user.id
      };

      const dependent = await DependentService.createDependent(dependentData);
      return apiResponse.created(res, 'Dependent record created successfully', dependent);
    } catch (error) {
      console.error('Error in createDependent:', error);
      return apiResponse.error(res, 'Failed to create dependent record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/dependent/{id}:
 *   put:
 *     summary: Update dependent record
 *     tags: [Dependent]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Dependent record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               relationship:
 *                 type: string
 *                 enum: [spouse, child, parent, sibling, other]
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *               identificationNumber:
 *                 type: string
 *               isDisabled:
 *                 type: boolean
 *               isStudent:
 *                 type: boolean
 *               educationLevel:
 *                 type: string
 *                 enum: [primary, secondary, tertiary, postgraduate, other]
 *               annualIncome:
 *                 type: number
 *                 minimum: 0
 *               medicalExpenses:
 *                 type: number
 *                 minimum: 0
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Dependent record updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Dependent'
 *       404:
 *         description: Dependent record not found
 */
const updateDependent = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid dependent ID'),
    body('name').optional().notEmpty().withMessage('Dependent name cannot be empty'),
    body('relationship').optional().isIn(['spouse', 'child', 'parent', 'sibling', 'other']).withMessage('Invalid relationship type'),
    body('dateOfBirth').optional().isISO8601().withMessage('Date of birth must be a valid date'),
    body('identificationNumber').optional().isString().withMessage('Identification number must be a string'),
    body('isDisabled').optional().isBoolean().withMessage('isDisabled must be a boolean'),
    body('isStudent').optional().isBoolean().withMessage('isStudent must be a boolean'),
    body('educationLevel').optional().isIn(['primary', 'secondary', 'tertiary', 'postgraduate', 'other']).withMessage('Invalid education level'),
    body('annualIncome').optional().isFloat({ min: 0 }).withMessage('Annual income must be a positive number'),
    body('medicalExpenses').optional().isFloat({ min: 0 }).withMessage('Medical expenses must be a positive number'),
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

      const dependent = await DependentService.updateDependent(id, updateData, userId);
      if (!dependent) {
        return apiResponse.notFound(res, 'Dependent record not found');
      }

      return apiResponse.success(res, 'Dependent record updated successfully', dependent);
    } catch (error) {
      console.error('Error in updateDependent:', error);
      return apiResponse.error(res, 'Failed to update dependent record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/dependent/{id}:
 *   delete:
 *     summary: Delete dependent record
 *     tags: [Dependent]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Dependent record ID
 *     responses:
 *       200:
 *         description: Dependent record deleted successfully
 *       404:
 *         description: Dependent record not found
 */
const deleteDependent = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid dependent ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const deleted = await DependentService.deleteDependent(id, userId);
      if (!deleted) {
        return apiResponse.notFound(res, 'Dependent record not found');
      }

      return apiResponse.success(res, 'Dependent record deleted successfully');
    } catch (error) {
      console.error('Error in deleteDependent:', error);
      return apiResponse.error(res, 'Failed to delete dependent record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/dependent/relief-summary:
 *   get:
 *     summary: Get dependent relief summary for authenticated user
 *     tags: [Dependent]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dependent relief summary retrieved successfully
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
 *                     totalReliefAmount:
 *                       type: number
 *                     eligibleDependents:
 *                       type: integer
 *                     reliefByRelationship:
 *                       type: object
 *                     totalMedicalExpenses:
 *                       type: number
 */
const getDependentReliefSummary = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  async (req, res) => {
    try {
      const userId = req.user.id;

      const summary = await DependentService.getDependentReliefSummary(userId);
      return apiResponse.success(res, 'Dependent relief summary retrieved successfully', summary);
    } catch (error) {
      console.error('Error in getDependentReliefSummary:', error);
      return apiResponse.error(res, 'Failed to retrieve dependent relief summary', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/dependent/eligible:
 *   get:
 *     summary: Get eligible dependents for tax relief
 *     tags: [Dependent]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Eligible dependents retrieved successfully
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
 *                     $ref: '#/components/schemas/Dependent'
 */
const getEligibleDependents = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  async (req, res) => {
    try {
      const userId = req.user.id;

      const dependents = await DependentService.getEligibleDependents(userId);
      return apiResponse.success(res, 'Eligible dependents retrieved successfully', dependents);
    } catch (error) {
      console.error('Error in getEligibleDependents:', error);
      return apiResponse.error(res, 'Failed to retrieve eligible dependents', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

module.exports = {
  getAllDependents,
  getDependentById,
  createDependent,
  updateDependent,
  deleteDependent,
  getDependentReliefSummary,
  getEligibleDependents
};