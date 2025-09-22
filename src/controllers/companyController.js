const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const CompanyService = require('../services/companyService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/authorization');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * @swagger
 * components:
 *   schemas:
 *     Company:
 *       type: object
 *       required:
 *         - userId
 *         - name
 *         - registrationNumber
 *         - incorporationDate
 *         - businessType
 *       properties:
 *         _id:
 *           type: string
 *           description: Unique identifier for the company record
 *         userId:
 *           type: string
 *           description: ID of the user who owns this company
 *         name:
 *           type: string
 *           description: Company name
 *         registrationNumber:
 *           type: string
 *           description: Company registration number
 *         incorporationDate:
 *           type: string
 *           format: date
 *           description: Date of incorporation
 *         businessType:
 *           type: string
 *           enum: [private_limited, public_limited, sole_proprietorship, partnership, llp, other]
 *           description: Type of business entity
 *         industry:
 *           type: string
 *           description: Industry sector
 *         address:
 *           type: object
 *           properties:
 *             street:
 *               type: string
 *             city:
 *               type: string
 *             state:
 *               type: string
 *             postalCode:
 *               type: string
 *             country:
 *               type: string
 *               default: Malaysia
 *         contactInfo:
 *           type: object
 *           properties:
 *             phone:
 *               type: string
 *             email:
 *               type: string
 *             website:
 *               type: string
 *         authorizedCapital:
 *           type: number
 *           description: Authorized share capital
 *         paidUpCapital:
 *           type: number
 *           description: Paid-up share capital
 *         numberOfShares:
 *           type: number
 *           description: Total number of shares
 *         shareValue:
 *           type: number
 *           description: Nominal value per share
 *         taxIdentificationNumber:
 *           type: string
 *           description: Tax identification number
 *         gstRegistrationNumber:
 *           type: string
 *           description: GST registration number
 *         isActive:
 *           type: boolean
 *           default: true
 *           description: Whether the company is currently active
 *         directors:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               icNumber:
 *                 type: string
 *               appointmentDate:
 *                 type: string
 *                 format: date
 *               isActive:
 *                 type: boolean
 *         shareholders:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               icNumber:
 *                 type: string
 *               shares:
 *                 type: number
 *               percentage:
 *                 type: number
 *         documents:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of document IDs related to this company
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/company:
 *   get:
 *     summary: Get all company records for authenticated user
 *     tags: [Company]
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
 *         name: businessType
 *         schema:
 *           type: string
 *           enum: [private_limited, public_limited, sole_proprietorship, partnership, llp, other]
 *         description: Filter by business type
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *       - in: query
 *         name: industry
 *         schema:
 *           type: string
 *         description: Filter by industry
 *     responses:
 *       200:
 *         description: Company records retrieved successfully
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
 *                     $ref: '#/components/schemas/Company'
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
const getAllCompanies = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('businessType').optional().isIn(['private_limited', 'public_limited', 'sole_proprietorship', 'partnership', 'llp', 'other']).withMessage('Invalid business type'),
    query('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    query('industry').optional().isString().withMessage('Industry must be a string')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { page = 1, limit = 10, businessType, isActive, industry } = req.query;
      const userId = req.user.id;
      
      const filters = { userId };
      if (businessType) filters.businessType = businessType;
      if (isActive !== undefined) filters.isActive = isActive === 'true';
      if (industry) filters.industry = new RegExp(industry, 'i');

      const result = await CompanyService.getAllCompanies(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      });

      return apiResponse.success(res, 'Company records retrieved successfully', result.data, result.pagination);
    } catch (error) {
      console.error('Error in getAllCompanies:', error);
      return apiResponse.error(res, 'Failed to retrieve company records', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/company/{id}:
 *   get:
 *     summary: Get company record by ID
 *     tags: [Company]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Company record ID
 *     responses:
 *       200:
 *         description: Company record retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Company'
 *       404:
 *         description: Company record not found
 */
const getCompanyById = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid company ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const company = await CompanyService.getCompanyById(id, userId);
      if (!company) {
        return apiResponse.notFound(res, 'Company record not found');
      }

      return apiResponse.success(res, 'Company record retrieved successfully', company);
    } catch (error) {
      console.error('Error in getCompanyById:', error);
      return apiResponse.error(res, 'Failed to retrieve company record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/company:
 *   post:
 *     summary: Create a new company record
 *     tags: [Company]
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
 *               - registrationNumber
 *               - incorporationDate
 *               - businessType
 *             properties:
 *               name:
 *                 type: string
 *               registrationNumber:
 *                 type: string
 *               incorporationDate:
 *                 type: string
 *                 format: date
 *               businessType:
 *                 type: string
 *                 enum: [private_limited, public_limited, sole_proprietorship, partnership, llp, other]
 *               industry:
 *                 type: string
 *               address:
 *                 type: object
 *               contactInfo:
 *                 type: object
 *               authorizedCapital:
 *                 type: number
 *                 minimum: 0
 *               paidUpCapital:
 *                 type: number
 *                 minimum: 0
 *               numberOfShares:
 *                 type: number
 *                 minimum: 1
 *               shareValue:
 *                 type: number
 *                 minimum: 0
 *               taxIdentificationNumber:
 *                 type: string
 *               gstRegistrationNumber:
 *                 type: string
 *               directors:
 *                 type: array
 *               shareholders:
 *                 type: array
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Company record created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Company'
 */
const createCompany = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    body('name').notEmpty().withMessage('Company name is required'),
    body('registrationNumber').notEmpty().withMessage('Registration number is required'),
    body('incorporationDate').isISO8601().withMessage('Incorporation date must be a valid date'),
    body('businessType').isIn(['private_limited', 'public_limited', 'sole_proprietorship', 'partnership', 'llp', 'other']).withMessage('Invalid business type'),
    body('industry').optional().isString().withMessage('Industry must be a string'),
    body('address').optional().isObject().withMessage('Address must be an object'),
    body('contactInfo').optional().isObject().withMessage('Contact info must be an object'),
    body('authorizedCapital').optional().isFloat({ min: 0 }).withMessage('Authorized capital must be a positive number'),
    body('paidUpCapital').optional().isFloat({ min: 0 }).withMessage('Paid-up capital must be a positive number'),
    body('numberOfShares').optional().isInt({ min: 1 }).withMessage('Number of shares must be a positive integer'),
    body('shareValue').optional().isFloat({ min: 0 }).withMessage('Share value must be a positive number'),
    body('taxIdentificationNumber').optional().isString().withMessage('Tax identification number must be a string'),
    body('gstRegistrationNumber').optional().isString().withMessage('GST registration number must be a string'),
    body('directors').optional().isArray().withMessage('Directors must be an array'),
    body('shareholders').optional().isArray().withMessage('Shareholders must be an array'),
    body('documents').optional().isArray().withMessage('Documents must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const companyData = {
        ...req.body,
        userId: req.user.id
      };

      const company = await CompanyService.createCompany(companyData);
      return apiResponse.created(res, 'Company record created successfully', company);
    } catch (error) {
      console.error('Error in createCompany:', error);
      return apiResponse.error(res, 'Failed to create company record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/company/{id}:
 *   put:
 *     summary: Update company record
 *     tags: [Company]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Company record ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               registrationNumber:
 *                 type: string
 *               incorporationDate:
 *                 type: string
 *                 format: date
 *               businessType:
 *                 type: string
 *                 enum: [private_limited, public_limited, sole_proprietorship, partnership, llp, other]
 *               industry:
 *                 type: string
 *               address:
 *                 type: object
 *               contactInfo:
 *                 type: object
 *               authorizedCapital:
 *                 type: number
 *                 minimum: 0
 *               paidUpCapital:
 *                 type: number
 *                 minimum: 0
 *               numberOfShares:
 *                 type: number
 *                 minimum: 1
 *               shareValue:
 *                 type: number
 *                 minimum: 0
 *               taxIdentificationNumber:
 *                 type: string
 *               gstRegistrationNumber:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *               directors:
 *                 type: array
 *               shareholders:
 *                 type: array
 *               documents:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Company record updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Company'
 *       404:
 *         description: Company record not found
 */
const updateCompany = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid company ID'),
    body('name').optional().notEmpty().withMessage('Company name cannot be empty'),
    body('registrationNumber').optional().notEmpty().withMessage('Registration number cannot be empty'),
    body('incorporationDate').optional().isISO8601().withMessage('Incorporation date must be a valid date'),
    body('businessType').optional().isIn(['private_limited', 'public_limited', 'sole_proprietorship', 'partnership', 'llp', 'other']).withMessage('Invalid business type'),
    body('industry').optional().isString().withMessage('Industry must be a string'),
    body('address').optional().isObject().withMessage('Address must be an object'),
    body('contactInfo').optional().isObject().withMessage('Contact info must be an object'),
    body('authorizedCapital').optional().isFloat({ min: 0 }).withMessage('Authorized capital must be a positive number'),
    body('paidUpCapital').optional().isFloat({ min: 0 }).withMessage('Paid-up capital must be a positive number'),
    body('numberOfShares').optional().isInt({ min: 1 }).withMessage('Number of shares must be a positive integer'),
    body('shareValue').optional().isFloat({ min: 0 }).withMessage('Share value must be a positive number'),
    body('taxIdentificationNumber').optional().isString().withMessage('Tax identification number must be a string'),
    body('gstRegistrationNumber').optional().isString().withMessage('GST registration number must be a string'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    body('directors').optional().isArray().withMessage('Directors must be an array'),
    body('shareholders').optional().isArray().withMessage('Shareholders must be an array'),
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

      const company = await CompanyService.updateCompany(id, updateData, userId);
      if (!company) {
        return apiResponse.notFound(res, 'Company record not found');
      }

      return apiResponse.success(res, 'Company record updated successfully', company);
    } catch (error) {
      console.error('Error in updateCompany:', error);
      return apiResponse.error(res, 'Failed to update company record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/company/{id}:
 *   delete:
 *     summary: Delete company record
 *     tags: [Company]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Company record ID
 *     responses:
 *       200:
 *         description: Company record deleted successfully
 *       404:
 *         description: Company record not found
 */
const deleteCompany = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid company ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const deleted = await CompanyService.deleteCompany(id, userId);
      if (!deleted) {
        return apiResponse.notFound(res, 'Company record not found');
      }

      return apiResponse.success(res, 'Company record deleted successfully');
    } catch (error) {
      console.error('Error in deleteCompany:', error);
      return apiResponse.error(res, 'Failed to delete company record', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/company/{id}/directors:
 *   get:
 *     summary: Get company directors
 *     tags: [Company]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Company record ID
 *     responses:
 *       200:
 *         description: Company directors retrieved successfully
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
 *                     type: object
 */
const getCompanyDirectors = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid company ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const directors = await CompanyService.getCompanyDirectors(id, userId);
      if (!directors) {
        return apiResponse.notFound(res, 'Company record not found');
      }

      return apiResponse.success(res, 'Company directors retrieved successfully', directors);
    } catch (error) {
      console.error('Error in getCompanyDirectors:', error);
      return apiResponse.error(res, 'Failed to retrieve company directors', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

/**
 * @swagger
 * /api/company/{id}/shareholders:
 *   get:
 *     summary: Get company shareholders
 *     tags: [Company]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Company record ID
 *     responses:
 *       200:
 *         description: Company shareholders retrieved successfully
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
 *                     type: object
 */
const getCompanyShareholders = [
  authenticateToken,
  authorizeRoles(['user', 'admin']),
  [
    param('id').isMongoId().withMessage('Invalid company ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const userId = req.user.id;

      const shareholders = await CompanyService.getCompanyShareholders(id, userId);
      if (!shareholders) {
        return apiResponse.notFound(res, 'Company record not found');
      }

      return apiResponse.success(res, 'Company shareholders retrieved successfully', shareholders);
    } catch (error) {
      console.error('Error in getCompanyShareholders:', error);
      return apiResponse.error(res, 'Failed to retrieve company shareholders', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }
  }
];

module.exports = {
  getAllCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  deleteCompany,
  getCompanyDirectors,
  getCompanyShareholders
};