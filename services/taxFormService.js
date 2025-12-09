const { TaxFormRepository, TaxFilingRepository } = require('../repositories');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Tax Form Service
 * Handles business logic for tax form operations
 */
class TaxFormService {
  /**
   * Create a new tax form
   * @param {Object} formData - Tax form data
   * @param {string} userId - User ID creating the form
   * @returns {Promise<Object>} Created tax form
   */
  static async createTaxForm(formData, userId) {
    const {
      formCode,
      formName,
      formType,
      taxYear,
      description,
      formStructure,
      validationRules,
      calculationRules,
      isActive,
      effectiveDate,
      expiryDate,
      version,
      metadata
    } = formData;

    // Check if tax form with same code and tax year already exists
    const taxFormRepo = new TaxFormRepository();
    const existingForm = await taxFormRepo.findByCodeAndYear(formCode, taxYear);
    if (existingForm) {
      throw new Error('TAX_FORM_CODE_EXISTS');
    }

    // Create tax form
    const taxForm = await taxFormRepo.create({
      formCode: formCode.toUpperCase(),
      formName,
      formType,
      taxYear,
      description: description || '',
      formStructure: formStructure || {},
      validationRules: validationRules || {},
      calculationRules: calculationRules || {},
      isActive: isActive !== undefined ? isActive : true,
      effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      version: version || '1.0',
      metadata: metadata || {},
      createdBy: userId,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return taxForm;
  }

  /**
   * Get tax forms with filtering and pagination
   * @param {Object} filters - Filter criteria
   * @param {Object} pagination - Pagination options
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax forms and pagination info
   */
  static async getTaxForms(filters, pagination, userRole, userId) {
    const { page, limit } = pagination;
    
    // Build query
    let query = {};
    
    // Apply filters
    if (filters.formCode) query.formCode = new RegExp(filters.formCode, 'i');
    if (filters.formType) query.formType = filters.formType;
    if (filters.taxYear) query.taxYear = filters.taxYear;
    if (filters.isActive !== undefined) query.isActive = filters.isActive;

    const taxFormRepo = new TaxFormRepository();
    const result = await taxFormRepo.paginate(query, {
      page,
      limit,
      sort: { taxYear: -1, formCode: 1 },
      populate: [
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    return {
      taxForms: result.docs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.totalDocs,
        pages: result.totalPages
      }
    };
  }

  /**
   * Get tax form by ID
   * @param {string} formId - Tax form ID
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax form
   */
  static async getTaxFormById(formId, userRole, userId) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findById(formId, {
      populate: [
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    return taxForm;
  }

  /**
   * Get tax form by code and tax year
   * @param {string} formCode - Tax form code
   * @param {number} taxYear - Tax year
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Tax form
   */
  static async getTaxFormByCode(formCode, taxYear, userRole, userId) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findByCodeAndYear(formCode.toUpperCase(), taxYear, {
      populate: [
        { path: 'createdBy', select: 'firstName lastName email' }
      ]
    });

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    return taxForm;
  }

  /**
   * Update tax form
   * @param {string} formId - Tax form ID
   * @param {Object} updateData - Update data
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated tax form
   */
  static async updateTaxForm(formId, updateData, userRole, userId) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findById(formId);

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    // Update timestamp
    updateData.updatedAt = new Date();

    // Update tax form
    const updatedForm = await taxFormRepo.update(formId, updateData);
    return updatedForm;
  }

  /**
   * Delete tax form
   * @param {string} formId - Tax form ID
   * @param {string} userRole - User role
   * @returns {Promise<boolean>} Success status
   */
  static async deleteTaxForm(formId, userRole) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findById(formId);

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    // Check if tax form is being used in any tax filings
    const taxFilingRepo = new TaxFilingRepository();
    const filings = await taxFilingRepo.find({ formCode: taxForm.formCode, taxYear: taxForm.taxYear });
    if (filings.length > 0) {
      throw new Error('TAX_FORM_IN_USE');
    }

    // Delete tax form
    await taxFormRepo.delete(formId);
    return true;
  }

  /**
   * Activate tax form
   * @param {string} formId - Tax form ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated tax form
   */
  static async activateTaxForm(formId, userId) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findById(formId);

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    // Update tax form to active
    const updatedForm = await taxFormRepo.update(formId, {
      isActive: true,
      updatedAt: new Date()
    });

    return updatedForm;
  }

  /**
   * Deactivate tax form
   * @param {string} formId - Tax form ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated tax form
   */
  static async deactivateTaxForm(formId, userId) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findById(formId);

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    // Update tax form to inactive
    const updatedForm = await taxFormRepo.update(formId, {
      isActive: false,
      updatedAt: new Date()
    });

    return updatedForm;
  }

  /**
   * Validate tax form data
   * @param {string} formId - Tax form ID
   * @param {Object} formData - Form data to validate
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Validation results
   */
  static async validateTaxFormData(formId, formData, userRole, userId) {
    const taxFormRepo = new TaxFormRepository();
    const taxForm = await taxFormRepo.findById(formId);

    if (!taxForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }

    // Perform validation using the form's validation rules
    const validationResults = this.performFormValidation(formData, taxForm.validationRules, taxForm.formStructure);
    
    return validationResults;
  }

  /**
   * Perform form validation
   * @param {Object} formData - Form data to validate
   * @param {Object} validationRules - Validation rules
   * @param {Object} formStructure - Form structure
   * @returns {Object} Validation results
   */
  static performFormValidation(formData, validationRules, formStructure) {
    const results = {
      isValid: true,
      errors: [],
      warnings: [],
      validatedFields: []
    };

    // If no validation rules defined, consider it valid
    if (!validationRules || Object.keys(validationRules).length === 0) {
      return results;
    }

    // Iterate through validation rules
    for (const [fieldPath, rules] of Object.entries(validationRules)) {
      const value = this.getNestedValue(formData, fieldPath);
      const fieldResult = {
        field: fieldPath,
        value,
        isValid: true,
        errors: [],
        warnings: []
      };

      // Required field validation
      if (rules.required && (value === undefined || value === null || value === '')) {
        fieldResult.isValid = false;
        fieldResult.errors.push(`${fieldPath} is required`);
        results.isValid = false;
      }

      // Type validation
      if (value !== undefined && value !== null && rules.type) {
        if (!this.validateFieldType(value, rules.type)) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${fieldPath} must be of type ${rules.type}`);
          results.isValid = false;
        }
      }

      // Format validation
      if (value && rules.format) {
        if (!this.validateFieldFormat(value, rules.format)) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${fieldPath} has invalid format`);
          results.isValid = false;
        }
      }

      // Range validation for numbers
      if (value !== undefined && value !== null && rules.range && typeof value === 'number') {
        if (rules.range.min !== undefined && value < rules.range.min) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${fieldPath} must be at least ${rules.range.min}`);
          results.isValid = false;
        }
        if (rules.range.max !== undefined && value > rules.range.max) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${fieldPath} must be at most ${rules.range.max}`);
          results.isValid = false;
        }
      }

      // Length validation for strings
      if (value && rules.length && typeof value === 'string') {
        if (rules.length.min !== undefined && value.length < rules.length.min) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${fieldPath} must be at least ${rules.length.min} characters`);
          results.isValid = false;
        }
        if (rules.length.max !== undefined && value.length > rules.length.max) {
          fieldResult.isValid = false;
          fieldResult.errors.push(`${fieldPath} must be at most ${rules.length.max} characters`);
          results.isValid = false;
        }
      }

      // Custom validation
      if (rules.customValidation) {
        try {
          const customResult = this.executeCustomValidation(value, rules.customValidation, formData);
          if (!customResult.isValid) {
            fieldResult.isValid = false;
            fieldResult.errors.push(customResult.message || `${fieldPath} failed custom validation`);
            results.isValid = false;
          }
        } catch (error) {
          fieldResult.warnings.push(`Custom validation failed for ${fieldPath}: ${error.message}`);
        }
      }

      results.validatedFields.push(fieldResult);
      results.errors.push(...fieldResult.errors);
      results.warnings.push(...fieldResult.warnings);
    }

    return results;
  }

  /**
   * Get nested value from object using dot notation
   * @param {Object} obj - Object to get value from
   * @param {string} path - Dot notation path
   * @returns {any} Value at path
   */
  static getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  /**
   * Validate field type
   * @param {any} value - Value to validate
   * @param {string} expectedType - Expected type
   * @returns {boolean} Whether type is valid
   */
  static validateFieldType(value, expectedType) {
    switch (expectedType) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number' && !isNaN(value);
      case 'boolean':
        return typeof value === 'boolean';
      case 'date':
        return value instanceof Date || !isNaN(Date.parse(value));
      case 'array':
        return Array.isArray(value);
      case 'object':
        return typeof value === 'object' && value !== null && !Array.isArray(value);
      default:
        return true;
    }
  }

  /**
   * Validate field format
   * @param {any} value - Value to validate
   * @param {string} format - Format to validate against
   * @returns {boolean} Whether format is valid
   */
  static validateFieldFormat(value, format) {
    const stringValue = String(value);
    
    switch (format) {
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stringValue);
      case 'phone':
        return /^[\+]?[1-9][\d]{0,15}$/.test(stringValue.replace(/[\s\-\(\)]/g, ''));
      case 'nric':
        return /^\d{6}-\d{2}-\d{4}$/.test(stringValue);
      case 'passport':
        return /^[A-Z]\d{8}$/.test(stringValue);
      case 'currency':
        return /^\d+(\.\d{1,2})?$/.test(stringValue);
      case 'percentage':
        return /^\d+(\.\d+)?%?$/.test(stringValue);
      case 'alphanumeric':
        return /^[a-zA-Z0-9]+$/.test(stringValue);
      case 'numeric':
        return /^\d+$/.test(stringValue);
      case 'tin':
        return /^\d{10}$/.test(stringValue); // Tax Identification Number
      default:
        return true;
    }
  }

  /**
   * Execute custom validation
   * @param {any} value - Value to validate
   * @param {Object} customValidation - Custom validation configuration
   * @param {Object} formData - Complete form data for context
   * @returns {Object} Validation result
   */
  static executeCustomValidation(value, customValidation, formData) {
    // This is a simplified implementation
    // In a real system, you might want to use a more sophisticated rule engine
    
    if (customValidation.type === 'conditional') {
      // Example: field is required only if another field has a specific value
      const conditionField = customValidation.conditionField;
      const conditionValue = customValidation.conditionValue;
      const actualConditionValue = this.getNestedValue(formData, conditionField);
      
      if (actualConditionValue === conditionValue) {
        if (value === undefined || value === null || value === '') {
          return {
            isValid: false,
            message: customValidation.message || 'Field is required based on condition'
          };
        }
      }
    }
    
    if (customValidation.type === 'calculation') {
      // Example: validate that calculated field matches expected value
      const expectedValue = this.calculateExpectedValue(customValidation.formula, formData);
      if (Math.abs(value - expectedValue) > 0.01) { // Allow small floating point differences
        return {
          isValid: false,
          message: customValidation.message || `Calculated value should be ${expectedValue}`
        };
      }
    }
    
    return { isValid: true };
  }

  /**
   * Calculate expected value based on formula
   * @param {string} formula - Formula to calculate
   * @param {Object} formData - Form data for calculation
   * @returns {number} Calculated value
   */
  static calculateExpectedValue(formula, formData) {
    // This is a simplified implementation
    // In a real system, you would use a proper expression parser
    
    // Replace field references with actual values
    let expression = formula;
    const fieldReferences = formula.match(/\{([^}]+)\}/g);
    
    if (fieldReferences) {
      fieldReferences.forEach(ref => {
        const fieldPath = ref.slice(1, -1); // Remove { and }
        const value = this.getNestedValue(formData, fieldPath) || 0;
        expression = expression.replace(ref, value);
      });
    }
    
    try {
      // WARNING: In production, use a safe expression evaluator
      // This is just for demonstration
      return eval(expression);
    } catch (error) {
      return 0;
    }
  }

  /**
   * Get tax form statistics
   * @param {Object} filters - Filter criteria
   * @param {string} userRole - User role
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Statistics
   */
  static async getTaxFormStatistics(filters, userRole, userId) {
    const taxFormRepo = new TaxFormRepository();
    
    // Build base query
    let baseQuery = {};
    
    // Apply filters
    if (filters.formType) baseQuery.formType = filters.formType;
    if (filters.taxYear) baseQuery.taxYear = filters.taxYear;
    if (filters.isActive !== undefined) baseQuery.isActive = filters.isActive;

    const statistics = await taxFormRepo.getStatistics(baseQuery);
    return statistics;
  }

  /**
   * Get active tax forms for a specific tax year
   * @param {number} taxYear - Tax year
   * @param {string} formType - Form type (optional)
   * @returns {Promise<Array>} Active tax forms
   */
  static async getActiveTaxFormsForYear(taxYear, formType = null) {
    const taxFormRepo = new TaxFormRepository();
    
    let query = {
      taxYear,
      isActive: true,
      $or: [
        { effectiveDate: { $lte: new Date() } },
        { effectiveDate: null }
      ],
      $or: [
        { expiryDate: { $gte: new Date() } },
        { expiryDate: null }
      ]
    };
    
    if (formType) {
      query.formType = formType;
    }
    
    const activeForms = await taxFormRepo.find(query, {
      sort: { formCode: 1 }
    });
    
    return activeForms;
  }

  /**
   * Get tax form versions
   * @param {string} formCode - Form code
   * @param {number} taxYear - Tax year
   * @returns {Promise<Array>} Tax form versions
   */
  static async getTaxFormVersions(formCode, taxYear) {
    const taxFormRepo = new TaxFormRepository();
    
    const versions = await taxFormRepo.find(
      { formCode: formCode.toUpperCase(), taxYear },
      {
        sort: { version: -1 },
        select: 'version isActive createdAt updatedAt'
      }
    );
    
    return versions;
  }

  /**
   * Clone tax form for new tax year
   * @param {string} formId - Source form ID
   * @param {number} newTaxYear - New tax year
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Cloned tax form
   */
  static async cloneTaxFormForNewYear(formId, newTaxYear, userId) {
    const taxFormRepo = new TaxFormRepository();
    const sourceForm = await taxFormRepo.findById(formId);
    
    if (!sourceForm) {
      throw new Error('TAX_FORM_NOT_FOUND');
    }
    
    // Check if form already exists for the new tax year
    const existingForm = await taxFormRepo.findByCodeAndYear(sourceForm.formCode, newTaxYear);
    if (existingForm) {
      throw new Error('TAX_FORM_CODE_EXISTS');
    }
    
    // Clone the form
    const clonedForm = await taxFormRepo.create({
      formCode: sourceForm.formCode,
      formName: sourceForm.formName,
      formType: sourceForm.formType,
      taxYear: newTaxYear,
      description: sourceForm.description,
      formStructure: sourceForm.formStructure,
      validationRules: sourceForm.validationRules,
      calculationRules: sourceForm.calculationRules,
      isActive: false, // New forms start as inactive
      effectiveDate: new Date(),
      expiryDate: sourceForm.expiryDate,
      version: sourceForm.version,
      metadata: { ...sourceForm.metadata, clonedFrom: formId },
      createdBy: userId,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    
    return clonedForm;
  }
}

module.exports = TaxFormService;