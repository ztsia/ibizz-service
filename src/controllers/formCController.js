const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const FormCService = require('../services/formCService');
const { apiResponse } = require('../utils/apiResponse');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     FormC:
 *       type: object
 *       required:
 *         - clientId
 *         - taxYear
 *         - companyName
 *         - registrationNumber
 *       properties:
 *         clientId:
 *           type: string
 *           description: Client ID associated with the Form C
 *         taxYear:
 *           type: number
 *           description: Tax year for the Form C
 *         companyName:
 *           type: string
 *           description: Name of the company
 *         registrationNumber:
 *           type: string
 *           description: Company registration number
 *         businessAddress:
 *           type: object
 *           description: Business address details
 *         principalActivities:
 *           type: string
 *           description: Principal business activities
 *         accountingPeriod:
 *           type: object
 *           properties:
 *             startDate:
 *               type: string
 *               format: date
 *             endDate:
 *               type: string
 *               format: date
 *           description: Accounting period
 *         financialData:
 *           type: object
 *           description: Financial data for Form C
 *         taxComputations:
 *           type: object
 *           description: Tax computation details
 *         status:
 *           type: string
 *           enum: [draft, submitted, approved, rejected]
 *           description: Form C status
 *         submissionDate:
 *           type: string
 *           format: date-time
 *           description: Date when form was submitted
 *         approvalDate:
 *           type: string
 *           format: date-time
 *           description: Date when form was approved
 *         metadata:
 *           type: object
 *           description: Additional form metadata
 */

