const BaseRepository = require('./BaseRepository');
const TaxForm = require('../models/TaxForm');

/**
 * Tax Form Repository
 * Handles all database operations for TaxForm model
 */
class TaxFormRepository extends BaseRepository {
  constructor() {
    super(TaxForm);
  }

  /**
   * Find tax form by form code
   * @param {string} formCode - Form code
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Tax form or null
   */
  async findByFormCode(formCode, options = {}) {
    try {
      return await this.findOne({ formCode }, options);
    } catch (error) {
      throw new Error(`Failed to find tax form by form code: ${error.message}`);
    }
  }

  /**
   * Find tax forms by tax year
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax forms
   */
  async findByTaxYear(taxYear, options = {}) {
    try {
      return await this.find({ taxYear }, options);
    } catch (error) {
      throw new Error(`Failed to find tax forms by tax year: ${error.message}`);
    }
  }

  /**
   * Find tax forms by form type
   * @param {string} formType - Form type (individual, corporate, partnership)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax forms
   */
  async findByFormType(formType, options = {}) {
    try {
      return await this.find({ formType }, options);
    } catch (error) {
      throw new Error(`Failed to find tax forms by form type: ${error.message}`);
    }
  }

  /**
   * Find active tax forms
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of active tax forms
   */
  async findActiveForms(options = {}) {
    try {
      return await this.find({ isActive: true }, options);
    } catch (error) {
      throw new Error(`Failed to find active tax forms: ${error.message}`);
    }
  }

  /**
   * Find tax forms by workflow definition
   * @param {string} workflowDefinitionId - Workflow definition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax forms
   */
  async findByWorkflowDefinition(workflowDefinitionId, options = {}) {
    try {
      return await this.find({ workflowDefinitionId }, options);
    } catch (error) {
      throw new Error(`Failed to find tax forms by workflow definition: ${error.message}`);
    }
  }

  /**
   * Find latest version of a form
   * @param {string} formCode - Form code
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Latest tax form version or null
   */
  async findLatestVersion(formCode, taxYear, options = {}) {
    try {
      return await this.findOne(
        { formCode, taxYear, isActive: true },
        {
          sort: { formVersion: -1 },
          ...options
        }
      );
    } catch (error) {
      throw new Error(`Failed to find latest form version: ${error.message}`);
    }
  }

  /**
   * Find tax forms by name pattern
   * @param {string} namePattern - Form name pattern
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching tax forms
   */
  async findByNamePattern(namePattern, options = {}) {
    try {
      const regex = new RegExp(namePattern, 'i');
      return await this.find({ formName: regex }, options);
    } catch (error) {
      throw new Error(`Failed to find tax forms by name pattern: ${error.message}`);
    }
  }

