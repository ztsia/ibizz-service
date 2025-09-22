const TaxCalculationService = require('../services/taxCalculationService');
const ApiResponse = require('../utils/ApiResponse');
const { validationResult } = require('express-validator');

/**
 * Tax Calculation Controller
 * Handles tax calculation operations including income, deduction, liability, and refund calculations
 */
class TaxCalculationController {
  /**
   * Create a new tax calculation
   * @route POST /api/tax-calculations
   */
  async createCalculation(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const calculation = await TaxCalculationService.createCalculation(req.body, req.user);
      return ApiResponse.success(res, calculation, 'Tax calculation created successfully', 201);
    } catch (error) {
      console.error('Error creating tax calculation:', error);
      return ApiResponse.error(res, 'Failed to create tax calculation', 500);
    }
  }

  /**
   * Get all tax calculations with filtering
   * @route GET /api/tax-calculations
   */
  async getCalculations(req, res) {
    try {
      const { page = 1, limit = 10, calculationType, clientId, taxFilingId } = req.query;
      const filters = { calculationType, clientId, taxFilingId };
      
      const result = await TaxCalculationService.getCalculations(filters, {
        page: parseInt(page),
        limit: parseInt(limit)
      }, req.user);
      
      return ApiResponse.success(res, result, 'Tax calculations retrieved successfully');
    } catch (error) {
      console.error('Error retrieving tax calculations:', error);
      return ApiResponse.error(res, 'Failed to retrieve tax calculations', 500);
    }
  }

  /**
   * Get tax calculation by ID
   * @route GET /api/tax-calculations/:id
   */
  async getCalculationById(req, res) {
    try {
      const { id } = req.params;
      const calculation = await TaxCalculationService.getCalculationById(id, req.user);
      
      if (!calculation) {
        return ApiResponse.notFound(res, 'Tax calculation not found');
      }
      
      return ApiResponse.success(res, calculation, 'Tax calculation retrieved successfully');
    } catch (error) {
      console.error('Error retrieving tax calculation:', error);
      return ApiResponse.error(res, 'Failed to retrieve tax calculation', 500);
    }
  }

  /**
   * Update tax calculation
   * @route PUT /api/tax-calculations/:id
   */
  async updateCalculation(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, 'Validation failed', errors.array());
      }

      const { id } = req.params;
      const calculation = await TaxCalculationService.updateCalculation(id, req.body, req.user);
      
      if (!calculation) {
        return ApiResponse.notFound(res, 'Tax calculation not found');
      }
      
      return ApiResponse.success(res, calculation, 'Tax calculation updated successfully');
    } catch (error) {
      console.error('Error updating tax calculation:', error);
      return ApiResponse.error(res, 'Failed to update tax calculation', 500);
    }
  }

  /**
   * Delete tax calculation
   * @route DELETE /api/tax-calculations/:id
   */
  async deleteCalculation(req, res) {
    try {
      const { id } = req.params;
      const deleted = await TaxCalculationService.deleteCalculation(id, req.user);
      
      if (!deleted) {
        return ApiResponse.notFound(res, 'Tax calculation not found');
      }
      
      return ApiResponse.success(res, null, 'Tax calculation deleted successfully');
    } catch (error) {
      console.error('Error deleting tax calculation:', error);
      return ApiResponse.error(res, 'Failed to delete tax calculation', 500);
    }
  }

  /**
   * Get calculations by tax filing ID
   * @route GET /api/tax-calculations/filing/:taxFilingId
   */
  async getCalculationsByTaxFiling(req, res) {
    try {
      const { taxFilingId } = req.params;
      const calculations = await TaxCalculationService.getCalculationsByTaxFiling(taxFilingId, req.user);
      
      return ApiResponse.success(res, calculations, 'Tax filing calculations retrieved successfully');
    } catch (error) {
      console.error('Error retrieving tax filing calculations:', error);
      return ApiResponse.error(res, 'Failed to retrieve tax filing calculations', 500);
    }
  }

  /**
   * Get calculations by client ID
   * @route GET /api/tax-calculations/client/:clientId
   */
  async getCalculationsByClient(req, res) {
    try {
      const { clientId } = req.params;
      const calculations = await TaxCalculationService.getCalculationsByClient(clientId, req.user);
      
      return ApiResponse.success(res, calculations, 'Client calculations retrieved successfully');
    } catch (error) {
      console.error('Error retrieving client calculations:', error);
      return ApiResponse.error(res, 'Failed to retrieve client calculations', 500);
    }
  }

  /**
   * Recalculate tax for a filing
   * @route POST /api/tax-calculations/recalculate/:taxFilingId
   */
  async recalculateTax(req, res) {
    try {
      const { taxFilingId } = req.params;
      const result = await TaxCalculationService.recalculateTax(taxFilingId, req.user);
      
      return ApiResponse.success(res, result, 'Tax recalculated successfully');
    } catch (error) {
      console.error('Error recalculating tax:', error);
      return ApiResponse.error(res, 'Failed to recalculate tax', 500);
    }
  }
}

// Create controller instance
const controller = new TaxCalculationController();

// Export individual methods
module.exports = {
  createTaxCalculation: controller.createCalculation.bind(controller),
  getTaxCalculations: controller.getCalculations.bind(controller),
  getTaxCalculation: controller.getCalculationById.bind(controller),
  updateTaxCalculation: controller.updateCalculation.bind(controller),
  deleteTaxCalculation: controller.deleteCalculation.bind(controller),
  getTaxCalculationsByTaxFiling: controller.getCalculationsByTaxFiling.bind(controller),
  getTaxCalculationsByClient: controller.getCalculationsByClient.bind(controller),
  recalculateTax: controller.recalculateTax.bind(controller)
};