/**
 * @swagger
 * /api/form-c:
 *   get:
 *     summary: Get Form C records with filtering and pagination
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: clientId
 *         schema:
 *           type: string
 *         description: Filter by client ID
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: number
 *         description: Filter by tax year
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, submitted, approved, rejected]
 *         description: Filter by status
 *       - in: query
 *         name: companyName
 *         schema:
 *           type: string
 *         description: Filter by company name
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
 *         description: Form C records retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', 
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    query('clientId').optional().isMongoId().withMessage('Invalid client ID'),
    query('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
    query('status').optional().isIn(['draft', 'submitted', 'approved', 'rejected']).withMessage('Invalid status'),
    query('companyName').optional().isString().withMessage('Company name must be a string'),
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
        clientId: req.query.clientId,
        taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
        status: req.query.status,
        companyName: req.query.companyName
      };

      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 10
      };

      const result = await FormCService.getFormCRecords(
        filters, 
        pagination, 
        req.user.role, 
        req.user.id
      );

      apiResponse(res, 200, 'Form C records retrieved successfully', result);
    } catch (error) {
      console.error('Error getting Form C records:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}:
 *   get:
 *     summary: Get Form C by ID
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     responses:
 *       200:
 *         description: Form C retrieved successfully
 *       404:
 *         description: Form C not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid Form C ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const formC = await FormCService.getFormCById(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Form C retrieved successfully', formC);
    } catch (error) {
      console.error('Error getting Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c:
 *   post:
 *     summary: Create a new Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - clientId
 *               - taxYear
 *               - companyName
 *               - registrationNumber
 *             properties:
 *               clientId:
 *                 type: string
 *                 description: Client ID associated with the Form C
 *               taxYear:
 *                 type: number
 *                 description: Tax year for the Form C
 *               companyName:
 *                 type: string
 *                 description: Name of the company
 *               registrationNumber:
 *                 type: string
 *                 description: Company registration number
 *               businessAddress:
 *                 type: object
 *                 description: Business address details
 *               principalActivities:
 *                 type: string
 *                 description: Principal business activities
 *               accountingPeriod:
 *                 type: object
 *                 properties:
 *                   startDate:
 *                     type: string
 *                     format: date
 *                   endDate:
 *                     type: string
 *                     format: date
 *                 description: Accounting period
 *               financialData:
 *                 type: object
 *                 description: Financial data for Form C
 *               taxComputations:
 *                 type: object
 *                 description: Tax computation details
 *               metadata:
 *                 type: object
 *                 description: Additional form metadata
 *     responses:
 *       201:
 *         description: Form C created successfully
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    body('clientId').isMongoId().withMessage('Invalid client ID'),
    body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
    body('companyName').isString().notEmpty().withMessage('Company name is required'),
    body('registrationNumber').isString().notEmpty().withMessage('Registration number is required'),
    body('businessAddress').optional().isObject().withMessage('Business address must be an object'),
    body('principalActivities').optional().isString().withMessage('Principal activities must be a string'),
    body('accountingPeriod').optional().isObject().withMessage('Accounting period must be an object'),
    body('financialData').optional().isObject().withMessage('Financial data must be an object'),
    body('taxComputations').optional().isObject().withMessage('Tax computations must be an object'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const formC = await FormCService.createFormC(
        req.body,
        req.user.id
      );

      apiResponse(res, 201, 'Form C created successfully', formC);
    } catch (error) {
      console.error('Error creating Form C:', error);
      if (error.message === 'CLIENT_NOT_FOUND') {
        return apiResponse(res, 404, 'Client not found');
      }
      if (error.message === 'FORM_C_ALREADY_EXISTS') {
        return apiResponse(res, 409, 'Form C already exists for this client and tax year');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}:
 *   put:
 *     summary: Update Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               companyName:
 *                 type: string
 *                 description: Name of the company
 *               registrationNumber:
 *                 type: string
 *                 description: Company registration number
 *               businessAddress:
 *                 type: object
 *                 description: Business address details
 *               principalActivities:
 *                 type: string
 *                 description: Principal business activities
 *               accountingPeriod:
 *                 type: object
 *                 description: Accounting period
 *               financialData:
 *                 type: object
 *                 description: Financial data for Form C
 *               taxComputations:
 *                 type: object
 *                 description: Tax computation details
 *               metadata:
 *                 type: object
 *                 description: Additional form metadata
 *     responses:
 *       200:
 *         description: Form C updated successfully
 *       404:
 *         description: Form C not found
 *       400:
 *         description: Validation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.put('/:id',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid Form C ID'),
    body('companyName').optional().isString().withMessage('Company name must be a string'),
    body('registrationNumber').optional().isString().withMessage('Registration number must be a string'),
    body('businessAddress').optional().isObject().withMessage('Business address must be an object'),
    body('principalActivities').optional().isString().withMessage('Principal activities must be a string'),
    body('accountingPeriod').optional().isObject().withMessage('Accounting period must be an object'),
    body('financialData').optional().isObject().withMessage('Financial data must be an object'),
    body('taxComputations').optional().isObject().withMessage('Tax computations must be an object'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const formC = await FormCService.updateFormC(
        req.params.id,
        req.body,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Form C updated successfully', formC);
    } catch (error) {
      console.error('Error updating Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      if (error.message === 'FORM_C_ALREADY_SUBMITTED') {
        return apiResponse(res, 400, 'Cannot update submitted Form C');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}:
 *   delete:
 *     summary: Delete Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     responses:
 *       200:
 *         description: Form C deleted successfully
 *       404:
 *         description: Form C not found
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
    param('id').isMongoId().withMessage('Invalid Form C ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      await FormCService.deleteFormC(
        req.params.id,
        req.user.role
      );

      apiResponse(res, 200, 'Form C deleted successfully');
    } catch (error) {
      console.error('Error deleting Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      if (error.message === 'FORM_C_CANNOT_DELETE') {
        return apiResponse(res, 400, 'Cannot delete submitted Form C');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}/submit:
 *   post:
 *     summary: Submit Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     responses:
 *       200:
 *         description: Form C submitted successfully
 *       404:
 *         description: Form C not found
 *       400:
 *         description: Form C cannot be submitted
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/submit',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid Form C ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const formC = await FormCService.submitFormC(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Form C submitted successfully', formC);
    } catch (error) {
      console.error('Error submitting Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      if (error.message === 'FORM_C_ALREADY_SUBMITTED') {
        return apiResponse(res, 400, 'Form C is already submitted');
      }
      if (error.message === 'FORM_C_VALIDATION_FAILED') {
        return apiResponse(res, 400, 'Form C validation failed');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}/approve:
 *   post:
 *     summary: Approve Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               approvalNotes:
 *                 type: string
 *                 description: Approval notes
 *     responses:
 *       200:
 *         description: Form C approved successfully
 *       404:
 *         description: Form C not found
 *       400:
 *         description: Form C cannot be approved
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.post('/:id/approve',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid Form C ID'),
    body('approvalNotes').optional().isString().withMessage('Approval notes must be a string')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const formC = await FormCService.approveFormC(
        req.params.id,
        req.body.approvalNotes,
        req.user.id
      );

      apiResponse(res, 200, 'Form C approved successfully', formC);
    } catch (error) {
      console.error('Error approving Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      if (error.message === 'FORM_C_NOT_SUBMITTED') {
        return apiResponse(res, 400, 'Form C must be submitted before approval');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}/reject:
 *   post:
 *     summary: Reject Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - rejectionReason
 *             properties:
 *               rejectionReason:
 *                 type: string
 *                 description: Reason for rejection
 *     responses:
 *       200:
 *         description: Form C rejected successfully
 *       404:
 *         description: Form C not found
 *       400:
 *         description: Form C cannot be rejected
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 *       500:
 *         description: Internal server error
 */
