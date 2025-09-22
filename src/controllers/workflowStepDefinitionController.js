const { body, param, query, validationResult } = require('express-validator');
const WorkflowStepDefinitionService = require('../services/workflowStepDefinitionService');
const apiResponse = require('../utils/apiResponse');
const auth = require('../middleware/auth');

/**
 * Workflow Step Definition Controller
 * Handles workflow step definition operations
 */
class WorkflowStepDefinitionController {
  constructor() {
    this.workflowStepDefinitionService = new WorkflowStepDefinitionService();
  }

  /**
   * Get all workflow step definitions
   * @route GET /api/workflow-step-definitions
   * @access Private
   */
  async getAllStepDefinitions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 10, workflowType, stepType, isActive } = req.query;
      const filters = {};
      
      if (workflowType) filters.workflowType = workflowType;
      if (stepType) filters.stepType = stepType;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { order: 1, createdAt: -1 }
      };

      const stepDefinitions = await this.workflowStepDefinitionService.getAllStepDefinitions(filters, options);
      return apiResponse.successResponseWithData(res, 'Workflow step definitions retrieved successfully.', stepDefinitions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get workflow step definition by ID
   * @route GET /api/workflow-step-definitions/:id
   * @access Private
   */
  async getStepDefinitionById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const stepDefinition = await this.workflowStepDefinitionService.getStepDefinitionById(req.params.id);
      if (!stepDefinition) {
        return apiResponse.notFoundResponse(res, 'Workflow step definition not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow step definition retrieved successfully.', stepDefinition);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create new workflow step definition
   * @route POST /api/workflow-step-definitions
   * @access Private
   */
  async createStepDefinition(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const stepDefinitionData = {
        ...req.body,
        createdBy: req.user.id
      };

      const stepDefinition = await this.workflowStepDefinitionService.createStepDefinition(stepDefinitionData);
      return apiResponse.successResponseWithData(res, 'Workflow step definition created successfully.', stepDefinition);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Update workflow step definition
   * @route PUT /api/workflow-step-definitions/:id
   * @access Private
   */
  async updateStepDefinition(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const updateData = {
        ...req.body,
        updatedBy: req.user.id
      };

      const stepDefinition = await this.workflowStepDefinitionService.updateStepDefinition(req.params.id, updateData);
      if (!stepDefinition) {
        return apiResponse.notFoundResponse(res, 'Workflow step definition not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow step definition updated successfully.', stepDefinition);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Delete workflow step definition
   * @route DELETE /api/workflow-step-definitions/:id
   * @access Private
   */
  async deleteStepDefinition(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const stepDefinition = await this.workflowStepDefinitionService.deleteStepDefinition(req.params.id);
      if (!stepDefinition) {
        return apiResponse.notFoundResponse(res, 'Workflow step definition not found.');
      }

      return apiResponse.successResponse(res, 'Workflow step definition deleted successfully.');
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get step definitions by workflow type
   * @route GET /api/workflow-step-definitions/workflow/:workflowType
   * @access Private
   */
  async getStepDefinitionsByWorkflowType(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { page = 1, limit = 20, stepType, isActive } = req.query;
      const filters = {};
      
      if (stepType) filters.stepType = stepType;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { order: 1 }
      };

      const stepDefinitions = await this.workflowStepDefinitionService.getStepDefinitionsByWorkflowType(
        req.params.workflowType,
        filters,
        options
      );
      
      return apiResponse.successResponseWithData(res, 'Workflow step definitions retrieved successfully.', stepDefinitions);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Reorder workflow step definitions
   * @route PUT /api/workflow-step-definitions/reorder
   * @access Private
   */
  async reorderStepDefinitions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { stepDefinitions } = req.body;
      const result = await this.workflowStepDefinitionService.reorderStepDefinitions(stepDefinitions, req.user.id);
      
      return apiResponse.successResponseWithData(res, 'Workflow step definitions reordered successfully.', result);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Clone workflow step definition
   * @route POST /api/workflow-step-definitions/:id/clone
   * @access Private
   */
  async cloneStepDefinition(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { newName, newWorkflowType } = req.body;
      const clonedStepDefinition = await this.workflowStepDefinitionService.cloneStepDefinition(
        req.params.id,
        newName,
        newWorkflowType,
        req.user.id
      );
      
      if (!clonedStepDefinition) {
        return apiResponse.notFoundResponse(res, 'Workflow step definition not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow step definition cloned successfully.', clonedStepDefinition);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Activate/Deactivate workflow step definition
   * @route PUT /api/workflow-step-definitions/:id/toggle-status
   * @access Private
   */
  async toggleStepDefinitionStatus(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const stepDefinition = await this.workflowStepDefinitionService.toggleStepDefinitionStatus(
        req.params.id,
        req.user.id
      );
      
      if (!stepDefinition) {
        return apiResponse.notFoundResponse(res, 'Workflow step definition not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow step definition status updated successfully.', stepDefinition);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get workflow step definition templates
   * @route GET /api/workflow-step-definitions/templates
   * @access Private
   */
  async getStepDefinitionTemplates(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { category, stepType } = req.query;
      const filters = {};
      
      if (category) filters.category = category;
      if (stepType) filters.stepType = stepType;

      const templates = await this.workflowStepDefinitionService.getStepDefinitionTemplates(filters);
      return apiResponse.successResponseWithData(res, 'Workflow step definition templates retrieved successfully.', templates);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Create step definition from template
   * @route POST /api/workflow-step-definitions/templates/:templateId/create
   * @access Private
   */
  async createStepDefinitionFromTemplate(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const stepDefinitionData = {
        ...req.body,
        createdBy: req.user.id
      };

      const stepDefinition = await this.workflowStepDefinitionService.createStepDefinitionFromTemplate(
        req.params.templateId,
        stepDefinitionData
      );
      
      return apiResponse.successResponseWithData(res, 'Workflow step definition created from template successfully.', stepDefinition);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Validate workflow step definition
   * @route POST /api/workflow-step-definitions/:id/validate
   * @access Private
   */
  async validateStepDefinition(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const validationResult = await this.workflowStepDefinitionService.validateStepDefinition(req.params.id);
      if (!validationResult) {
        return apiResponse.notFoundResponse(res, 'Workflow step definition not found.');
      }

      return apiResponse.successResponseWithData(res, 'Workflow step definition validation completed.', validationResult);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Get step definition statistics
   * @route GET /api/workflow-step-definitions/stats
   * @access Private
   */
  async getStepDefinitionStats(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { workflowType, stepType, groupBy = 'workflowType' } = req.query;
      const filters = {};
      
      if (workflowType) filters.workflowType = workflowType;
      if (stepType) filters.stepType = stepType;

      const stats = await this.workflowStepDefinitionService.getStepDefinitionStats(filters, groupBy);
      return apiResponse.successResponseWithData(res, 'Workflow step definition statistics retrieved successfully.', stats);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }

  /**
   * Export workflow step definitions
   * @route GET /api/workflow-step-definitions/export
   * @access Private
   */
  async exportStepDefinitions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return apiResponse.validationErrorWithData(res, 'Validation Error.', errors.array());
      }

      const { format = 'json', workflowType, stepType, isActive } = req.query;
      const filters = {};
      
      if (workflowType) filters.workflowType = workflowType;
      if (stepType) filters.stepType = stepType;
      if (isActive !== undefined) filters.isActive = isActive === 'true';

      const exportData = await this.workflowStepDefinitionService.exportStepDefinitions(filters, format);
      if (!exportData) {
        return apiResponse.notFoundResponse(res, 'No workflow step definitions found for export.');
      }

      res.setHeader('Content-Type', exportData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
      return res.send(exportData.buffer);
    } catch (error) {
      return apiResponse.ErrorResponse(res, error.message);
    }
  }
}

// Validation middleware
const validateStepDefinitionId = [
  param('id').isMongoId().withMessage('Invalid step definition ID')
];

const validateWorkflowType = [
  param('workflowType').notEmpty().withMessage('Workflow type is required')
];

const validateTemplateId = [
  param('templateId').notEmpty().withMessage('Template ID is required')
];

const validateCreateStepDefinition = [
  body('stepName').notEmpty().withMessage('Step name is required'),
  body('workflowType').isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required'),
  body('stepType').isIn(['manual', 'automated', 'approval', 'notification', 'integration', 'conditional']).withMessage('Valid step type is required'),
  body('order').isInt({ min: 1 }).withMessage('Order must be a positive integer'),
  body('configuration').optional().isObject().withMessage('Configuration must be an object'),
  body('conditions').optional().isObject().withMessage('Conditions must be an object'),
  body('actions').optional().isArray().withMessage('Actions must be an array')
];

const validateUpdateStepDefinition = [
  body('stepName').optional().notEmpty().withMessage('Step name cannot be empty'),
  body('workflowType').optional().isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required'),
  body('stepType').optional().isIn(['manual', 'automated', 'approval', 'notification', 'integration', 'conditional']).withMessage('Valid step type is required'),
  body('order').optional().isInt({ min: 1 }).withMessage('Order must be a positive integer'),
  body('configuration').optional().isObject().withMessage('Configuration must be an object'),
  body('conditions').optional().isObject().withMessage('Conditions must be an object'),
  body('actions').optional().isArray().withMessage('Actions must be an array'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

const validateReorderStepDefinitions = [
  body('stepDefinitions').isArray({ min: 1 }).withMessage('Step definitions array is required'),
  body('stepDefinitions.*.id').isMongoId().withMessage('Invalid step definition ID'),
  body('stepDefinitions.*.order').isInt({ min: 1 }).withMessage('Order must be a positive integer')
];

const validateCloneStepDefinition = [
  body('newName').notEmpty().withMessage('New name is required'),
  body('newWorkflowType').optional().isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required')
];

const validateCreateFromTemplate = [
  body('stepName').notEmpty().withMessage('Step name is required'),
  body('workflowType').isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required'),
  body('order').isInt({ min: 1 }).withMessage('Order must be a positive integer'),
  body('configuration').optional().isObject().withMessage('Configuration must be an object')
];

const validateStatsQuery = [
  query('workflowType').optional().isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required'),
  query('stepType').optional().isIn(['manual', 'automated', 'approval', 'notification', 'integration', 'conditional']).withMessage('Valid step type is required'),
  query('groupBy').optional().isIn(['workflowType', 'stepType', 'status']).withMessage('Valid groupBy parameter is required')
];

const validateExportQuery = [
  query('format').optional().isIn(['json', 'csv', 'xml']).withMessage('Valid export format is required'),
  query('workflowType').optional().isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required'),
  query('stepType').optional().isIn(['manual', 'automated', 'approval', 'notification', 'integration', 'conditional']).withMessage('Valid step type is required'),
  query('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

const validatePaginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('workflowType').optional().isIn(['tax_filing', 'document_processing', 'approval', 'notification', 'integration']).withMessage('Valid workflow type is required'),
  query('stepType').optional().isIn(['manual', 'automated', 'approval', 'notification', 'integration', 'conditional']).withMessage('Valid step type is required'),
  query('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

const validateTemplatesQuery = [
  query('category').optional().isString().withMessage('Category must be a string'),
  query('stepType').optional().isIn(['manual', 'automated', 'approval', 'notification', 'integration', 'conditional']).withMessage('Valid step type is required')
];

module.exports = {
  WorkflowStepDefinitionController,
  validateStepDefinitionId,
  validateWorkflowType,
  validateTemplateId,
  validateCreateStepDefinition,
  validateUpdateStepDefinition,
  validateReorderStepDefinitions,
  validateCloneStepDefinition,
  validateCreateFromTemplate,
  validateStatsQuery,
  validateExportQuery,
  validatePaginationQuery,
  validateTemplatesQuery
};