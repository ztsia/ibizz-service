const BaseRepository = require('./BaseRepository');
const FormSubmission = require('../models/FormSubmission');

/**
 * Form Submission Repository
 * Handles all database operations for FormSubmission model
 */
class FormSubmissionRepository extends BaseRepository {
    constructor() {
        super(FormSubmission);
    }

    /**
     * Find submission by custom submission ID
     * @param {string} submissionId - Submission ID
     * @returns {Promise<Object|null>} Form submission or null
     */
    async findBySubmissionId(submissionId) {
        try {
            return await this.findOne({ submissionId });
        } catch (error) {
            throw new Error(`Failed to find submission by submission ID: ${error.message}`);
        }
    }

    /**
     * Find submissions by year
     * @param {number} year - Year
     * @param {Object} options - Query options
     * @returns {Promise<Array>} Array of form submissions
     */
    async findByYear(year, options = {}) {
        try {
            const defaultOptions = { sort: { updatedAt: -1 }, ...options };
            return await this.find({ year }, defaultOptions);
        } catch (error) {
            throw new Error(`Failed to find submissions by year: ${error.message}`);
        }
    }

    /**
     * Find latest submission
     * @returns {Promise<Object|null>} Latest form submission or null
     */
    async findLatest() {
        try {
            return await this.findOne({}, { sort: { updatedAt: -1 } });
        } catch (error) {
            throw new Error(`Failed to find latest submission: ${error.message}`);
        }
    }

    /**
     * Find submissions by template ID
     * @param {string} templateId - Template ID
     * @param {Object} options - Query options
     * @returns {Promise<Array>} Array of form submissions
     */
    async findByTemplateId(templateId, options = {}) {
        try {
            const defaultOptions = { sort: { updatedAt: -1 }, ...options };
            return await this.find({ templateId }, defaultOptions);
        } catch (error) {
            throw new Error(`Failed to find submissions by template ID: ${error.message}`);
        }
    }

    /**
     * Update submission by custom submission ID
     * @param {string} submissionId - Submission ID
     * @param {Object} updateData - Update data
     * @param {Object} options - Update options
     * @returns {Promise<Object|null>} Updated submission or null
     */
    async updateBySubmissionId(submissionId, updateData, options = {}) {
        try {
            return await this.updateOne({ submissionId }, updateData, options);
        } catch (error) {
            throw new Error(`Failed to update submission by submission ID: ${error.message}`);
        }
    }

    /**
     * Delete submission by custom submission ID
     * @param {string} submissionId - Submission ID
     * @returns {Promise<Object|null>} Deleted submission or null
     */
    async deleteBySubmissionId(submissionId) {
        try {
            return await this.deleteOne({ submissionId });
        } catch (error) {
            throw new Error(`Failed to delete submission by submission ID: ${error.message}`);
        }
    }
}

module.exports = FormSubmissionRepository;
