const FormFieldRepository = require('../repositories/formFieldRepository');
const UserRepository = require('../repositories/userRepository');
const AuditLogRepository = require('../repositories/auditLogRepository');
const mongoose = require('mongoose');
const ExcelJS = require('exceljs');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const fs = require('fs');
const path = require('path');

/**
 * Form Field Service
 * Handles business logic for form field and configuration operations
 */
class FormFieldService {
  constructor() {
    this.formFieldRepository = new FormFieldRepository();
    this.userRepository = new UserRepository();
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all form fields with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated form fields
   */
  async getAllFormFields(filters = {}, options = {}) {
    try {
      const formFields = await this.formFieldRepository.findWithPagination(filters, options);
      
      // Populate creator information
      for (let field of formFields.docs) {
        if (field.createdBy) {
          const creator = await this.userRepository.findById(field.createdBy);
          field.creator = creator ? {
            id: creator._id,
            name: creator.name,
            email: creator.email
          } : null;
        }
      }
      
      return formFields;
    } catch (error) {
      throw new Error(`Error retrieving form fields: ${error.message}`);
    }
  }

  /**
   * Get form field by ID
   * @param {string} id - Form field ID
   * @returns {Promise<Object|null>} Form field object
   */
  async getFormFieldById(id) {
    try {
      const formField = await this.formFieldRepository.findById(id);
      if (!formField) {
        return null;
      }

      // Populate creator information
      if (formField.createdBy) {
        const creator = await this.userRepository.findById(formField.createdBy);
        formField.creator = creator ? {
          id: creator._id,
          name: creator.name,
          email: creator.email
        } : null;
      }

      return formField;
    } catch (error) {
      throw new Error(`Error retrieving form field: ${error.message}`);
    }
  }

  /**
   * Create new form field
   * @param {Object} formFieldData - Form field data
   * @returns {Promise<Object>} Created form field
   */
  async createFormField(formFieldData) {
    try {
      // Validate field name uniqueness within form type
      const existingField = await this.formFieldRepository.findOne({
        fieldName: formFieldData.fieldName,
        formType: formFieldData.formType
      });
      
      if (existingField) {
        throw new Error('Field with this name already exists in the form type');
      }

      // Set default values
      formFieldData.status = formFieldData.status || 'active';
      formFieldData.isRequired = formFieldData.isRequired || false;
      
      // Set display order if not provided
      if (!formFieldData.displayOrder) {
        const lastField = await this.formFieldRepository.findOne(
          { formType: formFieldData.formType },
          { sort: { displayOrder: -1 } }
        );
        formFieldData.displayOrder = lastField ? lastField.displayOrder + 1 : 1;
      }

      // Validate field configuration
      const validation = await this.validateFieldConfiguration(formFieldData);
      if (!validation.isValid) {
        throw new Error(`Invalid field configuration: ${validation.errors.join(', ')}`);
      }

      const formField = await this.formFieldRepository.create(formFieldData);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: formFieldData.createdBy,
        action: 'CREATE_FORM_FIELD',
        resource: 'FormField',
        resourceId: formField._id,
        details: {
          fieldName: formFieldData.fieldName,
          formType: formFieldData.formType,
          fieldType: formFieldData.fieldType
        }
      });

      return formField;
    } catch (error) {
      throw new Error(`Error creating form field: ${error.message}`);
    }
  }

  /**
   * Update form field
   * @param {string} id - Form field ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated form field
   */
  async updateFormField(id, updateData) {
    try {
      const existingField = await this.formFieldRepository.findById(id);
      if (!existingField) {
        return null;
      }

      // Validate field name uniqueness if changed
      if (updateData.fieldName && updateData.fieldName !== existingField.fieldName) {
        const duplicateField = await this.formFieldRepository.findOne({
          fieldName: updateData.fieldName,
          formType: updateData.formType || existingField.formType,
          _id: { $ne: id }
        });
        
        if (duplicateField) {
          throw new Error('Field with this name already exists in the form type');
        }
      }

      // Validate field configuration if changed
      if (updateData.fieldType || updateData.validationRules || updateData.options) {
        const validation = await this.validateFieldConfiguration({
          ...existingField.toObject(),
          ...updateData
        });
        if (!validation.isValid) {
          throw new Error(`Invalid field configuration: ${validation.errors.join(', ')}`);
        }
      }

      const formField = await this.formFieldRepository.update(id, updateData);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: updateData.updatedBy,
        action: 'UPDATE_FORM_FIELD',
        resource: 'FormField',
        resourceId: id,
        details: {
          changes: updateData,
          previousData: existingField
        }
      });

      return formField;
    } catch (error) {
      throw new Error(`Error updating form field: ${error.message}`);
    }
  }

  /**
   * Delete form field
   * @param {string} id - Form field ID
   * @returns {Promise<Object|null>} Deleted form field
   */
  async deleteFormField(id) {
    try {
      const formField = await this.formFieldRepository.findById(id);
      if (!formField) {
        return null;
      }

      // Check for dependencies in conditional logic
      const dependentFields = await this.formFieldRepository.find({
        'conditionalLogic.conditions.fieldId': id
      });
      
      if (dependentFields.length > 0) {
        throw new Error('Cannot delete field that is referenced in conditional logic');
      }

      await this.formFieldRepository.delete(id);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: formField.updatedBy,
        action: 'DELETE_FORM_FIELD',
        resource: 'FormField',
        resourceId: id,
        details: {
          deletedData: formField
        }
      });

      return formField;
    } catch (error) {
      throw new Error(`Error deleting form field: ${error.message}`);
    }
  }

  /**
   * Get form fields by type
   * @param {string} formType - Form type
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Form fields by type
   */
  async getFormFieldsByType(formType, filters = {}, options = {}) {
    try {
      const typeFilters = { ...filters, formType };
      const formFields = await this.formFieldRepository.findWithPagination(typeFilters, options);
      
      return formFields;
    } catch (error) {
      throw new Error(`Error retrieving form fields by type: ${error.message}`);
    }
  }

  /**
   * Get form configuration
   * @param {string} formType - Form type
   * @param {string} version - Form version
   * @param {boolean} includeConditional - Include conditional logic
   * @returns {Promise<Object|null>} Form configuration
   */
  async getFormConfiguration(formType, version = 'latest', includeConditional = true) {
    try {
      const filters = {
        formType,
        status: 'active'
      };
      
      if (version && version !== 'latest') {
        filters.version = version;
      }
      
      const fields = await this.formFieldRepository.find(filters, {
        sort: { displayOrder: 1, fieldName: 1 }
      });
      
      if (fields.length === 0) {
        return null;
      }
      
      // Group fields by sections if they have section information
      const sections = {};
      const ungroupedFields = [];
      
      for (let field of fields) {
        const fieldConfig = {
          id: field._id,
          fieldName: field.fieldName,
          label: field.label,
          fieldType: field.fieldType,
          isRequired: field.isRequired,
          displayOrder: field.displayOrder,
          defaultValue: field.defaultValue,
          placeholder: field.placeholder,
          helpText: field.helpText,
          validationRules: field.validationRules,
          options: field.options
        };
        
        if (includeConditional && field.conditionalLogic) {
          fieldConfig.conditionalLogic = field.conditionalLogic;
        }
        
        if (field.section) {
          if (!sections[field.section]) {
            sections[field.section] = {
              name: field.section,
              fields: []
            };
          }
          sections[field.section].fields.push(fieldConfig);
        } else {
          ungroupedFields.push(fieldConfig);
        }
      }
      
      return {
        formType,
        version: version || 'latest',
        sections: Object.values(sections),
        fields: ungroupedFields,
        totalFields: fields.length,
        requiredFields: fields.filter(f => f.isRequired).length,
        generatedAt: new Date()
      };
    } catch (error) {
      throw new Error(`Error retrieving form configuration: ${error.message}`);
    }
  }

  /**
   * Validate form data against field definitions
   * @param {string} formType - Form type
   * @param {Object} formData - Form data to validate
   * @param {string} version - Form version
   * @returns {Promise<Object>} Validation result
   */
  async validateFormData(formType, formData, version = 'latest') {
    try {
      const config = await this.getFormConfiguration(formType, version, true);
      if (!config) {
        throw new Error('Form configuration not found');
      }
      
      const errors = [];
      const warnings = [];
      const validatedData = {};
      
      // Get all fields from sections and ungrouped fields
      const allFields = [
        ...config.fields,
        ...config.sections.flatMap(section => section.fields)
      ];
      
      // Validate each field
      for (let field of allFields) {
        const fieldValue = formData[field.fieldName];
        const fieldErrors = [];
        
        // Check required fields
        if (field.isRequired && (fieldValue === undefined || fieldValue === null || fieldValue === '')) {
          // Check conditional logic to see if field is actually required
          if (!field.conditionalLogic || this.evaluateConditionalLogic(field.conditionalLogic, formData)) {
            fieldErrors.push(`${field.label} is required`);
          }
        }
        
        // Validate field value if present
        if (fieldValue !== undefined && fieldValue !== null && fieldValue !== '') {
          const fieldValidation = this.validateFieldValue(field, fieldValue);
          if (!fieldValidation.isValid) {
            fieldErrors.push(...fieldValidation.errors);
          } else {
            validatedData[field.fieldName] = fieldValidation.value;
          }
        }
        
        if (fieldErrors.length > 0) {
          errors.push({
            field: field.fieldName,
            label: field.label,
            errors: fieldErrors
          });
        }
      }
      
      // Check for unknown fields
      const knownFields = allFields.map(f => f.fieldName);
      const unknownFields = Object.keys(formData).filter(key => !knownFields.includes(key));
      
      if (unknownFields.length > 0) {
        warnings.push({
          type: 'unknown_fields',
          message: `Unknown fields found: ${unknownFields.join(', ')}`,
          fields: unknownFields
        });
      }
      
      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        validatedData,
        formType,
        version,
        validatedAt: new Date()
      };
    } catch (error) {
      throw new Error(`Error validating form data: ${error.message}`);
    }
  }

  /**
   * Validate individual field value
   * @param {Object} field - Field definition
   * @param {*} value - Field value
   * @returns {Object} Validation result
   */
  validateFieldValue(field, value) {
    const errors = [];
    let processedValue = value;
    
    try {
      // Type-specific validation
      switch (field.fieldType) {
        case 'number':
          processedValue = parseFloat(value);
          if (isNaN(processedValue)) {
            errors.push(`${field.label} must be a valid number`);
          }
          break;
          
        case 'email':
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(value)) {
            errors.push(`${field.label} must be a valid email address`);
          }
          break;
          
        case 'date':
          const dateValue = new Date(value);
          if (isNaN(dateValue.getTime())) {
            errors.push(`${field.label} must be a valid date`);
          } else {
            processedValue = dateValue;
          }
          break;
          
        case 'select':
        case 'radio':
          if (field.options && field.options.length > 0) {
            const validOptions = field.options.map(opt => opt.value);
            if (!validOptions.includes(value)) {
              errors.push(`${field.label} must be one of: ${validOptions.join(', ')}`);
            }
          }
          break;
          
        case 'multiselect':
        case 'checkbox':
          if (Array.isArray(value) && field.options && field.options.length > 0) {
            const validOptions = field.options.map(opt => opt.value);
            const invalidValues = value.filter(v => !validOptions.includes(v));
            if (invalidValues.length > 0) {
              errors.push(`${field.label} contains invalid options: ${invalidValues.join(', ')}`);
            }
          }
          break;
      }
      
      // Apply validation rules
      if (field.validationRules && errors.length === 0) {
        const rules = field.validationRules;
        
        // String length validation
        if (rules.minLength && value.length < rules.minLength) {
          errors.push(`${field.label} must be at least ${rules.minLength} characters`);
        }
        if (rules.maxLength && value.length > rules.maxLength) {
          errors.push(`${field.label} must not exceed ${rules.maxLength} characters`);
        }
        
        // Number range validation
        if (field.fieldType === 'number' && !isNaN(processedValue)) {
          if (rules.min !== undefined && processedValue < rules.min) {
            errors.push(`${field.label} must be at least ${rules.min}`);
          }
          if (rules.max !== undefined && processedValue > rules.max) {
            errors.push(`${field.label} must not exceed ${rules.max}`);
          }
        }
        
        // Pattern validation
        if (rules.pattern) {
          const regex = new RegExp(rules.pattern);
          if (!regex.test(value)) {
            errors.push(`${field.label} format is invalid`);
          }
        }
        
        // Custom validation
        if (rules.custom && typeof rules.custom === 'function') {
          const customResult = rules.custom(value);
          if (customResult !== true) {
            errors.push(customResult || `${field.label} is invalid`);
          }
        }
      }
      
      return {
        isValid: errors.length === 0,
        errors,
        value: processedValue
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Error validating ${field.label}: ${error.message}`],
        value
      };
    }
  }

  /**
   * Evaluate conditional logic
   * @param {Object} conditionalLogic - Conditional logic configuration
   * @param {Object} formData - Current form data
   * @returns {boolean} Whether condition is met
   */
  evaluateConditionalLogic(conditionalLogic, formData) {
    try {
      if (!conditionalLogic || !conditionalLogic.conditions) {
        return true;
      }
      
      const { conditions, operator = 'AND' } = conditionalLogic;
      
      const results = conditions.map(condition => {
        const { fieldId, fieldName, operator: condOperator, value } = condition;
        const fieldValue = formData[fieldName || fieldId];
        
        switch (condOperator) {
          case 'equals':
            return fieldValue === value;
          case 'not_equals':
            return fieldValue !== value;
          case 'contains':
            return String(fieldValue).includes(value);
          case 'not_contains':
            return !String(fieldValue).includes(value);
          case 'greater_than':
            return parseFloat(fieldValue) > parseFloat(value);
          case 'less_than':
            return parseFloat(fieldValue) < parseFloat(value);
          case 'is_empty':
            return !fieldValue || fieldValue === '';
          case 'is_not_empty':
            return fieldValue && fieldValue !== '';
          case 'in':
            return Array.isArray(value) && value.includes(fieldValue);
          case 'not_in':
            return Array.isArray(value) && !value.includes(fieldValue);
          default:
            return true;
        }
      });
      
      if (operator === 'OR') {
        return results.some(result => result);
      } else {
        return results.every(result => result);
      }
    } catch (error) {
      console.error('Error evaluating conditional logic:', error);
      return true; // Default to showing field if evaluation fails
    }
  }

  /**
   * Validate field configuration
   * @param {Object} fieldData - Field data
   * @returns {Promise<Object>} Validation result
   */
  async validateFieldConfiguration(fieldData) {
    try {
      const errors = [];
      
      // Validate field type specific requirements
      switch (fieldData.fieldType) {
        case 'select':
        case 'multiselect':
        case 'radio':
        case 'checkbox':
          if (!fieldData.options || !Array.isArray(fieldData.options) || fieldData.options.length === 0) {
            errors.push('Options are required for select, multiselect, radio, and checkbox fields');
          } else {
            // Validate option structure
            for (let i = 0; i < fieldData.options.length; i++) {
              const option = fieldData.options[i];
              if (!option.value || !option.label) {
                errors.push(`Option ${i + 1}: value and label are required`);
              }
            }
          }
          break;
          
        case 'calculated':
          if (!fieldData.calculationFormula) {
            errors.push('Calculation formula is required for calculated fields');
          }
          break;
      }
      
      // Validate validation rules
      if (fieldData.validationRules) {
        const rules = fieldData.validationRules;
        
        if (rules.minLength !== undefined && rules.maxLength !== undefined) {
          if (rules.minLength > rules.maxLength) {
            errors.push('Minimum length cannot be greater than maximum length');
          }
        }
        
        if (rules.min !== undefined && rules.max !== undefined) {
          if (rules.min > rules.max) {
            errors.push('Minimum value cannot be greater than maximum value');
          }
        }
      }
      
      // Validate conditional logic
      if (fieldData.conditionalLogic && fieldData.conditionalLogic.conditions) {
        for (let i = 0; i < fieldData.conditionalLogic.conditions.length; i++) {
          const condition = fieldData.conditionalLogic.conditions[i];
          if (!condition.fieldName && !condition.fieldId) {
            errors.push(`Condition ${i + 1}: fieldName or fieldId is required`);
          }
          if (!condition.operator) {
            errors.push(`Condition ${i + 1}: operator is required`);
          }
        }
      }
      
      return {
        isValid: errors.length === 0,
        errors
      };
    } catch (error) {
      throw new Error(`Error validating field configuration: ${error.message}`);
    }
  }

  /**
   * Reorder form fields
   * @param {string} formType - Form type
   * @param {Array} fieldOrders - Array of field orders
   * @param {string} updatedBy - User who updated
   * @returns {Promise<Object>} Reorder result
   */
  async reorderFormFields(formType, fieldOrders, updatedBy) {
    const session = await mongoose.startSession();
    
    try {
      return await session.withTransaction(async () => {
        const results = {
          updated: 0,
          failed: 0,
          errors: []
        };
        
        for (let order of fieldOrders) {
          try {
            await this.formFieldRepository.update(order.fieldId, {
              displayOrder: order.displayOrder,
              updatedBy
            });
            results.updated++;
          } catch (error) {
            results.failed++;
            results.errors.push({
              fieldId: order.fieldId,
              error: error.message
            });
          }
        }
        
        // Log audit trail
        await this.auditLogRepository.create({
          userId: updatedBy,
          action: 'REORDER_FORM_FIELDS',
          resource: 'FormField',
          resourceId: null,
          details: {
            formType,
            fieldOrders,
            results
          }
        });
        
        return results;
      });
    } catch (error) {
      throw new Error(`Error reordering form fields: ${error.message}`);
    } finally {
      await session.endSession();
    }
  }

  /**
   * Clone form field
   * @param {string} fieldId - Field ID to clone
   * @param {Object} cloneOptions - Clone options
   * @param {string} clonedBy - User who cloned
   * @returns {Promise<Object|null>} Cloned field
   */
  async cloneFormField(fieldId, cloneOptions, clonedBy) {
    try {
      const originalField = await this.formFieldRepository.findById(fieldId);
      if (!originalField) {
        return null;
      }
      
      const clonedFieldData = {
        ...originalField.toObject(),
        _id: undefined,
        fieldName: cloneOptions.newFieldName,
        label: cloneOptions.newLabel,
        formType: cloneOptions.targetFormType || originalField.formType,
        createdBy: clonedBy,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      // Set new display order
      const lastField = await this.formFieldRepository.findOne(
        { formType: clonedFieldData.formType },
        { sort: { displayOrder: -1 } }
      );
      clonedFieldData.displayOrder = lastField ? lastField.displayOrder + 1 : 1;
      
      const clonedField = await this.createFormField(clonedFieldData);
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: clonedBy,
        action: 'CLONE_FORM_FIELD',
        resource: 'FormField',
        resourceId: clonedField._id,
        details: {
          originalFieldId: fieldId,
          newFieldName: cloneOptions.newFieldName,
          targetFormType: cloneOptions.targetFormType
        }
      });
      
      return clonedField;
    } catch (error) {
      throw new Error(`Error cloning form field: ${error.message}`);
    }
  }

  /**
   * Get form field options
   * @param {string} fieldId - Field ID
   * @param {string} search - Search query
   * @param {number} limit - Result limit
   * @returns {Promise<Object|null>} Field options
   */
  async getFormFieldOptions(fieldId, search, limit = 50) {
    try {
      const field = await this.formFieldRepository.findById(fieldId);
      if (!field) {
        return null;
      }
      
      let options = field.options || [];
      
      // Apply search filter
      if (search) {
        const searchLower = search.toLowerCase();
        options = options.filter(option => 
          option.label.toLowerCase().includes(searchLower) ||
          option.value.toLowerCase().includes(searchLower)
        );
      }
      
      // Apply limit
      if (limit > 0) {
        options = options.slice(0, limit);
      }
      
      return {
        fieldId,
        fieldName: field.fieldName,
        fieldType: field.fieldType,
        options,
        totalOptions: field.options ? field.options.length : 0,
        filteredCount: options.length
      };
    } catch (error) {
      throw new Error(`Error retrieving form field options: ${error.message}`);
    }
  }

  /**
   * Update form field options
   * @param {string} fieldId - Field ID
   * @param {Array} options - New options
   * @param {string} updatedBy - User who updated
   * @returns {Promise<Object|null>} Updated field
   */
  async updateFormFieldOptions(fieldId, options, updatedBy) {
    try {
      const field = await this.formFieldRepository.findById(fieldId);
      if (!field) {
        return null;
      }
      
      // Validate options structure
      for (let i = 0; i < options.length; i++) {
        const option = options[i];
        if (!option.value || !option.label) {
          throw new Error(`Option ${i + 1}: value and label are required`);
        }
      }
      
      const updatedField = await this.formFieldRepository.update(fieldId, {
        options,
        updatedBy
      });
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: updatedBy,
        action: 'UPDATE_FORM_FIELD_OPTIONS',
        resource: 'FormField',
        resourceId: fieldId,
        details: {
          previousOptions: field.options,
          newOptions: options
        }
      });
      
      return updatedField;
    } catch (error) {
      throw new Error(`Error updating form field options: ${error.message}`);
    }
  }

  /**
   * Get conditional logic for field
   * @param {string} fieldId - Field ID
   * @returns {Promise<Object|null>} Conditional logic
   */
  async getConditionalLogic(fieldId) {
    try {
      const field = await this.formFieldRepository.findById(fieldId);
      if (!field) {
        return null;
      }
      
      return {
        fieldId,
        fieldName: field.fieldName,
        conditionalLogic: field.conditionalLogic || null
      };
    } catch (error) {
      throw new Error(`Error retrieving conditional logic: ${error.message}`);
    }
  }

  /**
   * Update conditional logic for field
   * @param {string} fieldId - Field ID
   * @param {Object} conditionalLogic - Conditional logic
   * @param {string} updatedBy - User who updated
   * @returns {Promise<Object|null>} Updated field
   */
  async updateConditionalLogic(fieldId, conditionalLogic, updatedBy) {
    try {
      const field = await this.formFieldRepository.findById(fieldId);
      if (!field) {
        return null;
      }
      
      const updatedField = await this.formFieldRepository.update(fieldId, {
        conditionalLogic,
        updatedBy
      });
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: updatedBy,
        action: 'UPDATE_CONDITIONAL_LOGIC',
        resource: 'FormField',
        resourceId: fieldId,
        details: {
          previousLogic: field.conditionalLogic,
          newLogic: conditionalLogic
        }
      });
      
      return updatedField;
    } catch (error) {
      throw new Error(`Error updating conditional logic: ${error.message}`);
    }
  }

  /**
   * Get form types
   * @returns {Promise<Array>} Form types
   */
  async getFormTypes() {
    try {
      const formTypes = await this.formFieldRepository.aggregate([
        {
          $group: {
            _id: '$formType',
            fieldCount: { $sum: 1 },
            activeFields: {
              $sum: {
                $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
              }
            },
            requiredFields: {
              $sum: {
                $cond: ['$isRequired', 1, 0]
              }
            }
          }
        },
        {
          $project: {
            formType: '$_id',
            fieldCount: 1,
            activeFields: 1,
            requiredFields: 1,
            _id: 0
          }
        },
        { $sort: { formType: 1 } }
      ]);
      
      return formTypes;
    } catch (error) {
      throw new Error(`Error retrieving form types: ${error.message}`);
    }
  }

  /**
   * Get field types
   * @returns {Promise<Array>} Field types
   */
  async getFieldTypes() {
    try {
      const fieldTypes = await this.formFieldRepository.aggregate([
        {
          $group: {
            _id: '$fieldType',
            count: { $sum: 1 },
            activeCount: {
              $sum: {
                $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
              }
            }
          }
        },
        {
          $project: {
            fieldType: '$_id',
            count: 1,
            activeCount: 1,
            _id: 0
          }
        },
        { $sort: { fieldType: 1 } }
      ]);
      
      return fieldTypes;
    } catch (error) {
      throw new Error(`Error retrieving field types: ${error.message}`);
    }
  }

  /**
   * Import form fields from file
   * @param {Buffer} fileBuffer - File buffer
   * @param {string} mimeType - File MIME type
   * @param {string} formType - Target form type
   * @param {boolean} validateOnly - Whether to only validate
   * @param {string} importedBy - User who imported
   * @returns {Promise<Object>} Import result
   */
  async importFormFields(fileBuffer, mimeType, formType, validateOnly = false, importedBy) {
    try {
      let fieldsData = [];
      
      // Parse file based on type
      if (mimeType === 'application/json') {
        fieldsData = JSON.parse(fileBuffer.toString());
      } else if (mimeType === 'text/csv' || mimeType === 'application/vnd.ms-excel') {
        // Parse CSV/Excel (simplified implementation)
        const csvData = fileBuffer.toString();
        const lines = csvData.split('\n');
        const headers = lines[0].split(',');
        
        for (let i = 1; i < lines.length; i++) {
          if (lines[i].trim()) {
            const values = lines[i].split(',');
            const field = { formType };
            headers.forEach((header, index) => {
              const key = header.trim();
              let value = values[index]?.trim();
              
              // Parse special fields
              if (key === 'isRequired' || key === 'isReadonly') {
                value = value.toLowerCase() === 'true';
              } else if (key === 'displayOrder') {
                value = parseInt(value) || 1;
              } else if (key === 'options' || key === 'validationRules' || key === 'conditionalLogic') {
                try {
                  value = JSON.parse(value);
                } catch (e) {
                  value = null;
                }
              }
              
              field[key] = value;
            });
            fieldsData.push(field);
          }
        }
      } else {
        throw new Error('Unsupported file format');
      }
      
      const results = {
        total: fieldsData.length,
        valid: 0,
        invalid: 0,
        created: 0,
        errors: [],
        validationResults: []
      };
      
      // Validate each field
      for (let i = 0; i < fieldsData.length; i++) {
        const fieldData = fieldsData[i];
        const validation = await this.validateFieldConfiguration(fieldData);
        
        results.validationResults.push({
          index: i + 1,
          fieldName: fieldData.fieldName,
          isValid: validation.isValid,
          errors: validation.errors
        });
        
        if (validation.isValid) {
          results.valid++;
          
          if (!validateOnly) {
            try {
              fieldData.createdBy = importedBy;
              await this.createFormField(fieldData);
              results.created++;
            } catch (error) {
              results.errors.push({
                index: i + 1,
                fieldName: fieldData.fieldName,
                error: error.message
              });
            }
          }
        } else {
          results.invalid++;
        }
      }
      
      return results;
    } catch (error) {
      throw new Error(`Error importing form fields: ${error.message}`);
    }
  }

  /**
   * Export form fields
   * @param {Object} filters - Filter criteria
   * @param {string} format - Export format
   * @returns {Promise<Object>} Export data
   */
  async exportFormFields(filters = {}, format = 'csv') {
    try {
      const formFields = await this.formFieldRepository.find(filters, {
        sort: { formType: 1, displayOrder: 1, fieldName: 1 }
      });
      
      if (formFields.length === 0) {
        return null;
      }
      
      const exportData = formFields.map(field => ({
        id: field._id,
        fieldName: field.fieldName,
        label: field.label,
        formType: field.formType,
        fieldType: field.fieldType,
        isRequired: field.isRequired,
        displayOrder: field.displayOrder,
        status: field.status,
        defaultValue: field.defaultValue,
        placeholder: field.placeholder,
        helpText: field.helpText,
        section: field.section,
        validationRules: JSON.stringify(field.validationRules),
        options: JSON.stringify(field.options),
        conditionalLogic: JSON.stringify(field.conditionalLogic),
        createdAt: field.createdAt,
        updatedAt: field.updatedAt
      }));
      
      if (format === 'json') {
        return {
          buffer: Buffer.from(JSON.stringify(exportData, null, 2)),
          filename: `form_fields_${Date.now()}.json`,
          contentType: 'application/json'
        };
      }
      
      if (format === 'csv') {
        const csvWriter = createCsvWriter({
          path: '',
          header: [
            { id: 'id', title: 'ID' },
            { id: 'fieldName', title: 'Field Name' },
            { id: 'label', title: 'Label' },
            { id: 'formType', title: 'Form Type' },
            { id: 'fieldType', title: 'Field Type' },
            { id: 'isRequired', title: 'Required' },
            { id: 'displayOrder', title: 'Display Order' },
            { id: 'status', title: 'Status' },
            { id: 'defaultValue', title: 'Default Value' },
            { id: 'placeholder', title: 'Placeholder' },
            { id: 'helpText', title: 'Help Text' },
            { id: 'section', title: 'Section' },
            { id: 'validationRules', title: 'Validation Rules' },
            { id: 'options', title: 'Options' },
            { id: 'conditionalLogic', title: 'Conditional Logic' },
            { id: 'createdAt', title: 'Created At' },
            { id: 'updatedAt', title: 'Updated At' }
          ]
        });
        
        const csvContent = await csvWriter.writeRecords(exportData);
        return {
          buffer: Buffer.from(csvContent),
          filename: `form_fields_${Date.now()}.csv`,
          contentType: 'text/csv'
        };
      }
      
      if (format === 'excel') {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Form Fields');
        
        worksheet.columns = [
          { header: 'ID', key: 'id', width: 25 },
          { header: 'Field Name', key: 'fieldName', width: 20 },
          { header: 'Label', key: 'label', width: 25 },
          { header: 'Form Type', key: 'formType', width: 20 },
          { header: 'Field Type', key: 'fieldType', width: 15 },
          { header: 'Required', key: 'isRequired', width: 10 },
          { header: 'Display Order', key: 'displayOrder', width: 12 },
          { header: 'Status', key: 'status', width: 10 },
          { header: 'Default Value', key: 'defaultValue', width: 15 },
          { header: 'Placeholder', key: 'placeholder', width: 20 },
          { header: 'Help Text', key: 'helpText', width: 30 },
          { header: 'Section', key: 'section', width: 15 },
          { header: 'Validation Rules', key: 'validationRules', width: 25 },
          { header: 'Options', key: 'options', width: 25 },
          { header: 'Conditional Logic', key: 'conditionalLogic', width: 25 },
          { header: 'Created At', key: 'createdAt', width: 20 },
          { header: 'Updated At', key: 'updatedAt', width: 20 }
        ];
        
        worksheet.addRows(exportData);
        
        const buffer = await workbook.xlsx.writeBuffer();
        return {
          buffer,
          filename: `form_fields_${Date.now()}.xlsx`,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        };
      }
      
      throw new Error('Unsupported export format');
    } catch (error) {
      throw new Error(`Error exporting form fields: ${error.message}`);
    }
  }

  /**
   * Get form field statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Grouping field
   * @returns {Promise<Object>} Form field statistics
   */
  async getFormFieldStats(filters = {}, groupBy = 'formType') {
    try {
      const stats = await this.formFieldRepository.aggregate([
        { $match: filters },
        {
          $group: {
            _id: `$${groupBy}`,
            count: { $sum: 1 },
            activeCount: {
              $sum: {
                $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
              }
            },
            requiredCount: {
              $sum: {
                $cond: ['$isRequired', 1, 0]
              }
            },
            avgDisplayOrder: { $avg: '$displayOrder' }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      
      // Get overall statistics
      const overallStats = await this.formFieldRepository.aggregate([
        { $match: filters },
        {
          $group: {
            _id: null,
            totalFields: { $sum: 1 },
            activeFields: {
              $sum: {
                $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
              }
            },
            requiredFields: {
              $sum: {
                $cond: ['$isRequired', 1, 0]
              }
            },
            fieldTypes: { $addToSet: '$fieldType' },
            formTypes: { $addToSet: '$formType' }
          }
        }
      ]);
      
      return {
        groupedStats: stats,
        overallStats: overallStats[0] || {},
        groupBy
      };
    } catch (error) {
      throw new Error(`Error retrieving form field statistics: ${error.message}`);
    }
  }

  /**
   * Search form fields
   * @param {string} searchQuery - Search query
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Search results
   */
  async searchFormFields(searchQuery, filters = {}, options = {}) {
    try {
      const searchFilters = {
        ...filters,
        $or: [
          { fieldName: { $regex: searchQuery, $options: 'i' } },
          { label: { $regex: searchQuery, $options: 'i' } },
          { description: { $regex: searchQuery, $options: 'i' } },
          { helpText: { $regex: searchQuery, $options: 'i' } }
        ]
      };
      
      const searchResults = await this.formFieldRepository.findWithPagination(searchFilters, options);
      
      // Add relevance scoring
      for (let field of searchResults.docs) {
        let score = 0;
        const query = searchQuery.toLowerCase();
        
        if (field.fieldName.toLowerCase().includes(query)) score += 3;
        if (field.label.toLowerCase().includes(query)) score += 2;
        if (field.description && field.description.toLowerCase().includes(query)) score += 1;
        if (field.helpText && field.helpText.toLowerCase().includes(query)) score += 1;
        
        field.relevanceScore = score;
      }
      
      // Sort by relevance score
      searchResults.docs.sort((a, b) => b.relevanceScore - a.relevanceScore);
      
      return searchResults;
    } catch (error) {
      throw new Error(`Error searching form fields: ${error.message}`);
    }
  }

  /**
   * Bulk update form fields
   * @param {Array} fieldIds - Array of field IDs
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Bulk update result
   */
  async bulkUpdateFormFields(fieldIds, updateData) {
    try {
      const results = {
        total: fieldIds.length,
        updated: 0,
        failed: 0,
        errors: []
      };
      
      for (let fieldId of fieldIds) {
        try {
          await this.updateFormField(fieldId, updateData);
          results.updated++;
        } catch (error) {
          results.failed++;
          results.errors.push({
            fieldId,
            error: error.message
          });
        }
      }
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: updateData.updatedBy,
        action: 'BULK_UPDATE_FORM_FIELDS',
        resource: 'FormField',
        resourceId: null,
        details: {
          fieldIds,
          updateData,
          results
        }
      });
      
      return results;
    } catch (error) {
      throw new Error(`Error bulk updating form fields: ${error.message}`);
    }
  }

  /**
   * Generate form schema
   * @param {string} formType - Form type
   * @param {string} version - Form version
   * @param {string} format - Schema format
   * @returns {Promise<Object|null>} Generated schema
   */
  async generateFormSchema(formType, version = 'latest', format = 'json-schema') {
    try {
      const config = await this.getFormConfiguration(formType, version, false);
      if (!config) {
        return null;
      }
      
      const allFields = [
        ...config.fields,
        ...config.sections.flatMap(section => section.fields)
      ];
      
      if (format === 'json-schema') {
        const schema = {
          $schema: 'http://json-schema.org/draft-07/schema#',
          type: 'object',
          title: `${formType} Form Schema`,
          properties: {},
          required: []
        };
        
        for (let field of allFields) {
          const fieldSchema = this.generateFieldSchema(field);
          schema.properties[field.fieldName] = fieldSchema;
          
          if (field.isRequired) {
            schema.required.push(field.fieldName);
          }
        }
        
        return schema;
      }
      
      // Add support for other schema formats (Yup, Joi) here
      throw new Error(`Unsupported schema format: ${format}`);
    } catch (error) {
      throw new Error(`Error generating form schema: ${error.message}`);
    }
  }

  /**
   * Generate field schema
   * @param {Object} field - Field definition
   * @returns {Object} Field schema
   */
  generateFieldSchema(field) {
    const schema = {
      title: field.label,
      description: field.helpText
    };
    
    switch (field.fieldType) {
      case 'text':
      case 'email':
      case 'password':
      case 'textarea':
        schema.type = 'string';
        if (field.fieldType === 'email') {
          schema.format = 'email';
        }
        break;
        
      case 'number':
        schema.type = 'number';
        break;
        
      case 'date':
        schema.type = 'string';
        schema.format = 'date';
        break;
        
      case 'datetime':
        schema.type = 'string';
        schema.format = 'date-time';
        break;
        
      case 'select':
      case 'radio':
        schema.type = 'string';
        if (field.options) {
          schema.enum = field.options.map(opt => opt.value);
        }
        break;
        
      case 'multiselect':
      case 'checkbox':
        schema.type = 'array';
        schema.items = {
          type: 'string'
        };
        if (field.options) {
          schema.items.enum = field.options.map(opt => opt.value);
        }
        break;
        
      case 'file':
        schema.type = 'string';
        schema.format = 'binary';
        break;
        
      default:
        schema.type = 'string';
    }
    
    // Apply validation rules
    if (field.validationRules) {
      const rules = field.validationRules;
      
      if (rules.minLength) schema.minLength = rules.minLength;
      if (rules.maxLength) schema.maxLength = rules.maxLength;
      if (rules.min) schema.minimum = rules.min;
      if (rules.max) schema.maximum = rules.max;
      if (rules.pattern) schema.pattern = rules.pattern;
    }
    
    if (field.defaultValue !== undefined) {
      schema.default = field.defaultValue;
    }
    
    return schema;
  }

  /**
   * Preview form
   * @param {string} formType - Form type
   * @param {string} version - Form version
   * @param {string} theme - Preview theme
   * @returns {Promise<Object|null>} Form preview
   */
  async previewForm(formType, version = 'latest', theme = 'default') {
    try {
      const config = await this.getFormConfiguration(formType, version, true);
      if (!config) {
        return null;
      }
      
      // Generate HTML preview (simplified)
      const preview = {
        formType,
        version,
        theme,
        config,
        html: this.generateFormHTML(config, theme),
        css: this.generateFormCSS(theme),
        javascript: this.generateFormJS(config),
        generatedAt: new Date()
      };
      
      return preview;
    } catch (error) {
      throw new Error(`Error generating form preview: ${error.message}`);
    }
  }

  /**
   * Generate form HTML
   * @param {Object} config - Form configuration
   * @param {string} theme - Theme
   * @returns {string} Generated HTML
   */
  generateFormHTML(config, theme) {
    let html = `<form class="form-${theme}" id="${config.formType}-form">\n`;
    
    // Add sections
    for (let section of config.sections) {
      html += `  <div class="form-section">\n`;
      html += `    <h3 class="section-title">${section.name}</h3>\n`;
      
      for (let field of section.fields) {
        html += this.generateFieldHTML(field, theme);
      }
      
      html += `  </div>\n`;
    }
    
    // Add ungrouped fields
    for (let field of config.fields) {
      html += this.generateFieldHTML(field, theme);
    }
    
    html += `  <div class="form-actions">\n`;
    html += `    <button type="submit" class="btn btn-primary">Submit</button>\n`;
    html += `    <button type="reset" class="btn btn-secondary">Reset</button>\n`;
    html += `  </div>\n`;
    html += `</form>`;
    
    return html;
  }

  /**
   * Generate field HTML
   * @param {Object} field - Field definition
   * @param {string} theme - Theme
   * @returns {string} Generated HTML
   */
  generateFieldHTML(field, theme) {
    let html = `    <div class="form-field field-${field.fieldType}" data-field="${field.fieldName}">\n`;
    html += `      <label for="${field.fieldName}" class="field-label">${field.label}`;
    
    if (field.isRequired) {
      html += ` <span class="required">*</span>`;
    }
    
    html += `</label>\n`;
    
    // Generate input based on field type
    switch (field.fieldType) {
      case 'text':
      case 'email':
      case 'password':
      case 'number':
      case 'date':
      case 'datetime':
      case 'time':
        html += `      <input type="${field.fieldType}" id="${field.fieldName}" name="${field.fieldName}"`;
        if (field.placeholder) html += ` placeholder="${field.placeholder}"`;
        if (field.defaultValue) html += ` value="${field.defaultValue}"`;
        if (field.isRequired) html += ` required`;
        html += ` class="form-input" />\n`;
        break;
        
      case 'textarea':
        html += `      <textarea id="${field.fieldName}" name="${field.fieldName}"`;
        if (field.placeholder) html += ` placeholder="${field.placeholder}"`;
        if (field.isRequired) html += ` required`;
        html += ` class="form-textarea">${field.defaultValue || ''}</textarea>\n`;
        break;
        
      case 'select':
        html += `      <select id="${field.fieldName}" name="${field.fieldName}"`;
        if (field.isRequired) html += ` required`;
        html += ` class="form-select">\n`;
        
        if (field.options) {
          for (let option of field.options) {
            html += `        <option value="${option.value}"`;
            if (option.isDefault || option.value === field.defaultValue) html += ` selected`;
            html += `>${option.label}</option>\n`;
          }
        }
        
        html += `      </select>\n`;
        break;
        
      case 'radio':
        if (field.options) {
          for (let option of field.options) {
            html += `      <div class="radio-option">\n`;
            html += `        <input type="radio" id="${field.fieldName}_${option.value}" name="${field.fieldName}" value="${option.value}"`;
            if (option.isDefault || option.value === field.defaultValue) html += ` checked`;
            if (field.isRequired) html += ` required`;
            html += ` class="form-radio" />\n`;
            html += `        <label for="${field.fieldName}_${option.value}">${option.label}</label>\n`;
            html += `      </div>\n`;
          }
        }
        break;
        
      case 'checkbox':
        if (field.options) {
          for (let option of field.options) {
            html += `      <div class="checkbox-option">\n`;
            html += `        <input type="checkbox" id="${field.fieldName}_${option.value}" name="${field.fieldName}" value="${option.value}"`;
            if (option.isDefault) html += ` checked`;
            html += ` class="form-checkbox" />\n`;
            html += `        <label for="${field.fieldName}_${option.value}">${option.label}</label>\n`;
            html += `      </div>\n`;
          }
        }
        break;
        
      case 'file':
        html += `      <input type="file" id="${field.fieldName}" name="${field.fieldName}"`;
        if (field.isRequired) html += ` required`;
        html += ` class="form-file" />\n`;
        break;
    }
    
    if (field.helpText) {
      html += `      <div class="field-help">${field.helpText}</div>\n`;
    }
    
    html += `    </div>\n`;
    
    return html;
  }

  /**
   * Generate form CSS
   * @param {string} theme - Theme
   * @returns {string} Generated CSS
   */
  generateFormCSS(theme) {
    const baseCSS = `
      .form-${theme} {
        max-width: 800px;
        margin: 0 auto;
        padding: 20px;
        font-family: Arial, sans-serif;
      }
      
      .form-section {
        margin-bottom: 30px;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        padding: 20px;
      }
      
      .section-title {
        margin: 0 0 20px 0;
        color: #333;
        border-bottom: 2px solid #007bff;
        padding-bottom: 10px;
      }
      
      .form-field {
        margin-bottom: 20px;
      }
      
      .field-label {
        display: block;
        margin-bottom: 5px;
        font-weight: bold;
        color: #555;
      }
      
      .required {
        color: #dc3545;
      }
      
      .form-input,
      .form-textarea,
      .form-select {
        width: 100%;
        padding: 10px;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 14px;
      }
      
      .form-input:focus,
      .form-textarea:focus,
      .form-select:focus {
        outline: none;
        border-color: #007bff;
        box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.25);
      }
      
      .radio-option,
      .checkbox-option {
        margin-bottom: 10px;
      }
      
      .form-radio,
      .form-checkbox {
        margin-right: 8px;
      }
      
      .field-help {
        font-size: 12px;
        color: #666;
        margin-top: 5px;
      }
      
      .form-actions {
        margin-top: 30px;
        text-align: center;
      }
      
      .btn {
        padding: 10px 20px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        margin: 0 10px;
        font-size: 14px;
      }
      
      .btn-primary {
        background-color: #007bff;
        color: white;
      }
      
      .btn-secondary {
        background-color: #6c757d;
        color: white;
      }
    `;
    
    return baseCSS;
  }

  /**
   * Generate form JavaScript
   * @param {Object} config - Form configuration
   * @returns {string} Generated JavaScript
   */
  generateFormJS(config) {
    const js = `
      document.addEventListener('DOMContentLoaded', function() {
        const form = document.getElementById('${config.formType}-form');
        
        // Form validation
        form.addEventListener('submit', function(e) {
          e.preventDefault();
          
          const formData = new FormData(form);
          const data = Object.fromEntries(formData.entries());
          
          // Basic validation
          const requiredFields = form.querySelectorAll('[required]');
          let isValid = true;
          
          requiredFields.forEach(field => {
            if (!field.value.trim()) {
              field.style.borderColor = '#dc3545';
              isValid = false;
            } else {
              field.style.borderColor = '#ddd';
            }
          });
          
          if (isValid) {
            console.log('Form data:', data);
            alert('Form submitted successfully!');
          } else {
            alert('Please fill in all required fields.');
          }
        });
        
        // Reset form
        form.addEventListener('reset', function() {
          const fields = form.querySelectorAll('input, textarea, select');
          fields.forEach(field => {
            field.style.borderColor = '#ddd';
          });
        });
      });
    `;
    
    return js;
  }
}

module.exports = FormFieldService;