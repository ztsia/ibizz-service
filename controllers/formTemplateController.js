const FormService = require('../services/formService');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Get form template by ID
 * @route   GET /api/forms/templates/:id
 * @query   year - Optional year of assessment (e.g., ?year=2025)
 * @access  Private
 */
exports.getFormTemplate = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const { year } = req.query;
        const parsedYear = year ? parseInt(year, 10) : undefined;

        console.log('[FormTemplate Controller] Request params:', { id: req.params.id, year: parsedYear });

        const template = await FormService.getFormTemplate(req.params.id, parsedYear);

        console.log('[FormTemplate Controller] Template retrieved:', {
            id: template.id,
            formName: template.formName,
            yearOfAssessment: template.yearOfAssessment,
            pagesCount: template.pages?.length || 0,
            hasPages: !!template.pages
        });

        return ApiResponse.success(res, template, 'Form template retrieved successfully');
    } catch (error) {
        console.error('[FormTemplate Controller] Error:', error.message);
        if (error.message === 'FORM_TEMPLATE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Form template with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Get all form templates
 * @route   GET /api/forms/templates
 * @access  Private
 */
exports.getAllTemplates = ApiResponse.asyncHandler(async (req, res, next) => {
    const { page = 1, limit = 10, yearOfAssessment } = req.query;

    const filters = {};
    if (yearOfAssessment) filters.yearOfAssessment = parseInt(yearOfAssessment);

    const options = {
        page: parseInt(page),
        limit: parseInt(limit)
    };

    const result = await FormService.getAllTemplates(filters, options);
    return ApiResponse.paginated(res, result.templates, result.pagination, 'Form templates retrieved successfully');
});

/**
 * @desc    Create form template
 * @route   POST /api/forms/templates
 * @access  Private (Admin only)
 */
exports.createFormTemplate = ApiResponse.asyncHandler(async (req, res, next) => {
    const template = await FormService.createFormTemplate(req.body);
    return ApiResponse.success(res, template, 'Template created successfully', 201);
});

/**
 * @desc    Update form template
 * @route   PUT /api/forms/templates/:id
 * @access  Private (Admin only)
 */
exports.updateFormTemplate = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const template = await FormService.updateFormTemplate(req.params.id, req.body);
        return ApiResponse.success(res, template, 'Template updated successfully');
    } catch (error) {
        if (error.message === 'FORM_TEMPLATE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Form template with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Delete form template
 * @route   DELETE /api/forms/templates/:id
 * @access  Private (Admin only)
 */
exports.deleteFormTemplate = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        await FormService.deleteFormTemplate(req.params.id);
        return ApiResponse.success(res, null, 'Template deleted successfully');
    } catch (error) {
        if (error.message === 'FORM_TEMPLATE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Form template with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});
