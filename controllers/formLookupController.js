const FormLookupService = require('../services/formLookupService');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * @desc    List items from a lookup table
 * @route   GET /api/form-lookup/data/:slug
 * @access  Private
 * @query   companyIds - comma-separated list of company IDs to filter by (for dynamic tables)
 */
exports.listItems = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const { page = 1, limit = 10, perPage, q, soft_delete, companyIds } = req.query;
        const options = {
            page: parseInt(page),
            limit: parseInt(perPage || limit), // Support both perPage and limit
            q,
            soft_delete,
            companyIds: companyIds ? companyIds.split(',').filter(Boolean) : null
        };

        const result = await FormLookupService.listItems(req.params.slug, options);
        return ApiResponse.paginated(res, result.items, result.pagination, 'Lookup items retrieved successfully');
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Get single item from lookup table
 * @route   GET /api/form-lookup/data/:slug/:id
 * @access  Private
 */
exports.getItem = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const item = await FormLookupService.getItem(req.params.slug, req.params.id);
        return ApiResponse.success(res, item, 'Lookup item retrieved successfully');
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        if (error.message === 'LOOKUP_ITEM_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Item with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Create item in lookup table
 * @route   POST /api/form-lookup/data/:slug
 * @access  Private
 */
exports.createItem = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        console.log(`[FormLookupController] createItem request received for slug: ${req.params.slug}`);
        console.log('[FormLookupController] Request body:', req.body);
        const item = await FormLookupService.createItem(req.params.slug, req.body);
        return ApiResponse.success(res, item, 'Lookup item created successfully', 201);
    } catch (error) {
        console.error('[FormLookupController] Error in createItem:', error);
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Update item in lookup table
 * @route   PUT /api/form-lookup/data/:slug/row/:id
 * @access  Private
 */
exports.updateItem = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const item = await FormLookupService.updateItem(req.params.slug, req.params.id, req.body);
        return ApiResponse.success(res, item, 'Lookup item updated successfully');
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        if (error.message === 'LOOKUP_ITEM_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Item with ID "${req.params.id}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Delete item from lookup table
 * @route   DELETE /api/form-lookup/data/:slug/:id
 * @access  Private
 */
exports.deleteItem = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        await FormLookupService.deleteItem(req.params.slug, req.params.id);
        return ApiResponse.success(res, null, 'Lookup item deleted successfully');
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        if (error.message === 'LOOKUP_ITEM_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Item with ID "${req.params.id}" not found`);
        }
        if (error.message === 'DELETE_FAILED') {
            return ApiResponse.error(res, ERROR_CODES.INTERNAL_ERROR, `Failed to delete item "${req.params.id}" - please try again`);
        }
        throw error;
    }
});

/**
 * @desc    Batch delete items from lookup table
 * @route   POST /api/form-lookup/data/:slug/batch-delete
 * @access  Private
 */
exports.deleteItems = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids)) {
            return ApiResponse.error(res, ERROR_CODES.VALIDATION_ERROR, 'IDs array is required');
        }

        const result = await FormLookupService.deleteItems(req.params.slug, ids);
        return ApiResponse.success(res, result, `${result.deleted} item(s) deleted successfully`);
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Batch soft delete items from lookup table (mark as deleted)
 * @route   POST /api/form-lookup/data/:slug/batch-soft-delete
 * @access  Private
 */
exports.bulkSoftDeleteItems = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids)) {
            return ApiResponse.error(res, ERROR_CODES.VALIDATION_ERROR, 'IDs array is required');
        }

        const result = await FormLookupService.bulkSoftDeleteItems(req.params.slug, ids);
        return ApiResponse.success(res, result, `${result.deleted} item(s) soft deleted successfully`);
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Batch restore items from lookup table (set soft_delete = false)
 * @route   POST /api/form-lookup/data/:slug/batch-restore
 * @access  Private
 */
exports.bulkRestoreItems = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids)) {
            return ApiResponse.error(res, ERROR_CODES.VALIDATION_ERROR, 'IDs array is required');
        }

        const result = await FormLookupService.bulkRestoreItems(req.params.slug, ids);
        return ApiResponse.success(res, result, `${result.restored} item(s) restored successfully`);
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        throw error;
    }
});

/**
 * @desc    Get table columns/schema
 * @route   GET /api/form-lookup/schema/:slug
 * @access  Private
 */
exports.getTableColumns = ApiResponse.asyncHandler(async (req, res, next) => {
    try {
        const schema = await FormLookupService.getTableColumns(req.params.slug);
        return ApiResponse.success(res, schema, 'Lookup table schema retrieved successfully');
    } catch (error) {
        if (error.message === 'LOOKUP_TABLE_NOT_FOUND') {
            return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, `Lookup table "${req.params.slug}" not found`);
        }
        throw error;
    }
});
