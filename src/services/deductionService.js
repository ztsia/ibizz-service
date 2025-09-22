const DeductionRepository = require('../repositories/deductionRepository');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * Service class for handling deduction-related business logic
 */
class DeductionService {
  /**
   * Get all deduction records with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Deduction records with pagination info
   */
  static async getAllDeductions(filters = {}, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      const skip = (page - 1) * limit;

      const [deductions, total] = await Promise.all([
        DeductionRepository.find(filters, { skip, limit, sort: { createdAt: -1 } }),
        DeductionRepository.countDocuments(filters)
      ]);

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      };

      return {
        data: deductions,
        pagination
      };
    } catch (error) {
      console.error('Error in DeductionService.getAllDeductions:', error);
      throw error;
    }
  }

  /**
   * Get deduction record by ID
   * @param {string} id - Deduction record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Deduction record or null if not found
   */
  static async getDeductionById(id, userId) {
    try {
      const deduction = await DeductionRepository.findById(id);
      
      if (!deduction || deduction.userId.toString() !== userId) {
        return null;
      }

      return deduction;
    } catch (error) {
      console.error('Error in DeductionService.getDeductionById:', error);
      throw error;
    }
  }

  /**
   * Create a new deduction record
   * @param {Object} deductionData - Deduction data
   * @returns {Promise<Object>} Created deduction record
   */
  static async createDeduction(deductionData) {
    try {
      // Validate business rules
      await this.validateDeductionData(deductionData);

      // Set default values
      const processedData = {
        ...deductionData,
        currency: deductionData.currency || 'MYR',
        isEligible: deductionData.isEligible !== undefined ? deductionData.isEligible : true,
        documents: deductionData.documents || []
      };

      // Apply deduction limits and eligibility rules
      const finalData = await this.applyDeductionRules(processedData);

      const deduction = await DeductionRepository.create(finalData);
      return deduction;
    } catch (error) {
      console.error('Error in DeductionService.createDeduction:', error);
      throw error;
    }
  }

  /**
   * Update deduction record
   * @param {string} id - Deduction record ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated deduction record or null if not found
   */
  static async updateDeduction(id, updateData, userId) {
    try {
      // Check if deduction exists and belongs to user
      const existingDeduction = await this.getDeductionById(id, userId);
      if (!existingDeduction) {
        return null;
      }

      // Validate business rules for update
      const mergedData = { ...existingDeduction.toObject(), ...updateData };
      await this.validateDeductionData(mergedData, true);

      // Apply deduction rules to updated data
      const processedUpdateData = await this.applyDeductionRules(updateData, existingDeduction);

      const deduction = await DeductionRepository.findByIdAndUpdate(id, processedUpdateData, { new: true });
      return deduction;
    } catch (error) {
      console.error('Error in DeductionService.updateDeduction:', error);
      throw error;
    }
  }

  /**
   * Delete deduction record
   * @param {string} id - Deduction record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteDeduction(id, userId) {
    try {
      // Check if deduction exists and belongs to user
      const existingDeduction = await this.getDeductionById(id, userId);
      if (!existingDeduction) {
        return false;
      }

      await DeductionRepository.findByIdAndDelete(id);
      return true;
    } catch (error) {
      console.error('Error in DeductionService.deleteDeduction:', error);
      throw error;
    }
  }

  /**
   * Get deduction summary for a specific tax year
   * @param {string} userId - User ID
   * @param {number} taxYear - Tax year
   * @returns {Promise<Object>} Deduction summary
   */
  static async getDeductionSummary(userId, taxYear) {
    try {
      const deductions = await DeductionRepository.find({ userId, taxYear });

      const summary = {
        totalDeductions: 0,
        eligibleDeductions: 0,
        deductionsByType: {},
        count: deductions.length,
        eligibleCount: 0
      };

      deductions.forEach(deduction => {
        summary.totalDeductions += deduction.amount;
        
        if (deduction.isEligible) {
          summary.eligibleDeductions += deduction.amount;
          summary.eligibleCount += 1;
        }

        if (!summary.deductionsByType[deduction.type]) {
          summary.deductionsByType[deduction.type] = {
            amount: 0,
            count: 0,
            eligibleAmount: 0,
            eligibleCount: 0
          };
        }

        summary.deductionsByType[deduction.type].amount += deduction.amount;
        summary.deductionsByType[deduction.type].count += 1;
        
        if (deduction.isEligible) {
          summary.deductionsByType[deduction.type].eligibleAmount += deduction.amount;
          summary.deductionsByType[deduction.type].eligibleCount += 1;
        }
      });

      return summary;
    } catch (error) {
      console.error('Error in DeductionService.getDeductionSummary:', error);
      throw error;
    }
  }

  /**
   * Get eligible deductions for a specific tax year
   * @param {string} userId - User ID
   * @param {number} taxYear - Tax year
   * @returns {Promise<Array>} Eligible deduction records
   */
  static async getEligibleDeductions(userId, taxYear) {
    try {
      const deductions = await DeductionRepository.find(
        { userId, taxYear, isEligible: true },
        { sort: { type: 1, createdAt: -1 } }
      );
      return deductions;
    } catch (error) {
      console.error('Error in DeductionService.getEligibleDeductions:', error);
      throw error;
    }
  }

  /**
   * Get deductions by type
   * @param {string} userId - User ID
   * @param {string} type - Deduction type
   * @param {number} taxYear - Tax year (optional)
   * @returns {Promise<Array>} Deduction records
   */
  static async getDeductionsByType(userId, type, taxYear = null) {
    try {
      const filters = { userId, type };
      if (taxYear) {
        filters.taxYear = taxYear;
      }

      const deductions = await DeductionRepository.find(filters, { sort: { createdAt: -1 } });
      return deductions;
    } catch (error) {
      console.error('Error in DeductionService.getDeductionsByType:', error);
      throw error;
    }
  }

  /**
   * Bulk create deduction records
   * @param {Array} deductionDataArray - Array of deduction data
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Created deduction records
   */
  static async bulkCreateDeductions(deductionDataArray, userId) {
    try {
      // Validate all deduction data
      for (const deductionData of deductionDataArray) {
        await this.validateDeductionData({ ...deductionData, userId });
      }

      // Process and create deductions
      const processedData = await Promise.all(
        deductionDataArray.map(async (data) => {
          const processedItem = {
            ...data,
            userId,
            currency: data.currency || 'MYR',
            isEligible: data.isEligible !== undefined ? data.isEligible : true,
            documents: data.documents || []
          };
          return await this.applyDeductionRules(processedItem);
        })
      );

      const deductions = await DeductionRepository.insertMany(processedData);
      return deductions;
    } catch (error) {
      console.error('Error in DeductionService.bulkCreateDeductions:', error);
      throw error;
    }
  }

  /**
   * Get deduction statistics for dashboard
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Deduction statistics
   */
  static async getDeductionStatistics(userId) {
    try {
      const currentYear = new Date().getFullYear();
      const previousYear = currentYear - 1;

      const [currentYearDeductions, previousYearDeductions, totalDeductions] = await Promise.all([
        DeductionRepository.find({ userId, taxYear: currentYear }),
        DeductionRepository.find({ userId, taxYear: previousYear }),
        DeductionRepository.find({ userId })
      ]);

      const currentYearTotal = currentYearDeductions.reduce((sum, deduction) => sum + deduction.amount, 0);
      const previousYearTotal = previousYearDeductions.reduce((sum, deduction) => sum + deduction.amount, 0);
      const allTimeTotal = totalDeductions.reduce((sum, deduction) => sum + deduction.amount, 0);

      const currentYearEligible = currentYearDeductions
        .filter(d => d.isEligible)
        .reduce((sum, deduction) => sum + deduction.amount, 0);

      const yearOverYearGrowth = previousYearTotal > 0 
        ? ((currentYearTotal - previousYearTotal) / previousYearTotal) * 100 
        : 0;

      return {
        currentYearTotal,
        previousYearTotal,
        allTimeTotal,
        currentYearEligible,
        yearOverYearGrowth,
        totalRecords: totalDeductions.length,
        currentYearRecords: currentYearDeductions.length
      };
    } catch (error) {
      console.error('Error in DeductionService.getDeductionStatistics:', error);
      throw error;
    }
  }

  /**
   * Apply deduction rules and limits
   * @param {Object} deductionData - Deduction data
   * @param {Object} existingDeduction - Existing deduction (for updates)
   * @returns {Promise<Object>} Processed deduction data
   */
  static async applyDeductionRules(deductionData, existingDeduction = null) {
    try {
      const processedData = { ...deductionData };

      // Apply type-specific rules and limits
      switch (deductionData.type) {
        case 'medical':
          processedData.maxAllowable = processedData.maxAllowable || 8000; // MYR 8,000 limit
          break;
        case 'education':
          processedData.maxAllowable = processedData.maxAllowable || 7000; // MYR 7,000 limit
          break;
        case 'insurance':
          processedData.maxAllowable = processedData.maxAllowable || 3000; // MYR 3,000 limit
          break;
        case 'donation':
          processedData.maxAllowable = processedData.maxAllowable || 10000; // MYR 10,000 limit
          break;
        case 'personal_relief':
          processedData.maxAllowable = processedData.maxAllowable || 9000; // MYR 9,000 limit
          break;
        default:
          // No specific limit for other types
          break;
      }

      // Check if amount exceeds maximum allowable
      if (processedData.maxAllowable && processedData.amount > processedData.maxAllowable) {
        processedData.isEligible = false;
      }

      return processedData;
    } catch (error) {
      console.error('Error in DeductionService.applyDeductionRules:', error);
      throw error;
    }
  }

  /**
   * Validate deduction data
   * @param {Object} deductionData - Deduction data to validate
   * @param {boolean} isUpdate - Whether this is an update operation
   * @throws {Error} If validation fails
   */
  static async validateDeductionData(deductionData, isUpdate = false) {
    // Validate required fields for creation
    if (!isUpdate) {
      if (!deductionData.userId) {
        throw new Error('User ID is required');
      }
      if (!deductionData.type) {
        throw new Error('Deduction type is required');
      }
      if (deductionData.amount === undefined || deductionData.amount === null) {
        throw new Error('Deduction amount is required');
      }
      if (!deductionData.taxYear) {
        throw new Error('Tax year is required');
      }
    }

    // Validate amount
    if (deductionData.amount !== undefined && deductionData.amount < 0) {
      throw new Error('Deduction amount cannot be negative');
    }

    // Validate maxAllowable
    if (deductionData.maxAllowable !== undefined && deductionData.maxAllowable < 0) {
      throw new Error('Max allowable amount cannot be negative');
    }

    // Validate tax year range
    if (deductionData.taxYear !== undefined) {
      const currentYear = new Date().getFullYear();
      if (deductionData.taxYear < 2000 || deductionData.taxYear > currentYear + 1) {
        throw new Error('Invalid tax year');
      }
    }

    // Validate type-specific rules
    if (deductionData.type) {
      const validTypes = ['medical', 'education', 'insurance', 'donation', 'business', 'personal_relief', 'other'];
      if (!validTypes.includes(deductionData.type)) {
        throw new Error('Invalid deduction type');
      }
    }

    // Validate documents array
    if (deductionData.documents && !Array.isArray(deductionData.documents)) {
      throw new Error('Documents must be an array');
    }
  }
}

module.exports = DeductionService;