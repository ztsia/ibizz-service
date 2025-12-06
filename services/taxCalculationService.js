const TaxCalculationRepository = require('../repositories/TaxCalculationRepository');
const TaxFilingRepository = require('../repositories/TaxFilingRepository');
const ClientRepository = require('../repositories/ClientRepository');
const { AppError } = require('../utils/AppError');

/**
 * Tax Calculation Service
 * Business logic for tax calculation operations
 */
class TaxCalculationService {
  /**
   * Create a new tax calculation
   */
  async createCalculation(calculationData, user) {
    try {
      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        throw new AppError('Insufficient permissions to create tax calculations', 403);
      }

      // Validate tax filing exists
      if (calculationData.taxFilingId) {
        const taxFiling = await TaxFilingRepository.findById(calculationData.taxFilingId);
        if (!taxFiling) {
          throw new AppError('Tax filing not found', 404);
        }
      }

      // Validate client exists
      if (calculationData.clientId) {
        const client = await ClientRepository.findById(calculationData.clientId);
        if (!client) {
          throw new AppError('Client not found', 404);
        }
      }

      // Set calculation date if not provided
      if (!calculationData.calculationDate) {
        calculationData.calculationDate = new Date();
      }

      const calculation = await TaxCalculationRepository.create(calculationData);
      return calculation;
    } catch (error) {
      console.error('Error in createCalculation:', error);
      throw error;
    }
  }

  /**
   * Get tax calculations with filtering and pagination
   */
  async getCalculations(filters, pagination, user) {
    try {
      // Apply role-based filtering
      const queryFilters = { ...filters };
      
      if (user.role === 'client') {
        // Clients can only see their own calculations
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (client) {
          queryFilters.clientId = client._id;
        } else {
          return { calculations: [], total: 0, page: pagination.page, totalPages: 0 };
        }
      }

      // Remove undefined filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '') {
          delete queryFilters[key];
        }
      });

      const result = await TaxCalculationRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      // Initialize logger
      const logger = (() => {
        try {
          const loggerModule = require('../logger.js');
          return loggerModule.logger || loggerModule.default?.logger || console;
        } catch (e) {
          return console;
        }
      })();
      logger.error('Error in getCalculations:', error);
      throw error;
    }
  }

  /**
   * Get tax calculation by ID
   */
  async getCalculationById(calculationId, user) {
    try {
      const calculation = await TaxCalculationRepository.findById(calculationId);
      
      if (!calculation) {
        return null;
      }

      // Check permissions
      if (user.role === 'client') {
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!client || calculation.clientId.toString() !== client._id.toString()) {
          throw new AppError('Access denied to this calculation', 403);
        }
      }

      return calculation;
    } catch (error) {
      console.error('Error in getCalculationById:', error);
      throw error;
    }
  }

  /**
   * Update tax calculation
   */
  async updateCalculation(calculationId, updateData, user) {
    try {
      // Check if calculation exists and user has permission
      const existingCalculation = await this.getCalculationById(calculationId, user);
      if (!existingCalculation) {
        return null;
      }

      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        throw new AppError('Insufficient permissions to update tax calculations', 403);
      }

      // Validate references if being updated
      if (updateData.taxFilingId && updateData.taxFilingId !== existingCalculation.taxFilingId.toString()) {
        const taxFiling = await TaxFilingRepository.findById(updateData.taxFilingId);
        if (!taxFiling) {
          throw new AppError('Tax filing not found', 404);
        }
      }

      if (updateData.clientId && updateData.clientId !== existingCalculation.clientId.toString()) {
        const client = await ClientRepository.findById(updateData.clientId);
        if (!client) {
          throw new AppError('Client not found', 404);
        }
      }

      const calculation = await TaxCalculationRepository.update(calculationId, updateData);
      return calculation;
    } catch (error) {
      console.error('Error in updateCalculation:', error);
      throw error;
    }
  }

  /**
   * Delete tax calculation
   */
  async deleteCalculation(calculationId, user) {
    try {
      // Check if calculation exists and user has permission
      const existingCalculation = await this.getCalculationById(calculationId, user);
      if (!existingCalculation) {
        return false;
      }

      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        throw new AppError('Insufficient permissions to delete tax calculations', 403);
      }

      await TaxCalculationRepository.delete(calculationId);
      return true;
    } catch (error) {
      console.error('Error in deleteCalculation:', error);
      throw error;
    }
  }

  /**
   * Get calculations by tax filing ID
   */
  async getCalculationsByTaxFiling(taxFilingId, user) {
    try {
      // Validate tax filing exists
      const taxFiling = await TaxFilingRepository.findById(taxFilingId);
      if (!taxFiling) {
        throw new AppError('Tax filing not found', 404);
      }

      // Check permissions
      if (user.role === 'client') {
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!client || taxFiling.clientId.toString() !== client._id.toString()) {
          throw new AppError('Access denied to this tax filing', 403);
        }
      }

      const calculations = await TaxCalculationRepository.findByTaxFiling(taxFilingId);
      return calculations;
    } catch (error) {
      console.error('Error in getCalculationsByTaxFiling:', error);
      throw error;
    }
  }

  /**
   * Get calculations by client ID
   */
  async getCalculationsByClient(clientId, user) {
    try {
      // Validate client exists
      const client = await ClientRepository.findById(clientId);
      if (!client) {
        throw new AppError('Client not found', 404);
      }

      // Check permissions
      if (user.role === 'client') {
        const userClient = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!userClient || clientId !== userClient._id.toString()) {
          throw new AppError('Access denied to this client', 403);
        }
      }

      const calculations = await TaxCalculationRepository.findByClient(clientId);
      return calculations;
    } catch (error) {
      console.error('Error in getCalculationsByClient:', error);
      throw error;
    }
  }

  /**
   * Recalculate tax for a filing
   */
  async recalculateTax(taxFilingId, user) {
    try {
      // Validate tax filing exists
      const taxFiling = await TaxFilingRepository.findById(taxFilingId);
      if (!taxFiling) {
        throw new AppError('Tax filing not found', 404);
      }

      // Check permissions
      if (user.role === 'client') {
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!client || taxFiling.clientId.toString() !== client._id.toString()) {
          throw new AppError('Access denied to this tax filing', 403);
        }
      }

      // Get existing calculations
      const existingCalculations = await TaxCalculationRepository.findByTaxFiling(taxFilingId);
      
      // Perform recalculation logic here
      // This would typically involve complex tax calculation algorithms
      const recalculationData = {
        taxFilingId,
        clientId: taxFiling.clientId,
        calculationType: 'liability',
        inputData: taxFiling.formData,
        calculationSteps: {
          step1: 'Income calculation',
          step2: 'Deduction calculation',
          step3: 'Tax liability calculation'
        },
        resultAmount: 0, // This would be calculated based on tax rules
        breakdown: {
          grossIncome: taxFiling.grossIncome || 0,
          totalDeductions: taxFiling.totalDeductions || 0,
          taxableIncome: taxFiling.taxableIncome || 0,
          taxLiability: taxFiling.taxLiability || 0
        },
        calculationDate: new Date(),
        isFinal: false
      };

      const newCalculation = await TaxCalculationRepository.create(recalculationData);
      
      return {
        newCalculation,
        previousCalculations: existingCalculations,
        recalculatedAt: new Date()
      };
    } catch (error) {
      console.error('Error in recalculateTax:', error);
      throw error;
    }
  }
}

module.exports = new TaxCalculationService();