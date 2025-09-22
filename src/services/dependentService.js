const DependentRepository = require('../repositories/dependentRepository');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * Service class for handling dependent-related business logic
 */
class DependentService {
  /**
   * Get all dependent records with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Dependent records with pagination info
   */
  static async getAllDependents(filters = {}, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      const skip = (page - 1) * limit;

      const [dependents, total] = await Promise.all([
        DependentRepository.find(filters, { skip, limit, sort: { createdAt: -1 } }),
        DependentRepository.countDocuments(filters)
      ]);

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      };

      return {
        data: dependents,
        pagination
      };
    } catch (error) {
      console.error('Error in DependentService.getAllDependents:', error);
      throw error;
    }
  }

  /**
   * Get dependent record by ID
   * @param {string} id - Dependent record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Dependent record or null if not found
   */
  static async getDependentById(id, userId) {
    try {
      const dependent = await DependentRepository.findById(id);
      
      if (!dependent || dependent.userId.toString() !== userId) {
        return null;
      }

      return dependent;
    } catch (error) {
      console.error('Error in DependentService.getDependentById:', error);
      throw error;
    }
  }

  /**
   * Create a new dependent record
   * @param {Object} dependentData - Dependent data
   * @returns {Promise<Object>} Created dependent record
   */
  static async createDependent(dependentData) {
    try {
      // Validate business rules
      await this.validateDependentData(dependentData);

      // Set default values
      const processedData = {
        ...dependentData,
        isDisabled: dependentData.isDisabled || false,
        isStudent: dependentData.isStudent || false,
        annualIncome: dependentData.annualIncome || 0,
        medicalExpenses: dependentData.medicalExpenses || 0,
        documents: dependentData.documents || []
      };

      // Calculate relief eligibility and amount
      const finalData = await this.calculateReliefEligibility(processedData);

      const dependent = await DependentRepository.create(finalData);
      return dependent;
    } catch (error) {
      console.error('Error in DependentService.createDependent:', error);
      throw error;
    }
  }

  /**
   * Update dependent record
   * @param {string} id - Dependent record ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated dependent record or null if not found
   */
  static async updateDependent(id, updateData, userId) {
    try {
      // Check if dependent exists and belongs to user
      const existingDependent = await this.getDependentById(id, userId);
      if (!existingDependent) {
        return null;
      }

      // Validate business rules for update
      const mergedData = { ...existingDependent.toObject(), ...updateData };
      await this.validateDependentData(mergedData, true);

      // Recalculate relief eligibility and amount
      const processedUpdateData = await this.calculateReliefEligibility(mergedData);

      const dependent = await DependentRepository.findByIdAndUpdate(id, processedUpdateData, { new: true });
      return dependent;
    } catch (error) {
      console.error('Error in DependentService.updateDependent:', error);
      throw error;
    }
  }

  /**
   * Delete dependent record
   * @param {string} id - Dependent record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteDependent(id, userId) {
    try {
      // Check if dependent exists and belongs to user
      const existingDependent = await this.getDependentById(id, userId);
      if (!existingDependent) {
        return false;
      }

      await DependentRepository.findByIdAndDelete(id);
      return true;
    } catch (error) {
      console.error('Error in DependentService.deleteDependent:', error);
      throw error;
    }
  }

  /**
   * Get dependent relief summary for a user
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Dependent relief summary
   */
  static async getDependentReliefSummary(userId) {
    try {
      const dependents = await DependentRepository.find({ userId });

      const summary = {
        totalReliefAmount: 0,
        eligibleDependents: 0,
        reliefByRelationship: {},
        totalMedicalExpenses: 0,
        count: dependents.length
      };

      dependents.forEach(dependent => {
        summary.totalMedicalExpenses += dependent.medicalExpenses || 0;
        
        if (dependent.isEligibleForRelief) {
          summary.eligibleDependents += 1;
          summary.totalReliefAmount += dependent.reliefAmount || 0;

          if (!summary.reliefByRelationship[dependent.relationship]) {
            summary.reliefByRelationship[dependent.relationship] = {
              count: 0,
              totalRelief: 0,
              totalMedicalExpenses: 0
            };
          }

          summary.reliefByRelationship[dependent.relationship].count += 1;
          summary.reliefByRelationship[dependent.relationship].totalRelief += dependent.reliefAmount || 0;
          summary.reliefByRelationship[dependent.relationship].totalMedicalExpenses += dependent.medicalExpenses || 0;
        }
      });

      return summary;
    } catch (error) {
      console.error('Error in DependentService.getDependentReliefSummary:', error);
      throw error;
    }
  }

  /**
   * Get eligible dependents for tax relief
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Eligible dependent records
   */
  static async getEligibleDependents(userId) {
    try {
      const dependents = await DependentRepository.find(
        { userId, isEligibleForRelief: true },
        { sort: { relationship: 1, name: 1 } }
      );
      return dependents;
    } catch (error) {
      console.error('Error in DependentService.getEligibleDependents:', error);
      throw error;
    }
  }

  /**
   * Get dependents by relationship
   * @param {string} userId - User ID
   * @param {string} relationship - Relationship type
   * @returns {Promise<Array>} Dependent records
   */
  static async getDependentsByRelationship(userId, relationship) {
    try {
      const dependents = await DependentRepository.find(
        { userId, relationship },
        { sort: { name: 1 } }
      );
      return dependents;
    } catch (error) {
      console.error('Error in DependentService.getDependentsByRelationship:', error);
      throw error;
    }
  }

  /**
   * Get children dependents
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Children dependent records
   */
  static async getChildren(userId) {
    try {
      const children = await DependentRepository.find(
        { userId, relationship: 'child' },
        { sort: { dateOfBirth: -1 } }
      );
      return children;
    } catch (error) {
      console.error('Error in DependentService.getChildren:', error);
      throw error;
    }
  }

  /**
   * Bulk create dependent records
   * @param {Array} dependentDataArray - Array of dependent data
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Created dependent records
   */
  static async bulkCreateDependents(dependentDataArray, userId) {
    try {
      // Validate all dependent data
      for (const dependentData of dependentDataArray) {
        await this.validateDependentData({ ...dependentData, userId });
      }

      // Process and create dependents
      const processedData = await Promise.all(
        dependentDataArray.map(async (data) => {
          const processedItem = {
            ...data,
            userId,
            isDisabled: data.isDisabled || false,
            isStudent: data.isStudent || false,
            annualIncome: data.annualIncome || 0,
            medicalExpenses: data.medicalExpenses || 0,
            documents: data.documents || []
          };
          return await this.calculateReliefEligibility(processedItem);
        })
      );

      const dependents = await DependentRepository.insertMany(processedData);
      return dependents;
    } catch (error) {
      console.error('Error in DependentService.bulkCreateDependents:', error);
      throw error;
    }
  }

  /**
   * Get dependent statistics for dashboard
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Dependent statistics
   */
  static async getDependentStatistics(userId) {
    try {
      const dependents = await DependentRepository.find({ userId });

      const stats = {
        totalDependents: dependents.length,
        eligibleForRelief: 0,
        children: 0,
        students: 0,
        disabled: 0,
        totalReliefAmount: 0,
        totalMedicalExpenses: 0,
        averageAge: 0
      };

      let totalAge = 0;
      const currentDate = new Date();

      dependents.forEach(dependent => {
        if (dependent.isEligibleForRelief) {
          stats.eligibleForRelief += 1;
          stats.totalReliefAmount += dependent.reliefAmount || 0;
        }
        
        if (dependent.relationship === 'child') {
          stats.children += 1;
        }
        
        if (dependent.isStudent) {
          stats.students += 1;
        }
        
        if (dependent.isDisabled) {
          stats.disabled += 1;
        }
        
        stats.totalMedicalExpenses += dependent.medicalExpenses || 0;
        
        // Calculate age
        const birthDate = new Date(dependent.dateOfBirth);
        const age = currentDate.getFullYear() - birthDate.getFullYear();
        totalAge += age;
      });

      if (dependents.length > 0) {
        stats.averageAge = Math.round(totalAge / dependents.length);
      }

      return stats;
    } catch (error) {
      console.error('Error in DependentService.getDependentStatistics:', error);
      throw error;
    }
  }

  /**
   * Calculate relief eligibility and amount for a dependent
   * @param {Object} dependentData - Dependent data
   * @returns {Promise<Object>} Processed dependent data with relief calculations
   */
  static async calculateReliefEligibility(dependentData) {
    try {
      const processedData = { ...dependentData };
      let reliefAmount = 0;
      let isEligible = true;

      // Calculate age
      const currentDate = new Date();
      const birthDate = new Date(dependentData.dateOfBirth);
      const age = currentDate.getFullYear() - birthDate.getFullYear();

      // Apply relief rules based on relationship and other factors
      switch (dependentData.relationship) {
        case 'spouse':
          // Spouse relief - MYR 4,000
          reliefAmount = 4000;
          // Check if spouse has income above threshold
          if (dependentData.annualIncome > 4000) {
            isEligible = false;
            reliefAmount = 0;
          }
          break;
          
        case 'child':
          // Child relief varies by age and status
          if (age < 18) {
            reliefAmount = 2000; // MYR 2,000 for child under 18
          } else if (age >= 18 && dependentData.isStudent) {
            reliefAmount = 8000; // MYR 8,000 for child 18+ in education
          } else {
            isEligible = false;
            reliefAmount = 0;
          }
          
          // Additional relief for disabled child
          if (dependentData.isDisabled) {
            reliefAmount += 6000; // Additional MYR 6,000
          }
          break;
          
        case 'parent':
          // Parent relief - MYR 1,500
          reliefAmount = 1500;
          // Check if parent has income above threshold
          if (dependentData.annualIncome > 24000) {
            isEligible = false;
            reliefAmount = 0;
          }
          break;
          
        case 'sibling':
          // Sibling relief only if disabled or student under certain conditions
          if (dependentData.isDisabled) {
            reliefAmount = 3500; // MYR 3,500 for disabled sibling
          } else if (age < 18 || (dependentData.isStudent && age < 26)) {
            reliefAmount = 2000; // MYR 2,000 for young/student sibling
          } else {
            isEligible = false;
            reliefAmount = 0;
          }
          break;
          
        default:
          // Other relationships - case by case basis
          if (dependentData.isDisabled) {
            reliefAmount = 2000; // MYR 2,000 for disabled dependent
          } else {
            isEligible = false;
            reliefAmount = 0;
          }
          break;
      }

      processedData.isEligibleForRelief = isEligible;
      processedData.reliefAmount = reliefAmount;

      return processedData;
    } catch (error) {
      console.error('Error in DependentService.calculateReliefEligibility:', error);
      throw error;
    }
  }

  /**
   * Validate dependent data
   * @param {Object} dependentData - Dependent data to validate
   * @param {boolean} isUpdate - Whether this is an update operation
   * @throws {Error} If validation fails
   */
  static async validateDependentData(dependentData, isUpdate = false) {
    // Validate required fields for creation
    if (!isUpdate) {
      if (!dependentData.userId) {
        throw new Error('User ID is required');
      }
      if (!dependentData.name) {
        throw new Error('Dependent name is required');
      }
      if (!dependentData.relationship) {
        throw new Error('Relationship is required');
      }
      if (!dependentData.dateOfBirth) {
        throw new Error('Date of birth is required');
      }
    }

    // Validate date of birth
    if (dependentData.dateOfBirth) {
      const birthDate = new Date(dependentData.dateOfBirth);
      const currentDate = new Date();
      if (birthDate > currentDate) {
        throw new Error('Date of birth cannot be in the future');
      }
      
      // Check reasonable age limits
      const age = currentDate.getFullYear() - birthDate.getFullYear();
      if (age > 150) {
        throw new Error('Invalid date of birth - age too high');
      }
    }

    // Validate annual income
    if (dependentData.annualIncome !== undefined && dependentData.annualIncome < 0) {
      throw new Error('Annual income cannot be negative');
    }

    // Validate medical expenses
    if (dependentData.medicalExpenses !== undefined && dependentData.medicalExpenses < 0) {
      throw new Error('Medical expenses cannot be negative');
    }

    // Validate relationship type
    if (dependentData.relationship) {
      const validRelationships = ['spouse', 'child', 'parent', 'sibling', 'other'];
      if (!validRelationships.includes(dependentData.relationship)) {
        throw new Error('Invalid relationship type');
      }
    }

    // Validate education level
    if (dependentData.educationLevel) {
      const validEducationLevels = ['primary', 'secondary', 'tertiary', 'postgraduate', 'other'];
      if (!validEducationLevels.includes(dependentData.educationLevel)) {
        throw new Error('Invalid education level');
      }
    }

    // Validate documents array
    if (dependentData.documents && !Array.isArray(dependentData.documents)) {
      throw new Error('Documents must be an array');
    }

    // Business rule validations
    if (dependentData.isStudent && !dependentData.educationLevel) {
      throw new Error('Education level is required for students');
    }
  }
}

module.exports = DependentService;