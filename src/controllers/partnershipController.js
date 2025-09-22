const PartnershipService = require('../services/partnershipService');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { body, param, query, validationResult } = require('express-validator');

/**
 * Partnership Controller
 * Handles HTTP requests for Partnership operations
 */
class PartnershipController {
  /**
   * Get all partnerships with pagination and filtering
   * @route GET /api/partnerships
   */
  static async getAllPartnerships(req, res) {
    try {
      const { page = 1, limit = 10, search, clientId, isActive } = req.query;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        search,
        clientId,
        isActive: isActive !== undefined ? isActive === 'true' : undefined
      };
      
      const result = await PartnershipService.getAllPartnerships(options);
      
      return successResponse(res, result, 'Partnerships retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get partnership by ID
   * @route GET /api/partnerships/:id
   */
  static async getPartnershipById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const partnership = await PartnershipService.getPartnershipById(id);
      
      if (!partnership) {
        return errorResponse(res, 'Partnership not found', 404);
      }
      
      return successResponse(res, partnership, 'Partnership retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Create new partnership
   * @route POST /api/partnerships
   */
  static async createPartnership(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const partnershipData = req.body;
      const newPartnership = await PartnershipService.createPartnership(partnershipData);
      
      return successResponse(res, newPartnership, 'Partnership created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Update partnership
   * @route PUT /api/partnerships/:id
   */
  static async updatePartnership(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const updateData = req.body;
      
      const updatedPartnership = await PartnershipService.updatePartnership(id, updateData);
      
      if (!updatedPartnership) {
        return errorResponse(res, 'Partnership not found', 404);
      }
      
      return successResponse(res, updatedPartnership, 'Partnership updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Delete partnership
   * @route DELETE /api/partnerships/:id
   */
  static async deletePartnership(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const deleted = await PartnershipService.deletePartnership(id);
      
      if (!deleted) {
        return errorResponse(res, 'Partnership not found', 404);
      }
      
      return successResponse(res, null, 'Partnership deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get partnerships by client
   * @route GET /api/partnerships/client/:clientId
   */
  static async getPartnershipsByClient(req, res) {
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
      
      const result = await PartnershipService.getPartnershipsByClient(clientId, options);
      
      return successResponse(res, result, 'Client partnerships retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get partnership statistics
   * @route GET /api/partnerships/stats
   */
  static async getPartnershipStats(req, res) {
    try {
      const stats = await PartnershipService.getPartnershipStats();
      
      return successResponse(res, stats, 'Partnership statistics retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Search partnerships
   * @route GET /api/partnerships/search
   */
  static async searchPartnerships(req, res) {
    try {
      const { q, page = 1, limit = 10 } = req.query;
      
      if (!q) {
        return errorResponse(res, 'Search query is required', 400);
      }
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit)
      };
      
      const result = await PartnershipService.searchPartnerships(q, options);
      
      return successResponse(res, result, 'Partnership search completed successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Add partner to partnership
   * @route POST /api/partnerships/:id/partners
   */
  static async addPartner(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const partnerData = req.body;
      
      const updatedPartnership = await PartnershipService.addPartner(id, partnerData);
      
      if (!updatedPartnership) {
        return errorResponse(res, 'Partnership not found', 404);
      }
      
      return successResponse(res, updatedPartnership, 'Partner added successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Remove partner from partnership
   * @route DELETE /api/partnerships/:id/partners/:partnerId
   */
  static async removePartner(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id, partnerId } = req.params;
      
      const updatedPartnership = await PartnershipService.removePartner(id, partnerId);
      
      if (!updatedPartnership) {
        return errorResponse(res, 'Partnership or partner not found', 404);
      }
      
      return successResponse(res, updatedPartnership, 'Partner removed successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
}

/**
 * Validation rules for Partnership operations
 */
PartnershipController.validationRules = {
  createPartnership: [
    body('clientId').isMongoId().withMessage('Valid client ID is required'),
    body('partnershipName').notEmpty().withMessage('Partnership name is required'),
    body('establishmentDate').isISO8601().withMessage('Valid establishment date is required'),
    body('partnerDetails').isArray().withMessage('Partner details must be an array'),
    body('partnerDetails.*.name').notEmpty().withMessage('Partner name is required'),
    body('partnerDetails.*.sharePercentage').isNumeric().withMessage('Share percentage must be numeric')
  ],
  
  updatePartnership: [
    param('id').isMongoId().withMessage('Valid partnership ID is required'),
    body('partnershipName').optional().notEmpty().withMessage('Partnership name cannot be empty'),
    body('establishmentDate').optional().isISO8601().withMessage('Valid establishment date is required'),
    body('partnerDetails').optional().isArray().withMessage('Partner details must be an array')
  ],
  
  getPartnershipById: [
    param('id').isMongoId().withMessage('Valid partnership ID is required')
  ],
  
  deletePartnership: [
    param('id').isMongoId().withMessage('Valid partnership ID is required')
  ],
  
  getPartnershipsByClient: [
    param('clientId').isMongoId().withMessage('Valid client ID is required')
  ],
  
  addPartner: [
    param('id').isMongoId().withMessage('Valid partnership ID is required'),
    body('name').notEmpty().withMessage('Partner name is required'),
    body('sharePercentage').isNumeric().withMessage('Share percentage must be numeric'),
    body('contactInfo.email').optional().isEmail().withMessage('Valid email is required')
  ],
  
  removePartner: [
    param('id').isMongoId().withMessage('Valid partnership ID is required'),
    param('partnerId').notEmpty().withMessage('Partner ID is required')
  ]
};

module.exports = PartnershipController;