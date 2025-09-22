const LlpService = require('../services/llpService');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { body, param, query, validationResult } = require('express-validator');

/**
 * LLP Controller
 * Handles HTTP requests for LLP (Limited Liability Partnership) operations
 */
class LlpController {
  /**
   * Get all LLPs with pagination and filtering
   * @route GET /api/llps
   */
  static async getAllLlps(req, res) {
    try {
      const { page = 1, limit = 10, search, clientId, isActive } = req.query;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        search,
        clientId,
        isActive: isActive !== undefined ? isActive === 'true' : undefined
      };
      
      const result = await LlpService.getAllLlps(options);
      
      return successResponse(res, result, 'LLPs retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get LLP by ID
   * @route GET /api/llps/:id
   */
  static async getLlpById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const llp = await LlpService.getLlpById(id);
      
      if (!llp) {
        return errorResponse(res, 'LLP not found', 404);
      }
      
      return successResponse(res, llp, 'LLP retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Create new LLP
   * @route POST /api/llps
   */
  static async createLlp(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const llpData = req.body;
      const newLlp = await LlpService.createLlp(llpData);
      
      return successResponse(res, newLlp, 'LLP created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Update LLP
   * @route PUT /api/llps/:id
   */
  static async updateLlp(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const updateData = req.body;
      
      const updatedLlp = await LlpService.updateLlp(id, updateData);
      
      if (!updatedLlp) {
        return errorResponse(res, 'LLP not found', 404);
      }
      
      return successResponse(res, updatedLlp, 'LLP updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Delete LLP
   * @route DELETE /api/llps/:id
   */
  static async deleteLlp(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const deleted = await LlpService.deleteLlp(id);
      
      if (!deleted) {
        return errorResponse(res, 'LLP not found', 404);
      }
      
      return successResponse(res, null, 'LLP deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get LLPs by client
   * @route GET /api/llps/client/:clientId
   */
  static async getLlpsByClient(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { clientId } = req.params;
      const { page = 1, limit = 10 } = req.query;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit)
      };
      
      const result = await LlpService.getLlpsByClient(clientId, options);
      
      return successResponse(res, result, 'Client LLPs retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get LLP statistics
   * @route GET /api/llps/stats
   */
  static async getLlpStats(req, res) {
    try {
      const stats = await LlpService.getLlpStats();
      
      return successResponse(res, stats, 'LLP statistics retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Search LLPs
   * @route GET /api/llps/search
   */
  static async searchLlps(req, res) {
    try {
      const { q, page = 1, limit = 10 } = req.query;
      
      if (!q) {
        return errorResponse(res, 'Search query is required', 400);
      }
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit)
      };
      
      const result = await LlpService.searchLlps(q, options);
      
      return successResponse(res, result, 'LLP search completed successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
}

/**
 * Validation rules for LLP operations
 */
LlpController.validationRules = {
  createLlp: [
    body('clientId').isMongoId().withMessage('Valid client ID is required'),
    body('llpName').notEmpty().withMessage('LLP name is required'),
    body('registrationNumber').notEmpty().withMessage('Registration number is required'),
    body('establishmentDate').isISO8601().withMessage('Valid establishment date is required')
  ],
  
  updateLlp: [
    param('id').isMongoId().withMessage('Valid LLP ID is required'),
    body('llpName').optional().notEmpty().withMessage('LLP name cannot be empty'),
    body('registrationNumber').optional().notEmpty().withMessage('Registration number cannot be empty'),
    body('establishmentDate').optional().isISO8601().withMessage('Valid establishment date is required')
  ],
  
  getLlpById: [
    param('id').isMongoId().withMessage('Valid LLP ID is required')
  ],
  
  deleteLlp: [
    param('id').isMongoId().withMessage('Valid LLP ID is required')
  ],
  
  getLlpsByClient: [
    param('clientId').isMongoId().withMessage('Valid client ID is required')
  ]
};

module.exports = LlpController;