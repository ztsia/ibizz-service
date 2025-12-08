const ClientDocumentService = require('../services/clientDocumentService');
const { validationResult } = require('express-validator');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Create new document
 * @route POST /api/documents
 * @access Private
 */
const createDocument = ApiResponse.asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  try {
    const document = await ClientDocumentService.createDocument(req.body, req.user.id, req.user.role);
    return ApiResponse.created(res, document, 'Document created successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get all documents with filtering and pagination
 * @route GET /api/documents
 * @access Private
 */
const getDocuments = ApiResponse.asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    clientId,
    category,
    status,
    taxYear,
    isRequired,
    uploadedBy
  } = req.query;

  const filters = {
    clientId,
    category,
    status,
    taxYear,
    isRequired: isRequired !== undefined ? isRequired === 'true' : undefined,
    uploadedBy
  };

  const pagination = {
    page: parseInt(page),
    limit: parseInt(limit)
  };

  try {
    const result = await ClientDocumentService.getDocuments(filters, pagination, req.user.role, req.user.id);
    return ApiResponse.success(res, result, 'Documents retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get document by ID
 * @route GET /api/documents/:id
 * @access Private
 */
const getDocument = ApiResponse.asyncHandler(async (req, res) => {
  const { id } = req.params;

  try {
    const document = await ClientDocumentService.getDocumentById(id, req.user.role, req.user.id);
    return ApiResponse.success(res, document, 'Document retrieved successfully');
  } catch (error) {
    if (error.message === 'DOCUMENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Document not found');
    }
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Update document
 * @route PUT /api/documents/:id
 * @access Private
 */
const updateDocument = ApiResponse.asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const { id } = req.params;

  try {
    const document = await ClientDocumentService.updateDocument(id, req.body, req.user.role, req.user.id);
    return ApiResponse.success(res, document, 'Document updated successfully');
  } catch (error) {
    if (error.message === 'DOCUMENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Document not found');
    }
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Delete document (soft delete)
 * @route DELETE /api/documents/:id
 * @access Private
 */
const deleteDocument = ApiResponse.asyncHandler(async (req, res) => {
  const { id } = req.params;

  try {
    const result = await ClientDocumentService.deleteDocument(id, req.user.role, req.user.id);
    return ApiResponse.success(res, result, 'Document deleted successfully');
  } catch (error) {
    if (error.message === 'DOCUMENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Document not found');
    }
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get documents by category for a client
 * @route GET /api/clients/:clientId/documents/category/:category
 * @access Private
 */
const getDocumentsByCategory = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId, category } = req.params;

  try {
    const documents = await ClientDocumentService.getDocumentsByCategory(clientId, category, req.user.role, req.user.id);
    return ApiResponse.success(res, documents, 'Documents retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Get pending documents for a client
 * @route GET /api/clients/:clientId/documents/pending
 * @access Private
 */
const getPendingDocuments = ApiResponse.asyncHandler(async (req, res) => {
  const { clientId } = req.params;

  try {
    const documents = await ClientDocumentService.getPendingDocuments(clientId, req.user.role, req.user.id);
    return ApiResponse.success(res, documents, 'Pending documents retrieved successfully');
  } catch (error) {
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Update document status
 * @route PATCH /api/documents/:id/status
 * @access Private
 */
const updateDocumentStatus = ApiResponse.asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return ApiResponse.validationError(res, errors.array());
  }

  const { id } = req.params;
  const { status } = req.body;

  try {
    const document = await ClientDocumentService.updateDocumentStatus(id, status, req.user.role, req.user.id);
    return ApiResponse.success(res, document, 'Document status updated successfully');
  } catch (error) {
    if (error.message === 'DOCUMENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Document not found');
    }
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

/**
 * Restore deleted document
 * @route PATCH /api/documents/:id/restore
 * @access Private (Admin only)
 */
const restoreDocument = ApiResponse.asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Only admins can restore documents
  if (req.user.role !== 'admin') {
    return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED, 'Only administrators can restore documents');
  }

  try {
    const document = await ClientDocumentService.restoreDocument(id, req.user.role, req.user.id);
    return ApiResponse.success(res, document, 'Document restored successfully');
  } catch (error) {
    if (error.message === 'DOCUMENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.RESOURCE_NOT_FOUND, 'Document not found');
    }
    if (error.message === 'DOCUMENT_NOT_DELETED') {
      return ApiResponse.error(res, ERROR_CODES.BAD_REQUEST, 'Document is not deleted');
    }
    if (error.message === 'CLIENT_NOT_FOUND') {
      return ApiResponse.error(res, ERROR_CODES.CLIENT_NOT_FOUND);
    }
    if (error.message === 'ACCESS_DENIED') {
      return ApiResponse.error(res, ERROR_CODES.ACCESS_DENIED);
    }
    throw error;
  }
});

module.exports = {
  createDocument,
  getDocuments,
  getDocument,
  updateDocument,
  deleteDocument,
  getDocumentsByCategory,
  getPendingDocuments,
  updateDocumentStatus,
  restoreDocument
};