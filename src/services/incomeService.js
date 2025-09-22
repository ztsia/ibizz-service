const IncomeRepository = require('../repositories/incomeRepository');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * Service class for handling income-related business logic
 */
class IncomeService {
  /**
   * Get all income records with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Income records with pagination info
   */
  static async getAllIncomes(filters = {}, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      const skip = (page - 1) * limit;

      const [incomes, total] = await Promise.all([
        IncomeRepository.find(filters, { skip, limit, sort: { createdAt: -1 } }),
        IncomeRepository.countDocuments(filters)
      ]);

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      };

      return {
        data: incomes,
        pagination
      };
    } catch (error) {
      console.error('Error in IncomeService.getAllIncomes:', error);
      throw error;
    }
  }

  /**
   * Get income record by ID
   * @param {string} id - Income record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Income record or null if not found
   */
  static async getIncomeById(id, userId) {
    try {
      const income = await IncomeRepository.findById(id);
      
      if (!income || income.userId.toString() !== userId) {
        return null;
      }

      return income;
    } catch (error) {
      console.error('Error in IncomeService.getIncomeById:', error);
      throw error;
    }
  }

  /**
   * Create a new income record
   * @param {Object} incomeData - Income data
   * @returns {Promise<Object>} Created income record
   */
  static async createIncome(incomeData) {
    try {
      // Validate business rules
      await this.validateIncomeData(incomeData);

      // Set default values
      const processedData = {
        ...incomeData,
        currency: incomeData.currency || 'MYR',
        isRecurring: incomeData.isRecurring || false,
        frequency: incomeData.frequency || 'one-time',
        taxWithheld: incomeData.taxWithheld || 0,
        documents: incomeData.documents || []
      };

      const income = await IncomeRepository.create(processedData);
      return income;
    } catch (error) {
      console.error('Error in IncomeService.createIncome:', error);
      throw error;
    }
  }

  /**
   * Update income record
   * @param {string} id - Income record ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated income record or null if not found
   */
  static async updateIncome(id, updateData, userId) {
    try {
      // Check if income exists and belongs to user
      const existingIncome = await this.getIncomeById(id, userId);
      if (!existingIncome) {
        return null;
      }

      // Validate business rules for update
      const mergedData = { ...existingIncome.toObject(), ...updateData };
      await this.validateIncomeData(mergedData, true);

      const income = await IncomeRepository.findByIdAndUpdate(id, updateData, { new: true });
      return income;
    } catch (error) {
      console.error('Error in IncomeService.updateIncome:', error);
      throw error;
    }
  }

  /**
   * Delete income record
   * @param {string} id - Income record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteIncome(id, userId) {
    try {
      // Check if income exists and belongs to user
      const existingIncome = await this.getIncomeById(id, userId);
      if (!existingIncome) {
        return false;
      }

      await IncomeRepository.findByIdAndDelete(id);
      return true;
    } catch (error) {
      console.error('Error in IncomeService.deleteIncome:', error);
      throw error;
    }
  }

  /**
   * Get income summary for a specific tax year
   * @param {string} userId - User ID
   * @param {number} taxYear - Tax year
   * @returns {Promise<Object>} Income summary
   */
  static async getIncomeSummary(userId, taxYear) {
    try {
      const incomes = await IncomeRepository.find({ userId, taxYear });

      const summary = {
        totalIncome: 0,
        totalTaxWithheld: 0,
        incomeByType: {},
        count: incomes.length
      };

      incomes.forEach(income => {
        summary.totalIncome += income.amount;
        summary.totalTaxWithheld += income.taxWithheld || 0;

        if (!summary.incomeByType[income.type]) {
          summary.incomeByType[income.type] = {
            amount: 0,
            count: 0,
            taxWithheld: 0
          };
        }

        summary.incomeByType[income.type].amount += income.amount;
        summary.incomeByType[income.type].count += 1;
        summary.incomeByType[income.type].taxWithheld += income.taxWithheld || 0;
      });

      return summary;
    } catch (error) {
      console.error('Error in IncomeService.getIncomeSummary:', error);
      throw error;
    }
  }

  /**
   * Get income records by type
   * @param {string} userId - User ID
   * @param {string} type - Income type
   * @param {number} taxYear - Tax year (optional)
   * @returns {Promise<Array>} Income records
   */
  static async getIncomesByType(userId, type, taxYear = null) {
    try {
      const filters = { userId, type };
      if (taxYear) {
        filters.taxYear = taxYear;
      }

      const incomes = await IncomeRepository.find(filters, { sort: { createdAt: -1 } });
      return incomes;
    } catch (error) {
      console.error('Error in IncomeService.getIncomesByType:', error);
      throw error;
    }
  }

  /**
   * Get recurring income records
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Recurring income records
   */
  static async getRecurringIncomes(userId) {
    try {
      const incomes = await IncomeRepository.find(
        { userId, isRecurring: true },
        { sort: { createdAt: -1 } }
      );
      return incomes;
    } catch (error) {
      console.error('Error in IncomeService.getRecurringIncomes:', error);
      throw error;
    }
  }

  /**
   * Bulk create income records
   * @param {Array} incomeDataArray - Array of income data
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Created income records
   */
  static async bulkCreateIncomes(incomeDataArray, userId) {
    try {
      // Validate all income data
      for (const incomeData of incomeDataArray) {
        await this.validateIncomeData({ ...incomeData, userId });
      }

      // Process and create incomes
      const processedData = incomeDataArray.map(data => ({
        ...data,
        userId,
        currency: data.currency || 'MYR',
        isRecurring: data.isRecurring || false,
        frequency: data.frequency || 'one-time',
        taxWithheld: data.taxWithheld || 0,
        documents: data.documents || []
      }));

      const incomes = await IncomeRepository.insertMany(processedData);
      return incomes;
    } catch (error) {
      console.error('Error in IncomeService.bulkCreateIncomes:', error);
      throw error;
    }
  }

  /**
   * Get income statistics for dashboard
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Income statistics
   */
  static async getIncomeStatistics(userId) {
    try {
      const currentYear = new Date().getFullYear();
      const previousYear = currentYear - 1;

      const [currentYearIncomes, previousYearIncomes, totalIncomes] = await Promise.all([
        IncomeRepository.find({ userId, taxYear: currentYear }),
        IncomeRepository.find({ userId, taxYear: previousYear }),
        IncomeRepository.find({ userId })
      ]);

      const currentYearTotal = currentYearIncomes.reduce((sum, income) => sum + income.amount, 0);
      const previousYearTotal = previousYearIncomes.reduce((sum, income) => sum + income.amount, 0);
      const allTimeTotal = totalIncomes.reduce((sum, income) => sum + income.amount, 0);

      const yearOverYearGrowth = previousYearTotal > 0 
        ? ((currentYearTotal - previousYearTotal) / previousYearTotal) * 100 
        : 0;

      return {
        currentYearTotal,
        previousYearTotal,
        allTimeTotal,
        yearOverYearGrowth,
        totalRecords: totalIncomes.length,
        currentYearRecords: currentYearIncomes.length
      };
    } catch (error) {
      console.error('Error in IncomeService.getIncomeStatistics:', error);
      throw error;
    }
  }

  /**
   * Validate income data
   * @param {Object} incomeData - Income data to validate
   * @param {boolean} isUpdate - Whether this is an update operation
   * @throws {Error} If validation fails
   */
  static async validateIncomeData(incomeData, isUpdate = false) {
    // Validate required fields for creation
    if (!isUpdate) {
      if (!incomeData.userId) {
        throw new Error('User ID is required');
      }
      if (!incomeData.type) {
        throw new Error('Income type is required');
      }
      if (incomeData.amount === undefined || incomeData.amount === null) {
        throw new Error('Income amount is required');
      }
      if (!incomeData.taxYear) {
        throw new Error('Tax year is required');
      }
    }

    // Validate amount
    if (incomeData.amount !== undefined && incomeData.amount < 0) {
      throw new Error('Income amount cannot be negative');
    }

    // Validate tax withheld
    if (incomeData.taxWithheld !== undefined && incomeData.taxWithheld < 0) {
      throw new Error('Tax withheld cannot be negative');
    }

    // Validate tax withheld doesn't exceed income amount
    if (incomeData.amount !== undefined && incomeData.taxWithheld !== undefined) {
      if (incomeData.taxWithheld > incomeData.amount) {
        throw new Error('Tax withheld cannot exceed income amount');
      }
    }

    // Validate frequency for recurring income
    if (incomeData.isRecurring && !incomeData.frequency) {
      throw new Error('Frequency is required for recurring income');
    }

    // Validate tax year range
    if (incomeData.taxYear !== undefined) {
      const currentYear = new Date().getFullYear();
      if (incomeData.taxYear < 2000 || incomeData.taxYear > currentYear + 1) {
        throw new Error('Invalid tax year');
      }
    }
  }
}

module.exports = IncomeService;