const FinancialStatementService = require('../services/financialStatementService');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { body, param, query, validationResult } = require('express-validator');

/**
 * Financial Statement Controller
 * Handles HTTP requests for Financial Statement operations
 */
class FinancialStatementController {
  /**
   * Get all financial statements with pagination and filtering
   * @route GET /api/financial-statements
   */
  static async getAllFinancialStatements(req, res) {
    try {
      const { page = 1, limit = 10, search, clientId, financialYear, statementType, isImported } = req.query;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        search,
        clientId,
        financialYear: financialYear ? parseInt(financialYear) : undefined,
        statementType,
        isImported: isImported !== undefined ? isImported === 'true' : undefined
      };
      
      const result = await FinancialStatementService.getAllFinancialStatements(options);
      
      return successResponse(res, result, 'Financial statements retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get financial statement by ID
   * @route GET /api/financial-statements/:id
   */
  static async getFinancialStatementById(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const statement = await FinancialStatementService.getFinancialStatementById(id);
      
      if (!statement) {
        return errorResponse(res, 'Financial statement not found', 404);
      }
      
      return successResponse(res, statement, 'Financial statement retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Create new financial statement
   * @route POST /api/financial-statements
   */
  static async createFinancialStatement(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const statementData = req.body;
      const newStatement = await FinancialStatementService.createFinancialStatement(statementData);
      
      return successResponse(res, newStatement, 'Financial statement created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Update financial statement
   * @route PUT /api/financial-statements/:id
   */
  static async updateFinancialStatement(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const updateData = req.body;
      
      const updatedStatement = await FinancialStatementService.updateFinancialStatement(id, updateData);
      
      if (!updatedStatement) {
        return errorResponse(res, 'Financial statement not found', 404);
      }
      
      return successResponse(res, updatedStatement, 'Financial statement updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Delete financial statement
   * @route DELETE /api/financial-statements/:id
   */
  static async deleteFinancialStatement(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { id } = req.params;
      const deleted = await FinancialStatementService.deleteFinancialStatement(id);
      
      if (!deleted) {
        return errorResponse(res, 'Financial statement not found', 404);
      }
      
      return successResponse(res, null, 'Financial statement deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get financial statements by client
   * @route GET /api/financial-statements/client/:clientId
   */
  static async getFinancialStatementsByClient(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { clientId } = req.params;
      const { page = 1, limit = 10, financialYear, statementType } = req.query;
      
      const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        financialYear: financialYear ? parseInt(financialYear) : undefined,
        statementType
      };
      
      const result = await FinancialStatementService.getFinancialStatementsByClient(clientId, options);
      
      return successResponse(res, result, 'Client financial statements retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get financial statement statistics
   * @route GET /api/financial-statements/stats
   */
  static async getFinancialStatementStats(req, res) {
    try {
      const { clientId, financialYear } = req.query;
      
      const filters = {
        clientId,
        financialYear: financialYear ? parseInt(financialYear) : undefined
      };
      
      const stats = await FinancialStatementService.getFinancialStatementStats(filters);
      
      return successResponse(res, stats, 'Financial statement statistics retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Import financial statement from document
   * @route POST /api/financial-statements/import
   */
  static async importFinancialStatement(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { documentId, clientId, financialYear, statementType } = req.body;
      
      const importedStatement = await FinancialStatementService.importFromDocument({
        documentId,
        clientId,
        financialYear,
        statementType
      });
      
      return successResponse(res, importedStatement, 'Financial statement imported successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Get financial summary for client
   * @route GET /api/financial-statements/client/:clientId/summary
   */
  static async getClientFinancialSummary(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { clientId } = req.params;
      const { financialYear } = req.query;
      
      const summary = await FinancialStatementService.getClientFinancialSummary(
        clientId,
        financialYear ? parseInt(financialYear) : undefined
      );
      
      return successResponse(res, summary, 'Client financial summary retrieved successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  /**
   * Compare financial statements across years
   * @route GET /api/financial-statements/client/:clientId/compare
   */
  static async compareFinancialStatements(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return errorResponse(res, 'Validation failed', 400, errors.array());
      }

      const { clientId } = req.params;
      const { years, statementType } = req.query;
      
      if (!years) {
        return errorResponse(res, 'Years parameter is required for comparison', 400);
      }
      
      const yearsList = years.split(',').map(year => parseInt(year.trim()));
      
      const comparison = await FinancialStatementService.compareStatements(
        clientId,
        yearsList,
        statementType
      );
      
      return successResponse(res, comparison, 'Financial statements comparison completed successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }
}

/**
 * Validation rules for Financial Statement operations
 */
FinancialStatementController.validationRules = {
  createFinancialStatement: [
    body('clientId').isMongoId().withMessage('Valid client ID is required'),
    body('financialYear').isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required'),
    body('statementType').isIn(['balance_sheet', 'income_statement', 'cash_flow']).withMessage('Valid statement type is required'),
    body('statementData').isObject().withMessage('Statement data is required'),
    body('statementDate').isISO8601().withMessage('Valid statement date is required')
  ],
  
  updateFinancialStatement: [
    param('id').isMongoId().withMessage('Valid financial statement ID is required'),
    body('financialYear').optional().isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required'),
    body('statementType').optional().isIn(['balance_sheet', 'income_statement', 'cash_flow']).withMessage('Valid statement type is required'),
    body('statementData').optional().isObject().withMessage('Statement data must be an object')
  ],
  
  getFinancialStatementById: [
    param('id').isMongoId().withMessage('Valid financial statement ID is required')
  ],
  
  deleteFinancialStatement: [
    param('id').isMongoId().withMessage('Valid financial statement ID is required')
  ],
  
  getFinancialStatementsByClient: [
    param('clientId').isMongoId().withMessage('Valid client ID is required')
  ],
  
  importFinancialStatement: [
    body('documentId').isMongoId().withMessage('Valid document ID is required'),
    body('clientId').isMongoId().withMessage('Valid client ID is required'),
    body('financialYear').isInt({ min: 1900, max: 2100 }).withMessage('Valid financial year is required'),
    body('statementType').isIn(['balance_sheet', 'income_statement', 'cash_flow']).withMessage('Valid statement type is required')
  ],
  
  getClientFinancialSummary: [
    param('clientId').isMongoId().withMessage('Valid client ID is required')
  ],
  
  compareFinancialStatements: [
    param('clientId').isMongoId().withMessage('Valid client ID is required')
  ]
};

module.exports = FinancialStatementController;