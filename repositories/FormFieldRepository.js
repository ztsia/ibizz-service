const BaseRepository = require('./BaseRepository');
const FormField = require('../models/FormField');

/**
 * Form Field Repository
 * Handles all database operations for FormField model
 */
class FormFieldRepository extends BaseRepository {
  constructor() {
    super(FormField);
  }

  /**
   * Find form fields by tax form ID
   * @param {string} taxFormId - Tax form ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of form fields
   */
  async findByTaxFormId(taxFormId, options = {}) {
    try {
      return await this.find({ taxFormId }, {
        sort: { displayOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find form fields by tax form ID: ${error.message}`);
    }
  }

  /**
   * Find form fields by field type
   * @param {string} fieldType - Field type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of form fields
   */
  async findByFieldType(fieldType, options = {}) {
    try {
      return await this.find({ fieldType }, options);
    } catch (error) {
      throw new Error(`Failed to find form fields by field type: ${error.message}`);
    }
  }

  /**
   * Find required form fields
   * @param {string} taxFormId - Tax form ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of required form fields
   */
  async findRequiredFields(taxFormId = null, options = {}) {
    try {
      const query = { isRequired: true };
      if (taxFormId) {
        query.taxFormId = taxFormId;
      }
      
      return await this.find(query, {
        sort: { displayOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find required form fields: ${error.message}`);
    }
  }

  /**
   * Find form fields by section
   * @param {string} sectionName - Section name
   * @param {string} taxFormId - Tax form ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of form fields
   */
  async findBySection(sectionName, taxFormId = null, options = {}) {
    try {
      const query = { sectionName };
      if (taxFormId) {
        query.taxFormId = taxFormId;
      }
      
      return await this.find(query, {
        sort: { displayOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find form fields by section: ${error.message}`);
    }
  }

  /**
   * Find form fields by workflow step
   * @param {string} workflowStepId - Workflow step ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of form fields
   */
  async findByWorkflowStep(workflowStepId, options = {}) {
    try {
      return await this.find({ workflowStepId }, {
        sort: { displayOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find form fields by workflow step: ${error.message}`);
    }
  }

  /**
   * Find form field by field code
   * @param {string} fieldCode - Field code
   * @param {string} taxFormId - Tax form ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Form field or null
   */
  async findByFieldCode(fieldCode, taxFormId = null, options = {}) {
    try {
      const query = { fieldCode };
      if (taxFormId) {
        query.taxFormId = taxFormId;
      }
      
      return await this.findOne(query, options);
    } catch (error) {
      throw new Error(`Failed to find form field by field code: ${error.message}`);
    }
  }

  /**
   * Search form fields
   * @param {string} searchTerm - Search term
   * @param {string} taxFormId - Tax form ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching form fields
   */
  async searchFields(searchTerm, taxFormId = null, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      const query = {
        $or: [
          { fieldName: regex },
          { fieldCode: regex },
          { fieldDescription: regex },
          { sectionName: regex }
        ]
      };
      
      if (taxFormId) {
        query.taxFormId = taxFormId;
      }
      
      return await this.find(query, {
        sort: { displayOrder: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to search form fields: ${error.message}`);
    }
  }

  /**
   * Get form structure grouped by sections
   * @param {string} taxFormId - Tax form ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Form structure grouped by sections
   */
  async getFormStructure(taxFormId, options = {}) {
    try {
      const fields = await this.findByTaxFormId(taxFormId, options);
      
      const structure = {};
      fields.forEach(field => {
        const section = field.sectionName || 'General';
        if (!structure[section]) {
          structure[section] = [];
        }
        structure[section].push(field);
      });
      
      return structure;
    } catch (error) {
      throw new Error(`Failed to get form structure: ${error.message}`);
    }
  }

  /**
   * Update field validation rules
   * @param {string} fieldId - Field ID
   * @param {Object} validationRules - New validation rules
   * @returns {Promise<Object>} Updated form field
   */
  async updateValidationRules(fieldId, validationRules) {
    try {
      return await this.update(fieldId, { validationRules });
    } catch (error) {
      throw new Error(`Failed to update validation rules: ${error.message}`);
    }
  }

  /**
   * Update field display order
   * @param {string} fieldId - Field ID
   * @param {number} displayOrder - New display order
   * @returns {Promise<Object>} Updated form field
   */
  async updateDisplayOrder(fieldId, displayOrder) {
    try {
      return await this.update(fieldId, { displayOrder });
    } catch (error) {
      throw new Error(`Failed to update display order: ${error.message}`);
    }
  }

  /**
   * Bulk update display orders
   * @param {Array} fieldOrders - Array of {fieldId, displayOrder} objects
   * @returns {Promise<Array>} Array of update results
   */
  async bulkUpdateDisplayOrders(fieldOrders) {
    try {
      const operations = fieldOrders.map(({ fieldId, displayOrder }) => ({
        updateOne: {
          filter: { _id: fieldId },
          update: { displayOrder }
        }
      }));
      
      return await this.bulkWrite(operations);
    } catch (error) {
      throw new Error(`Failed to bulk update display orders: ${error.message}`);
    }
  }

  /**
   * Get field statistics for a form
   * @param {string} taxFormId - Tax form ID
   * @returns {Promise<Object>} Field statistics
   */
  async getFieldStats(taxFormId) {
    try {
      const stats = await this.aggregate([
        { $match: { taxFormId } },
        {
          $group: {
            _id: null,
            totalFields: { $sum: 1 },
            requiredFields: {
              $sum: { $cond: [{ $eq: ['$isRequired', true] }, 1, 0] }
            },
            optionalFields: {
              $sum: { $cond: [{ $eq: ['$isRequired', false] }, 1, 0] }
            },
            uniqueSections: { $addToSet: '$sectionName' },
            uniqueFieldTypes: { $addToSet: '$fieldType' }
          }
        },
        {
          $project: {
            totalFields: 1,
            requiredFields: 1,
            optionalFields: 1,
            sectionsCount: { $size: '$uniqueSections' },
            fieldTypesCount: { $size: '$uniqueFieldTypes' }
          }
        }
      ]);

      const sectionStats = await this.aggregate([
        { $match: { taxFormId } },
        {
          $group: {
            _id: '$sectionName',
            fieldCount: { $sum: 1 },
            requiredCount: {
              $sum: { $cond: [{ $eq: ['$isRequired', true] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      const typeStats = await this.aggregate([
        { $match: { taxFormId } },
        {
          $group: {
            _id: '$fieldType',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } }
      ]);

      return {
        summary: stats[0] || {
          totalFields: 0,
          requiredFields: 0,
          optionalFields: 0,
          sectionsCount: 0,
          fieldTypesCount: 0
        },
        sectionDistribution: sectionStats,
        typeDistribution: typeStats
      };
    } catch (error) {
      throw new Error(`Failed to get field statistics: ${error.message}`);
    }
  }

  /**
   * Clone fields from one form to another
   * @param {string} sourceFormId - Source form ID
   * @param {string} targetFormId - Target form ID
   * @param {Object} options - Clone options
   * @returns {Promise<Array>} Array of cloned fields
   */
  async cloneFieldsToForm(sourceFormId, targetFormId, options = {}) {
    try {
      const sourceFields = await this.findByTaxFormId(sourceFormId);
      
      const clonedFields = sourceFields.map(field => {
        const clonedField = field.toObject();
        delete clonedField._id;
        delete clonedField.createdAt;
        delete clonedField.updatedAt;
        
        clonedField.taxFormId = targetFormId;
        
        // Apply any field modifications from options
        if (options.fieldModifications) {
          Object.assign(clonedField, options.fieldModifications);
        }
        
        return clonedField;
      });
      
      return await this.createMany(clonedFields);
    } catch (error) {
      throw new Error(`Failed to clone fields to form: ${error.message}`);
    }
  }

  /**
   * Get fields with validation errors
   * @param {string} taxFormId - Tax form ID (optional)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of fields with potential validation issues
   */
  async getFieldsWithValidationIssues(taxFormId = null, options = {}) {
    try {
      const query = {
        $or: [
          { validationRules: { $exists: false } },
          { validationRules: null },
          { validationRules: {} },
          { fieldDescription: { $exists: false } },
          { fieldDescription: '' }
        ]
      };
      
      if (taxFormId) {
        query.taxFormId = taxFormId;
      }
      
      return await this.find(query, options);
    } catch (error) {
      throw new Error(`Failed to get fields with validation issues: ${error.message}`);
    }
  }

  /**
   * Get next display order for a section
   * @param {string} taxFormId - Tax form ID
   * @param {string} sectionName - Section name
   * @returns {Promise<number>} Next available display order
   */
  async getNextDisplayOrder(taxFormId, sectionName) {
    try {
      const lastField = await this.findOne(
        { taxFormId, sectionName },
        { sort: { displayOrder: -1 } }
      );
      
      return lastField ? lastField.displayOrder + 1 : 1;
    } catch (error) {
      throw new Error(`Failed to get next display order: ${error.message}`);
    }
  }

  /**
   * Reorder fields in a section
   * @param {string} taxFormId - Tax form ID
   * @param {string} sectionName - Section name
   * @returns {Promise<Object>} Reorder result
   */
  async reorderSectionFields(taxFormId, sectionName) {
    try {
      const fields = await this.find(
        { taxFormId, sectionName },
        { sort: { displayOrder: 1 } }
      );
      
      const operations = fields.map((field, index) => ({
        updateOne: {
          filter: { _id: field._id },
          update: { displayOrder: index + 1 }
        }
      }));
      
      return await this.bulkWrite(operations);
    } catch (error) {
      throw new Error(`Failed to reorder section fields: ${error.message}`);
    }
  }
}

module.exports = FormFieldRepository;