  /**
   * Search tax forms
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching tax forms
   */
  async searchForms(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { formName: regex },
          { formCode: regex },
          { description: regex }
        ]
      }, options);
    } catch (error) {
      throw new Error(`Failed to search tax forms: ${error.message}`);
    }
  }

  /**
   * Get available forms for entity type
   * @param {string} entityType - Entity type (individual, corporate, partnership)
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of available tax forms
   */
  async getAvailableFormsForEntity(entityType, taxYear, options = {}) {
    try {
      return await this.find({
        formType: entityType,
        taxYear,
        isActive: true
      }, {
        sort: { formName: 1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to get available forms for entity: ${error.message}`);
    }
  }

  /**
   * Activate tax form
   * @param {string} formId - Tax form ID
   * @returns {Promise<Object>} Updated tax form
   */
  async activateForm(formId) {
    try {
      return await this.update(formId, { isActive: true });
    } catch (error) {
      throw new Error(`Failed to activate tax form: ${error.message}`);
    }
  }

  /**
   * Deactivate tax form
   * @param {string} formId - Tax form ID
   * @returns {Promise<Object>} Updated tax form
   */
  async deactivateForm(formId) {
    try {
      return await this.update(formId, { isActive: false });
    } catch (error) {
      throw new Error(`Failed to deactivate tax form: ${error.message}`);
    }
  }

  /**
   * Update form schema
   * @param {string} formId - Tax form ID
   * @param {Object} formSchema - New form schema
   * @returns {Promise<Object>} Updated tax form
   */
  async updateFormSchema(formId, formSchema) {
    try {
      return await this.update(formId, { formSchema });
    } catch (error) {
      throw new Error(`Failed to update form schema: ${error.message}`);
    }
  }

  /**
   * Get form statistics
   * @returns {Promise<Object>} Form statistics
   */
  async getFormStats() {
    try {
      const stats = await this.aggregate([
        {
          $group: {
            _id: null,
            totalForms: { $sum: 1 },
            activeForms: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            individualForms: {
              $sum: { $cond: [{ $eq: ['$formType', 'individual'] }, 1, 0] }
            },
            corporateForms: {
              $sum: { $cond: [{ $eq: ['$formType', 'corporate'] }, 1, 0] }
            },
            partnershipForms: {
              $sum: { $cond: [{ $eq: ['$formType', 'partnership'] }, 1, 0] }
            }
          }
        }
      ]);

      const yearStats = await this.aggregate([
        {
          $group: {
            _id: '$taxYear',
            count: { $sum: 1 },
            activeForms: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: -1 } }
      ]);

      const typeStats = await this.aggregate([
        {
          $group: {
            _id: '$formType',
            count: { $sum: 1 },
            activeForms: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            }
          }
        }
      ]);

      return {
        summary: stats[0] || {
          totalForms: 0,
          activeForms: 0,
          individualForms: 0,
          corporateForms: 0,
          partnershipForms: 0
        },
        yearDistribution: yearStats,
        typeDistribution: typeStats
      };
    } catch (error) {
      throw new Error(`Failed to get form statistics: ${error.message}`);
    }
  }

  /**
   * Get forms with their field counts
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of forms with field counts
   */
  async getFormsWithFieldCounts(options = {}) {
    try {
      return await this.aggregate([
        { $match: options.match || {} },
        {
          $lookup: {
            from: 'formfields',
            localField: '_id',
            foreignField: 'taxFormId',
            as: 'fields'
          }
        },
        {
          $project: {
            formName: 1,
            formCode: 1,
            formVersion: 1,
            taxYear: 1,
            formType: 1,
            isActive: 1,
            fieldCount: { $size: '$fields' },
            requiredFieldCount: {
              $size: {
                $filter: {
                  input: '$fields',
                  cond: { $eq: ['$$this.isRequired', true] }
                }
              }
            }
          }
        },
        { $sort: { formName: 1 } }
      ]);
    } catch (error) {
      throw new Error(`Failed to get forms with field counts: ${error.message}`);
    }
  }

  /**
   * Clone form for new tax year
   * @param {string} formId - Source form ID
   * @param {number} newTaxYear - New tax year
   * @param {Object} updates - Optional updates to apply
   * @returns {Promise<Object>} Cloned tax form
   */
  async cloneFormForNewYear(formId, newTaxYear, updates = {}) {
    try {
      const sourceForm = await this.findById(formId);
      if (!sourceForm) {
        throw new Error('Source form not found');
      }

      const clonedFormData = {
        formName: sourceForm.formName,
        formCode: sourceForm.formCode,
        formVersion: '1.0', // Reset version for new year
        description: sourceForm.description,
        taxYear: newTaxYear,
        formType: sourceForm.formType,
        formSchema: sourceForm.formSchema,
        workflowDefinitionId: sourceForm.workflowDefinitionId,
        isActive: false, // Start as inactive
        ...updates
      };

      return await this.create(clonedFormData);
    } catch (error) {
      throw new Error(`Failed to clone form for new year: ${error.message}`);
    }
  }

  /**
   * Get form usage statistics
   * @param {string} formId - Form ID
   * @returns {Promise<Object>} Form usage statistics
   */
  async getFormUsageStats(formId) {
    try {
      const TaxFiling = require('../models/TaxFiling');
      
      const usageStats = await TaxFiling.aggregate([
        { $match: { taxFormId: formId } },
        {
          $group: {
            _id: null,
            totalUsage: { $sum: 1 },
            completedFilings: {
              $sum: { $cond: [{ $eq: ['$filingStatus', 'submitted'] }, 1, 0] }
            },
            draftFilings: {
              $sum: { $cond: [{ $eq: ['$filingStatus', 'draft'] }, 1, 0] }
            },
            avgProgress: { $avg: '$progressPercentage' },
            firstUsed: { $min: '$createdAt' },
            lastUsed: { $max: '$createdAt' }
          }
        }
      ]);

      return usageStats[0] || {
        totalUsage: 0,
        completedFilings: 0,
        draftFilings: 0,
        avgProgress: 0,
        firstUsed: null,
        lastUsed: null
      };
    } catch (error) {
      throw new Error(`Failed to get form usage statistics: ${error.message}`);
    }
  }

  /**
   * Find forms that need updates
   * @param {number} daysOld - Number of days to consider as old
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of forms that may need updates
   */
  async findFormsNeedingUpdates(daysOld = 365, options = {}) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);
      
      return await this.find({
        updatedAt: { $lt: cutoffDate },
        isActive: true
      }, options);
    } catch (error) {
      throw new Error(`Failed to find forms needing updates: ${error.message}`);
    }
  }
}

module.exports = TaxFormRepository;