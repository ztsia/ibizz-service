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
     * 
     * Logic:
     * 1. If submissionId is provided and exists, update it.
     * 2. If submissionId is not provided (or not found), check if a submission for the same templateId + year exists.
     *    - If yes, update that existing submission.
     *    - If no, create a new submission.
     */
    static async saveFormSubmission(submissionData) {
        const { submissionId, templateId, year, data } = submissionData;

        // Sanitize the submission data
        let sanitizedData = data;
        if (data && typeof data === 'object') {
            sanitizedData = {};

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
        }

        const sanitizedSubmissionData = {
            ...submissionData,
            data: sanitizedData,
        };

        // 1. If submissionId is provided, try to find and update it
        if (submissionId) {
            const existingSubmission = await formSubmissionRepo.findBySubmissionId(submissionId);
            if (existingSubmission) {
                console.log(`[FormService] Updating existing submission by submissionId: ${submissionId}`);
                return await formSubmissionRepo.updateBySubmissionId(submissionId, sanitizedSubmissionData);
            }
            // submissionId was provided but not found. Fall through to check by templateId+year.
            console.log(`[FormService] submissionId ${submissionId} not found, checking by templateId+year`);
        }

        // 2. Check if a submission for the same templateId + year + companyId already exists
        const companyId = submissionData.companyId;
        if (templateId && year !== undefined && year !== null) {
            const duplicateQuery = { templateId, year };
            // If companyId is provided, include it in the duplicate check
            if (companyId) {
                duplicateQuery.companyId = companyId;
            }
            const existingByYearAndTemplate = await formSubmissionRepo.findOne(duplicateQuery);
            if (existingByYearAndTemplate) {
                console.log(`[FormService] Found existing submission for templateId=${templateId}, year=${year}, companyId=${companyId}. Updating it.`);
                // Ensure we use the existing submission's ID to avoid validation errors
                sanitizedSubmissionData.submissionId = existingByYearAndTemplate.submissionId;
                return await formSubmissionRepo.updateBySubmissionId(existingByYearAndTemplate.submissionId, sanitizedSubmissionData);
            }
        }

        // 3. No existing submission found. Create a new one.
        // Generate submissionId for new submission
        sanitizedSubmissionData.submissionId = `${templateId}_${year}_${Date.now()}`;
        console.log(`[FormService] Creating new submission: ${sanitizedSubmissionData.submissionId}`);

        try {
            return await formSubmissionRepo.create(sanitizedSubmissionData);
        } catch (error) {
            // Handle duplicate key error (E11000) for templateId + year unique index
            if (error.code === 11000 || (error.message && error.message.includes('E11000'))) {
                console.warn(`[FormService] Race condition detected: Submission for templateId=${templateId}, year=${year} already exists.`);

                // Retry update on the existing record
                const existing = await formSubmissionRepo.findOne({ templateId, year });
                if (existing) {
                    console.log(`[FormService] Recovering from race condition: Updating existing submission ${existing.submissionId}`);
                    // Use the existing submissionId to update
                    sanitizedSubmissionData.submissionId = existing.submissionId;
                    return await formSubmissionRepo.updateBySubmissionId(existing.submissionId, sanitizedSubmissionData);
                }
            }
            // If it's not a duplicate key error or recovery failed, rethrow
            throw error;
        }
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
     * Get submission by year, optionally filtered by companyIds and templateId.
     * If no submission is found, returns a virtual (unsaved) submission object.
     * @param {number} year - Year to filter by
     * @param {string[]|null} companyIds - Optional array of company IDs to filter by
     * @param {string|null} templateId - Optional template ID to filter by
     */
    static async getSubmissionByYear(year, companyIds = null, templateId = null) {
        const query = { year };
        // If companyIds provided, filter by them using $in operator
        if (companyIds && companyIds.length > 0) {
            query.companyId = { $in: companyIds };
        }
        // If templateId provided, add to query
        if (templateId) {
            query.templateId = templateId;
        }
        const submissions = await formSubmissionRepo.find(query, { sort: { updatedAt: -1 } });

        if (!submissions || submissions.length === 0) {
            // Return a virtual (unsaved) submission instead of throwing 404
            // This allows the frontend to load an empty form and save it later
            return {
                templateId: templateId || null,
                year: year,
                companyId: companyIds && companyIds.length > 0 ? companyIds[0] : null,
                data: {},
                isNew: true, // Flag to indicate this is a new, unsaved submission
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
        }

        return submissions[0];
    }

    /**
     * Get latest submission, optionally filtered by companyIds
     * @param {string[]|null} companyIds - Optional array of company IDs to filter by
     */
    static async getLatestSubmission(companyIds = null) {
        let submission;
        if (companyIds && companyIds.length > 0) {
            // Find latest submission matching any of the companyIds
            submission = await formSubmissionRepo.findOne(
                { companyId: { $in: companyIds } },
                { sort: { updatedAt: -1 } }
            );
        } else {
            submission = await formSubmissionRepo.findLatest();
        }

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
        // Filter by companyIds using $in operator
        if (filters.companyIds && filters.companyIds.length > 0) {
            query.companyId = { $in: filters.companyIds };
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
