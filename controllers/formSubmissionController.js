const FormService = require('../services/formService');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    Save or update form submission
 * @route   POST /api/forms/submissions
 * @access  Private
 */
exports.saveFormSubmission = ApiResponse.asyncHandler(async (req, res, next) => {
    const submission = await FormService.saveFormSubmission(req.body);
    return ApiResponse.success(res, submission, 'Form submission saved successfully', 201);
});

/**
 * @desc    Get form submission by ID
 * @route   GET /api/forms/submissions/:id
 * @access  Private
 */
exports.getFormSubmission = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const submission = await FormService.getFormSubmission(req.params.id);
        return ApiResponse.success(res, submission, 'Form submission retrieved successfully');
    } catch (error) {
        if (error.message === 'FORM_SUBMISSION_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Form submission with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Get submission by year
 * @route   GET /api/forms/submissions/year/:year
 * @access  Private
 * @query   companyIds - comma-separated list of company IDs to filter by
 */
exports.getSubmissionByYear = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const companyIds = req.query.companyIds ? req.query.companyIds.split(',').filter(Boolean) : null;
        const submission = await FormService.getSubmissionByYear(parseInt(req.params.year), companyIds);
        return ApiResponse.success(res, submission, 'Form submission retrieved successfully');
    } catch (error) {
        if (error.message === 'FORM_SUBMISSION_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `No form submission found for year ${req.params.year}`);
        }
        throw error;
    }
});

/**
 * @desc    Get latest submission
 * @route   GET /api/forms/submissions/latest
 * @access  Private
 * @query   companyIds - comma-separated list of company IDs to filter by
 */
exports.getLatestSubmission = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const companyIds = req.query.companyIds ? req.query.companyIds.split(',').filter(Boolean) : null;
        const submission = await FormService.getLatestSubmission(companyIds);
        return ApiResponse.success(res, submission, 'Latest form submission retrieved successfully');
    } catch (error) {
        if (error.message === 'FORM_SUBMISSION_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'No form submissions found');
        }
        throw error;
    }
});

/**
 * @desc    Get all submissions
 * @route   GET /api/forms/submissions
 * @access  Private
 * @query   companyIds - comma-separated list of company IDs to filter by
 */
exports.getAllSubmissions = ApiResponse.asyncHandler(async (req, res, next) => {
    const { page = 1, limit = 10, year, templateId, companyIds } = req.query;

    const filters = {};
    if (year) filters.year = parseInt(year);
    if (templateId) filters.templateId = templateId;
    if (companyIds) filters.companyIds = companyIds.split(',').filter(Boolean);

    const options = {
        page: parseInt(page),
        limit: parseInt(limit)
    };

    const result = await FormService.getAllSubmissions(filters, options);
    return ApiResponse.paginated(res, result.submissions, result.pagination, 'Form submissions retrieved successfully');
});

/**
 * @desc    Delete form submission
 * @route   DELETE /api/forms/submissions/:id
 * @access  Private
 */
exports.deleteFormSubmission = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        await FormService.deleteFormSubmission(req.params.id);
        return ApiResponse.success(res, null, 'Form submission deleted successfully');
    } catch (error) {
        if (error.message === 'FORM_SUBMISSION_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Form submission with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});
