const FormTemplateRepository = require('../repositories/FormTemplateRepository');
const FormSubmissionRepository = require('../repositories/FormSubmissionRepository');

// Initialize repositories
const formTemplateRepo = new FormTemplateRepository();
const formSubmissionRepo = new FormSubmissionRepository();

/**
 * Form Service
 * Business logic for form templates and submissions
 */
class FormService {
    /**
     * Get form template by ID
     * If year is provided, returns template for that specific year.
     * Otherwise, returns the latest version (highest yearOfAssessment).
     * @param {string} templateId - Template ID
     * @param {number} [year] - Optional year of assessment
     */
    static async getFormTemplate(templateId, year) {
        let template;

        if (year !== undefined && year !== null) {
            template = await formTemplateRepo.findByTemplateIdAndYear(templateId, year);
        } else {
            template = await formTemplateRepo.findByTemplateId(templateId);
        }

        if (!template) {
            throw new Error('FORM_TEMPLATE_NOT_FOUND');
        }

        return template;
    }

    /**
     * Get all form templates
     */
    static async getAllTemplates(filters = {}, options = {}) {
        const { page = 1, limit = 10 } = options;

        const query = {};
        if (filters.yearOfAssessment) {
            query.yearOfAssessment = filters.yearOfAssessment;
        }

        const result = await formTemplateRepo.paginate(query, {
            page,
            limit,
            sort: { yearOfAssessment: -1, formName: 1 }
        });

        return {
            templates: result.docs,
            pagination: {
                page: result.page,
                limit: result.limit,
                total: result.totalDocs,
                pages: result.totalPages
            }
        };
    }

    /**
     * Create form template
     */
    static async createFormTemplate(templateData) {
        const template = await formTemplateRepo.create(templateData);
        return template;
    }

    /**
     * Update form template
     */
    static async updateFormTemplate(templateId, updateData) {
        const template = await formTemplateRepo.updateByTemplateId(templateId, updateData);

        if (!template) {
            throw new Error('FORM_TEMPLATE_NOT_FOUND');
        }

        return template;
    }

    /**
     * Delete form template
     */
    static async deleteFormTemplate(templateId) {
        const template = await formTemplateRepo.deleteByTemplateId(templateId);

        if (!template) {
            throw new Error('FORM_TEMPLATE_NOT_FOUND');
        }

        return template;
    }

    /**
     * Save or update form submission
     * Sanitizes data before saving:
     * - Filters out soft_delete items from array fields
     * - Removes _data suffix fields (used for formula calculations, not for persistence)
     */
    static async saveFormSubmission(submissionData) {
        const { submissionId, data } = submissionData;

        // Sanitize the submission data
        if (data && typeof data === 'object') {
            const sanitizedData = {};

            for (const [key, value] of Object.entries(data)) {
                // Skip _data suffix fields (used for formula calculations, not for persistence)
                if (key.endsWith('_data')) {
                    continue;
                }

                // If value is an array, filter out soft_delete items
                if (Array.isArray(value)) {
                    sanitizedData[key] = value.filter(item => {
                        // Keep items that are not soft_deleted
                        if (item && typeof item === 'object') {
                            return item.soft_delete !== true;
                        }
                        return true; // Keep primitive values
                    });
                } else {
                    sanitizedData[key] = value;
                }
            }

            submissionData.data = sanitizedData;
        }

        if (submissionId) {
            // Try to update existing submission
            const existingSubmission = await formSubmissionRepo.findBySubmissionId(submissionId);

            if (existingSubmission) {
                return await formSubmissionRepo.updateBySubmissionId(submissionId, submissionData);
            }
        }

        // Generate submissionId for new submission if not provided
        if (!submissionData.submissionId) {
            submissionData.submissionId = `${submissionData.templateId}_${submissionData.year}_${Date.now()}`;
        }

        // Create new submission
        return await formSubmissionRepo.create(submissionData);
    }

    /**
     * Get form submission by ID
     */
    static async getFormSubmission(submissionId) {
        const submission = await formSubmissionRepo.findBySubmissionId(submissionId);

        if (!submission) {
            throw new Error('FORM_SUBMISSION_NOT_FOUND');
        }

        return submission;
    }

    /**
     * Get submission by year
     */
    static async getSubmissionByYear(year) {
        const submissions = await formSubmissionRepo.findByYear(year);

        if (!submissions || submissions.length === 0) {
            throw new Error('FORM_SUBMISSION_NOT_FOUND');
        }

        return submissions[0];
    }

    /**
     * Get latest submission
     */
    static async getLatestSubmission() {
        const submission = await formSubmissionRepo.findLatest();

        if (!submission) {
            throw new Error('FORM_SUBMISSION_NOT_FOUND');
        }

        return submission;
    }

    /**
     * Get all submissions with pagination
     */
    static async getAllSubmissions(filters = {}, options = {}) {
        const { page = 1, limit = 10 } = options;

        const query = {};
        if (filters.year) {
            query.year = filters.year;
        }
        if (filters.templateId) {
            query.templateId = filters.templateId;
        }

        const result = await formSubmissionRepo.paginate(query, {
            page,
            limit,
            sort: { updatedAt: -1 }
        });

        return {
            submissions: result.docs,
            pagination: {
                page: result.page,
                limit: result.limit,
                total: result.totalDocs,
                pages: result.totalPages
            }
        };
    }

    /**
     * Delete form submission
     */
    static async deleteFormSubmission(submissionId) {
        const submission = await formSubmissionRepo.deleteBySubmissionId(submissionId);

        if (!submission) {
            throw new Error('FORM_SUBMISSION_NOT_FOUND');
        }

        return submission;
    }
}

module.exports = FormService;
