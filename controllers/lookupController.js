const LookupService = require('../services/lookupService');
const ApiResponse = require('../utils/apiResponse');

const svc = new LookupService();

async function listGroups(req, res) {
  try {
    const data = await svc.listGroups(req.query.category_id || null);
    return ApiResponse.success(res, data, 'Groups retrieved');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function getGroup(req, res) {
  try {
    const data = await svc.getGroup(req.params.slug);
    if (!data) return ApiResponse.notFound(res, 'Lookup Group');
    return ApiResponse.success(res, data, 'Group retrieved');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function createGroup(req, res) {
  try {
    const data = await svc.createGroup(req.body || {});
    return ApiResponse.created(res, data, 'Group created');
  } catch (error) {
    return ApiResponse.conflict(res, error.message);
  }
}

async function updateGroup(req, res) {
  try {
    const data = await svc.updateGroup(req.params.slug, req.body || {});
    if (!data) return ApiResponse.notFound(res, 'Lookup Group');
    return ApiResponse.success(res, data, 'Group updated');
  } catch (error) {
    return ApiResponse.conflict(res, error.message);
  }
}

async function deleteGroup(req, res) {
  try {
    const data = await svc.deleteGroup(req.params.slug);
    if (!data) return ApiResponse.notFound(res, 'Lookup Group');
    return ApiResponse.success(res, null, 'Group deleted');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function listItems(req, res) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = Math.max(1, Number(req.query.perPage) || 10);
    const q = req.query.q || null;
    const count = String(req.query.count || '').toLowerCase() === 'true';
    const result = await svc.listItems(req.params.slug, { page, perPage, q, count });
    if (count) return ApiResponse.success(res, result, 'Items retrieved');
    return ApiResponse.success(res, result, 'Items retrieved');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function getItem(req, res) {
  try {
    const data = await svc.getItem(req.params.slug, req.params.rowId);
    if (!data) return ApiResponse.notFound(res, 'Lookup Item');
    return ApiResponse.success(res, data, 'Item retrieved');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function createItem(req, res) {
  try {
    const data = await svc.createItem(req.params.slug, req.body || {});
    return ApiResponse.created(res, data, 'Item created');
  } catch (error) {
    // Return 409 Conflict for duplicate code errors
    if (error.message.includes('already exists')) {
      return ApiResponse.conflict(res, error.message);
    }
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function updateItem(req, res) {
  try {
    const data = await svc.updateItem(req.params.slug, req.params.rowId, req.body || {});
    if (!data) return ApiResponse.notFound(res, 'Lookup Item');
    return ApiResponse.success(res, data, 'Item updated');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function deleteItem(req, res) {
  try {
    const data = await svc.deleteItem(req.params.slug, req.params.rowId);
    if (!data) return ApiResponse.notFound(res, 'Lookup Item');
    return ApiResponse.success(res, null, 'Item deleted');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function getColumns(req, res) {
  try {
    const data = await svc.getTableColumns(req.params.slug);
    return ApiResponse.success(res, data, 'Columns retrieved');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

async function getSchema(req, res) {
  try {
    const data = await svc.getGroupSchema(req.params.slug);
    if (!data) return ApiResponse.notFound(res, 'Lookup Group');
    return ApiResponse.success(res, data, 'Schema retrieved');
  } catch (error) {
    return ApiResponse.internalError(res, null, error.message);
  }
}

module.exports = {
  listGroups,
  getGroup,
  createGroup,
  updateGroup,
  deleteGroup,
  listItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  getColumns,
  getSchema,
};

