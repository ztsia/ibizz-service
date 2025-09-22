const { body, param, query, validationResult } = require('express-validator');
const SsmDocumentService = require('../services/ssmDocumentService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * SSM Document Controller
 * Handles all SSM document related operations
 */
class SsmDocumentController {
  /**
   * Get all SSM documents with pagination and filtering
   * @route GET /api/ssm-documents
   * @access Private
   */
  static async getAllSsmDocuments(req, res) {
    try {
      const { page = 1, limit = 10, clientId, ssmNumber, isImported } = req.query;
      
      const filters = {};
      if (clientId) filters.clientId = clientId;
      if (ssmNumber) filters.ssmNumber = { $regex: ssmNumber, $options: 'i' };
      if (isImported !== undefined) filters.isImported = isImported === 'true';
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };
      
      const result = await SsmDocumentService.getAllSsmDocuments(filters, options);
      
      return apiResponse.success(res, result, 'SSM documents retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get SSM document by ID
   * @route GET /api/ssm-documents/:id
   * @access Private
   */
  static async getSsmDocumentById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const ssmDocument = await SsmDocumentService.getSsmDocumentById(req.params.id);
      
      if (!ssmDocument) {
        return apiResponse.notFound(res, 'SSM document not found');
      }
      
      return apiResponse.success(res, ssmDocument, 'SSM document retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Create new SSM document
   * @route POST /api/ssm-documents
   * @access Private
   */
  static async createSsmDocument(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const ssmDocumentData = {
        ...req.body,
        createdBy: req.user.id
      };
      
      const ssmDocument = await SsmDocumentService.createSsmDocument(ssmDocumentData);
      
      return apiResponse.created(res, ssmDocument, 'SSM document created successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Update SSM document
   * @route PUT /api/ssm-documents/:id
   * @access Private
   */
  static async updateSsmDocument(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };
      
      const ssmDocument = await SsmDocumentService.updateSsmDocument(req.params.id, updateData);
      
      if (!ssmDocument) {
        return apiResponse.notFound(res, 'SSM document not found');
      }
      
      return apiResponse.success(res, ssmDocument, 'SSM document updated successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Delete SSM document
   * @route DELETE /api/ssm-documents/:id
   * @access Private
   */
  static async deleteSsmDocument(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const result = await SsmDocumentService.deleteSsmDocument(req.params.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'SSM document not found');
      }
      
      return apiResponse.success(res, null, 'SSM document deleted successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get SSM documents by client
   * @route GET /api/ssm-documents/client/:clientId
   * @access Private
   */
  static async getSsmDocumentsByClient(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const { page = 1, limit = 10 } = req.query;
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 }
      };
      
      const result = await SsmDocumentService.getSsmDocumentsByClient(req.params.clientId, options);
      
      return apiResponse.success(res, result, 'Client SSM documents retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Import SSM document data
   * @route POST /api/ssm-documents/:id/import
   * @access Private
   */
  static async importSsmDocument(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const result = await SsmDocumentService.importSsmDocument(req.params.id, req.body.ssmData);
      
      if (!result) {
        return apiResponse.notFound(res, 'SSM document not found');
      }
      
      return apiResponse.success(res, result, 'SSM document imported successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Validate SSM document
   * @route POST /api/ssm-documents/:id/validate
   * @access Private
   */
  static async validateSsmDocument(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationError(res, errors.array());
      }

      const result = await SsmDocumentService.validateSsmDocument(req.params.id);
      
      if (!result) {
        return apiResponse.notFound(res, 'SSM document not found');
      }
      
      return apiResponse.success(res, result, 'SSM document validation completed');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }

  /**
   * Get SSM document statistics
   * @route GET /api/ssm-documents/stats
   * @access Private
   */
  static async getSsmDocumentStats(req, res) {
    try {
      const { clientId, startDate, endDate } = req.query;
      
      const filters = {};
      if (clientId) filters.clientId = clientId;
      if (startDate && endDate) {
        filters.createdAt = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }
      
      const stats = await SsmDocumentService.getSsmDocumentStats(filters);
      
      return apiResponse.success(res, stats, 'SSM document statistics retrieved successfully');
    } catch (error) {
      return apiResponse.error(res, error.message);
    }
  }
}

// Validation middleware
SsmDocumentController.validateCreate = [
  body('clientId').isMongoId().withMessage('Valid client ID is required'),
  body('documentId').isMongoId().withMessage('Valid document ID is required'),
  body('ssmNumber').notEmpty().withMessage('SSM number is required'),
  body('companyName').notEmpty().withMessage('Company name is required'),
  body('ssmData').isObject().withMessage('SSM data must be an object'),
  body('ssmDate').isISO8601().withMessage('Valid SSM date is required')
];

SsmDocumentController.validateUpdate = [
  param('id').isMongoId().withMessage('Valid SSM document ID is required'),
  body('ssmNumber').optional().notEmpty().withMessage('SSM number cannot be empty'),
  body('companyName').optional().notEmpty().withMessage('Company name cannot be empty'),
  body('ssmData').optional().isObject().withMessage('SSM data must be an object'),
  body('ssmDate').optional().isISO8601().withMessage('Valid SSM date is required')
];

SsmDocumentController.validateId = [
  param('id').isMongoId().withMessage('Valid SSM document ID is required')
];

SsmDocumentController.validateClientId = [
  param('clientId').isMongoId().withMessage('Valid client ID is required')
];

module.exports = SsmDocumentController;