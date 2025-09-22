const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const TaxFormService = require('../services/taxFormService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     TaxForm:
 *       type: object
 *       required:
 *         - formCode
 *         - formName
 *         - formType
 *         - taxYear
 *         - isActive
 *       properties:
 *         formCode:
 *           type: string
 *           description: Unique form code (e.g., BE, B, C, P, etc.)
 *         formName:
 *           type: string
 *           description: Full name of the tax form
 *         formType:
 *           type: string
 *           enum: [individual, company, partnership, trust, other]
 *           description: Type of tax form
 *         taxYear:
 *           type: number
 *           description: Tax year for which the form is applicable
 *         description:
 *           type: string
 *           description: Description of the tax form
 *         formStructure:
 *           type: object
 *           description: JSON structure defining form fields and sections
 *         validationRules:
 *           type: object
 *           description: Validation rules for form fields
 *         calculationRules:
 *           type: object
 *           description: Calculation rules for computed fields
 *         isActive:
 *           type: boolean
 *           description: Whether the form is currently active
 *         effectiveDate:
 *           type: string
 *           format: date
 *           description: Date when the form becomes effective
 *         expiryDate:
 *           type: string
 *           format: date
 *           description: Date when the form expires
 *         version:
 *           type: string
 *           description: Version of the tax form
 *         metadata:
 *           type: object
 *           description: Additional form metadata
 */

/**
 * @swagger
 * /api/tax-forms:
 *   get:
 *     summary: Get tax forms with filtering and pagination
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: formCode
 *         schema:
 *           type: string
 *         description: Filter by form code
 *       - in: query
 *         name: formType
 *         schema:
 *           type: string
 *           enum: [individual, company, partnership, trust, other]
 *         description: Filter by form type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: number
 *         description: Filter by tax year
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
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
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Tax forms retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('formCode').optional().isString().withMessage('Form code must be a string'),
    query('formType').optional().isIn(['individual', 'company', 'partnership', 'trust', 'other']).withMessage('Invalid form type'),
    query('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
    query('isActive').optional().isBoolean().withMessage('Is active must be a boolean'),
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        formCode: req.query.formCode,
        formType: req.query.formType,
        taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
        isActive: req.query.isActive
      };

      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 10
      };

      const result = await TaxFormService.getTaxForms(
        filters, 
        pagination, 
        req.user.role, 
        req.user.id
      );

      apiResponse(res, 200, 'Tax forms retrieved successfully', result);
    } catch (error) {
      console.error('Error getting tax forms:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/{id}:
 *   get:
 *     summary: Get tax form by ID
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     responses:
 *       200:
 *         description: Tax form retrieved successfully
 *       404:
 *         description: Tax form not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid tax form ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const taxForm = await TaxFormService.getTaxFormById(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Tax form retrieved successfully', taxForm);
    } catch (error) {
      console.error('Error getting tax form:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms:
 *   post:
 *     summary: Create a new tax form
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - formCode
 *               - formName
 *               - formType
 *               - taxYear
 *             properties:
 *               formCode:
 *                 type: string
 *                 description: Unique form code
 *               formName:
 *                 type: string
 *                 description: Full name of the tax form
 *               formType:
 *                 type: string
 *                 enum: [individual, company, partnership, trust, other]
 *                 description: Type of tax form
 *               taxYear:
 *                 type: number
 *                 description: Tax year for which the form is applicable
 *               description:
 *                 type: string
 *                 description: Description of the tax form
 *               formStructure:
 *                 type: object
 *                 description: JSON structure defining form fields and sections
 *               validationRules:
 *                 type: object
 *                 description: Validation rules for form fields
 *               calculationRules:
 *                 type: object
 *                 description: Calculation rules for computed fields
 *               isActive:
 *                 type: boolean
 *                 description: Whether the form is currently active
 *               effectiveDate:
 *                 type: string
 *                 format: date
 *                 description: Date when the form becomes effective
 *               expiryDate:
 *                 type: string
 *                 format: date
 *                 description: Date when the form expires
 *               version:
 *                 type: string
 *                 description: Version of the tax form
 *               metadata:
 *                 type: object
 *                 description: Additional form metadata
 *     responses:
 *       201:
 *         description: Tax form created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.post('/',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    body('formCode').isString().notEmpty().withMessage('Form code is required'),
    body('formName').isString().notEmpty().withMessage('Form name is required'),
    body('formType').isIn(['individual', 'company', 'partnership', 'trust', 'other']).withMessage('Invalid form type'),
    body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
    body('description').optional().isString().withMessage('Description must be a string'),
    body('formStructure').optional().isObject().withMessage('Form structure must be an object'),
    body('validationRules').optional().isObject().withMessage('Validation rules must be an object'),
    body('calculationRules').optional().isObject().withMessage('Calculation rules must be an object'),
    body('isActive').optional().isBoolean().withMessage('Is active must be a boolean'),
    body('effectiveDate').optional().isISO8601().withMessage('Invalid effective date'),
    body('expiryDate').optional().isISO8601().withMessage('Invalid expiry date'),
    body('version').optional().isString().withMessage('Version must be a string'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const taxForm = await TaxFormService.createTaxForm(
        req.body,
        req.user.id
      );

      apiResponse(res, 201, 'Tax form created successfully', taxForm);
    } catch (error) {
      console.error('Error creating tax form:', error);
      if (error.message === 'TAX_FORM_CODE_EXISTS') {
        return apiResponse(res, 409, 'Tax form with this code already exists for the tax year');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/{id}:
 *   put:
 *     summary: Update tax form
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               formName:
 *                 type: string
 *                 description: Full name of the tax form
 *               description:
 *                 type: string
 *                 description: Description of the tax form
 *               formStructure:
 *                 type: object
 *                 description: JSON structure defining form fields and sections
 *               validationRules:
 *                 type: object
 *                 description: Validation rules for form fields
 *               calculationRules:
 *                 type: object
 *                 description: Calculation rules for computed fields
 *               isActive:
 *                 type: boolean
 *                 description: Whether the form is currently active
 *               effectiveDate:
 *                 type: string
 *                 format: date
 *                 description: Date when the form becomes effective
 *               expiryDate:
 *                 type: string
 *                 format: date
 *                 description: Date when the form expires
 *               version:
 *                 type: string
 *                 description: Version of the tax form
 *               metadata:
 *                 type: object
 *                 description: Additional form metadata
 *     responses:
 *       200:
 *         description: Tax form updated successfully
 *       404:
 *         description: Tax form not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.put('/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid tax form ID'),
    body('formName').optional().isString().withMessage('Form name must be a string'),
    body('description').optional().isString().withMessage('Description must be a string'),
    body('formStructure').optional().isObject().withMessage('Form structure must be an object'),
    body('validationRules').optional().isObject().withMessage('Validation rules must be an object'),
    body('calculationRules').optional().isObject().withMessage('Calculation rules must be an object'),
    body('isActive').optional().isBoolean().withMessage('Is active must be a boolean'),
    body('effectiveDate').optional().isISO8601().withMessage('Invalid effective date'),
    body('expiryDate').optional().isISO8601().withMessage('Invalid expiry date'),
    body('version').optional().isString().withMessage('Version must be a string'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const taxForm = await TaxFormService.updateTaxForm(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Tax form updated successfully', taxForm);
    } catch (error) {
      console.error('Error updating tax form:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/{id}:
 *   delete:
 *     summary: Delete tax form
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     responses:
 *       200:
 *         description: Tax form deleted successfully
 *       404:
 *         description: Tax form not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.delete('/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid tax form ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      await TaxFormService.deleteTaxForm(
        req.params.id,
        req.user.role
      );

      apiResponse(res, 200, 'Tax form deleted successfully');
    } catch (error) {
      console.error('Error deleting tax form:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      if (error.message === 'TAX_FORM_IN_USE') {
        return apiResponse(res, 400, 'Cannot delete tax form that is currently in use');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/code/{formCode}:
 *   get:
 *     summary: Get tax form by form code and tax year
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: formCode
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form code
 *       - in: query
 *         name: taxYear
 *         required: true
 *         schema:
 *           type: number
 *         description: Tax year
 *     responses:
 *       200:
 *         description: Tax form retrieved successfully
 *       404:
 *         description: Tax form not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/code/:formCode',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('formCode').isString().notEmpty().withMessage('Form code is required'),
    query('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const taxForm = await TaxFormService.getTaxFormByCode(
        req.params.formCode,
        parseInt(req.query.taxYear),
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Tax form retrieved successfully', taxForm);
    } catch (error) {
      console.error('Error getting tax form by code:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/{id}/activate:
 *   post:
 *     summary: Activate tax form
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     responses:
 *       200:
 *         description: Tax form activated successfully
 *       404:
 *         description: Tax form not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.post('/:id/activate',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid tax form ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const taxForm = await TaxFormService.activateTaxForm(
        req.params.id,
        req.user.id
      );

      apiResponse(res, 200, 'Tax form activated successfully', taxForm);
    } catch (error) {
      console.error('Error activating tax form:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/{id}/deactivate:
 *   post:
 *     summary: Deactivate tax form
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     responses:
 *       200:
 *         description: Tax form deactivated successfully
 *       404:
 *         description: Tax form not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.post('/:id/deactivate',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid tax form ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const taxForm = await TaxFormService.deactivateTaxForm(
        req.params.id,
        req.user.id
      );

      apiResponse(res, 200, 'Tax form deactivated successfully', taxForm);
    } catch (error) {
      console.error('Error deactivating tax form:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/{id}/validate:
 *   post:
 *     summary: Validate tax form structure
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax form ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - formData
 *             properties:
 *               formData:
 *                 type: object
 *                 description: Form data to validate
 *     responses:
 *       200:
 *         description: Form validation completed
 *       404:
 *         description: Tax form not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/validate',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid tax form ID'),
    body('formData').isObject().withMessage('Form data must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const validationResult = await TaxFormService.validateTaxFormData(
        req.params.id,
        req.body.formData,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Form validation completed', validationResult);
    } catch (error) {
      console.error('Error validating tax form data:', error);
      if (error.message === 'TAX_FORM_NOT_FOUND') {
        return apiResponse(res, 404, 'Tax form not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/tax-forms/statistics:
 *   get:
 *     summary: Get tax form statistics
 *     tags: [Tax Forms]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: formType
 *         schema:
 *           type: string
 *           enum: [individual, company, partnership, trust, other]
 *         description: Filter by form type
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: number
 *         description: Filter by tax year
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/statistics',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('formType').optional().isIn(['individual', 'company', 'partnership', 'trust', 'other']).withMessage('Invalid form type'),
    query('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
    query('isActive').optional().isBoolean().withMessage('Is active must be a boolean')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        formType: req.query.formType,
        taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
        isActive: req.query.isActive
      };

      const statistics = await TaxFormService.getTaxFormStatistics(
        filters,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Statistics retrieved successfully', statistics);
    } catch (error) {
      console.error('Error getting tax form statistics:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

module.exports = router;