router.post('/:id/reject',
  authenticateToken,
  authorizeRoles(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid Form C ID'),
    body('rejectionReason').isString().notEmpty().withMessage('Rejection reason is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const formC = await FormCService.rejectFormC(
        req.params.id,
        req.body.rejectionReason,
        req.user.id
      );

      apiResponse(res, 200, 'Form C rejected successfully', formC);
    } catch (error) {
      console.error('Error rejecting Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      if (error.message === 'FORM_C_NOT_SUBMITTED') {
        return apiResponse(res, 400, 'Form C must be submitted before rejection');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/{id}/calculate:
 *   post:
 *     summary: Calculate tax for Form C
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form C ID
 *     responses:
 *       200:
 *         description: Tax calculation completed successfully
 *       404:
 *         description: Form C not found
 *       400:
 *         description: Calculation failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/:id/calculate',
  authenticateToken,
  authorizeRoles(['admin', 'tax_preparer']),
  [
    param('id').isMongoId().withMessage('Invalid Form C ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const calculationResult = await FormCService.calculateTaxForFormC(
        req.params.id,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Tax calculation completed successfully', calculationResult);
    } catch (error) {
      console.error('Error calculating tax for Form C:', error);
      if (error.message === 'FORM_C_NOT_FOUND') {
        return apiResponse(res, 404, 'Form C not found');
      }
      if (error.message === 'INSUFFICIENT_FINANCIAL_DATA') {
        return apiResponse(res, 400, 'Insufficient financial data for calculation');
      }
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

/**
 * @swagger
 * /api/form-c/statistics:
 *   get:
 *     summary: Get Form C statistics
 *     tags: [Form C]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: taxYear
 *         schema:
 *           type: number
 *         description: Filter by tax year
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, submitted, approved, rejected]
 *         description: Filter by status
 *       - in: query
 *         name: dateRange[start]
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for filtering
 *       - in: query
 *         name: dateRange[end]
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for filtering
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
    query('taxYear').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
    query('status').optional().isIn(['draft', 'submitted', 'approved', 'rejected']).withMessage('Invalid status'),
    query('dateRange[start]').optional().isISO8601().withMessage('Invalid start date'),
    query('dateRange[end]').optional().isISO8601().withMessage('Invalid end date')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse(res, 400, 'Validation failed', null, errors.array());
      }

      const filters = {
        taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
        status: req.query.status,
        dateRange: {
          start: req.query['dateRange[start]'],
          end: req.query['dateRange[end]']
        }
      };

      const statistics = await FormCService.getFormCStatistics(
        filters,
        req.user.role,
        req.user.id
      );

      apiResponse(res, 200, 'Statistics retrieved successfully', statistics);
    } catch (error) {
      console.error('Error getting Form C statistics:', error);
      apiResponse(res, 500, 'Internal server error');
    }
  }
);

module.exports = router;