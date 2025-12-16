const BaseRepository = require('./BaseRepository');
const FormTemplate = require('../models/FormTemplate');

/**
 * Form Template Repository
 * Handles all database operations for FormTemplate model
 */
class FormTemplateRepository extends BaseRepository {
    constructor() {
        super(FormTemplate);
    }

    /**
     * Find form template by custom ID (not MongoDB _id)
     * Returns the latest version (highest yearOfAssessment) by default
     * @param {string} templateId - Template ID
     * @returns {Promise<Object|null>} Form template or null
     */
    async findByTemplateId(templateId) {
        try {
            return await this.findOne({ id: templateId }, { sort: { yearOfAssessment: -1 } });
        } catch (error) {
            throw new Error(`Failed to find template by template ID: ${error.message}`);
        }
    }

    /**
     * Find form template by custom ID and year
     * @param {string} templateId - Template ID
     * @param {number} year - Year of assessment
     * @returns {Promise<Object|null>} Form template or null
     */
    async findByTemplateIdAndYear(templateId, year) {
        try {
            return await this.findOne({ id: templateId, yearOfAssessment: year });
        } catch (error) {
            throw new Error(`Failed to find template by template ID and year: ${error.message}`);
        }
    }

    /**
     * Find templates by year of assessment
     * @param {number} year - Year of assessment
     * @param {Object} options - Query options
     * @returns {Promise<Array>} Array of form templates
     */
    async findByYear(year, options = {}) {
        try {
            return await this.find({ yearOfAssessment: year }, options);
        } catch (error) {
            throw new Error(`Failed to find templates by year: ${error.message}`);
        }
    }

    /**
     * Update template by custom ID
     * @param {string} templateId - Template ID
     * @param {Object} updateData - Update data
     * @param {Object} options - Update options
     * @returns {Promise<Object|null>} Updated template or null
     */
    async updateByTemplateId(templateId, updateData, options = {}) {
        try {
            return await this.updateOne({ id: templateId }, updateData, options);
        } catch (error) {
            throw new Error(`Failed to update template by template ID: ${error.message}`);
        }
    }

    /**
     * Delete template by custom ID
     * @param {string} templateId - Template ID
     * @returns {Promise<Object|null>} Deleted template or null
     */
    async deleteByTemplateId(templateId) {
        try {
            return await this.deleteOne({ id: templateId });
        } catch (error) {
            throw new Error(`Failed to delete template by template ID: ${error.message}`);
        }
    }
}

module.exports = FormTemplateRepository;
