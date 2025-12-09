const express = require('express');
const { body, param, query } = require('express-validator');
const { auth } = require('../middleware/auth');
const {
  createDocument,
  getDocuments,
  getDocument,
  updateDocument,
  deleteDocument,
  getDocumentsByCategory,
  getPendingDocuments,
  updateDocumentStatus,
  restoreDocument
} = require('../controllers/clientDocumentController');

const router = express.Router();

// Validation middleware
const createDocumentValidation = [
  body('client')
    .isMongoId()
    .withMessage('Valid client ID is required'),
  body('documentName')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Document name must be between 1 and 255 characters'),
  body('fileName')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('File name must be between 1 and 255 characters'),
  body('filePath')
    .trim()
    .isLength({ min: 1 })
    .withMessage('File path is required'),
  body('fileSize')
    .isInt({ min: 1 })
    .withMessage('File size must be a positive integer'),
  body('mimeType')
    .trim()
    .isLength({ min: 1 })
    .withMessage('MIME type is required'),
  body('category')
    .isIn([
      'Group Information',
      'Company Information',
      'Completed Transactions',
      'Associated Persons',
      'Functions, Assets & Risks',
      'Additional Documents Required For Full TPD'
    ])
    .withMessage('Invalid category'),
  body('subCategory')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Sub category must not exceed 255 characters'),
  body('status')
    .optional()
    .isIn(['Pending', 'Available', 'Completed', 'In Progress'])
    .withMessage('Invalid status'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
  body('taxYear')
    .optional()
    .trim()
    .isLength({ max: 10 })
    .withMessage('Tax year must not exceed 10 characters'),
  body('isRequired')
    .optional()
    .isBoolean()
    .withMessage('isRequired must be a boolean'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Due date must be a valid date'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each tag must be between 1 and 50 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Notes must not exceed 2000 characters'),
  body('isConfidential')
    .optional()
    .isBoolean()
    .withMessage('isConfidential must be a boolean'),
  body('accessLevel')
    .optional()
    .isIn(['public', 'internal', 'confidential', 'restricted'])
    .withMessage('Invalid access level')
];

const updateDocumentValidation = [
  body('documentName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Document name must be between 1 and 255 characters'),
  body('category')
    .optional()
    .isIn([
      'Group Information',
      'Company Information',
      'Completed Transactions',
      'Associated Persons',
      'Functions, Assets & Risks',
      'Additional Documents Required For Full TPD'
    ])
    .withMessage('Invalid category'),
  body('subCategory')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Sub category must not exceed 255 characters'),
  body('status')
    .optional()
    .isIn(['Pending', 'Available', 'Completed', 'In Progress'])
    .withMessage('Invalid status'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
  body('taxYear')
    .optional()
    .trim()
    .isLength({ max: 10 })
    .withMessage('Tax year must not exceed 10 characters'),
  body('isRequired')
    .optional()
    .isBoolean()
    .withMessage('isRequired must be a boolean'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Due date must be a valid date'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each tag must be between 1 and 50 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Notes must not exceed 2000 characters'),
  body('isConfidential')
    .optional()
    .isBoolean()
    .withMessage('isConfidential must be a boolean'),
  body('accessLevel')
    .optional()
    .isIn(['public', 'internal', 'confidential', 'restricted'])
    .withMessage('Invalid access level')
];

const updateStatusValidation = [
  body('status')
    .isIn(['Pending', 'Available', 'Completed', 'In Progress'])
    .withMessage('Invalid status')
];

const mongoIdValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid document ID'),
];

const clientIdValidation = [
  param('clientId')
    .isMongoId()
    .withMessage('Invalid client ID'),
];

const categoryValidation = [
  param('category')
    .isIn([
      'Group Information',
      'Company Information',
      'Completed Transactions',
      'Associated Persons',
      'Functions, Assets & Risks',
      'Additional Documents Required For Full TPD'
    ])
    .withMessage('Invalid category')
];

const queryValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('clientId')
    .optional()
    .isMongoId()
    .withMessage('Invalid client ID'),
  query('category')
    .optional()
    .isIn([
      'Group Information',
      'Company Information',
      'Completed Transactions',
      'Associated Persons',
      'Functions, Assets & Risks',
      'Additional Documents Required For Full TPD'
    ])
    .withMessage('Invalid category'),
  query('status')
    .optional()
    .isIn(['Pending', 'Available', 'Completed', 'In Progress'])
    .withMessage('Invalid status'),
  query('isRequired')
    .optional()
    .isBoolean()
    .withMessage('isRequired must be a boolean'),
  query('uploadedBy')
    .optional()
    .isMongoId()
    .withMessage('Invalid user ID')
];

// Routes

// @route   POST /api/documents
// @desc    Create new document
// @access  Private
router.post('/', auth, createDocumentValidation, createDocument);

// @route   GET /api/documents
// @desc    Get all documents with filtering and pagination
// @access  Private
router.get('/', auth, queryValidation, getDocuments);

// @route   GET /api/documents/:id
// @desc    Get document by ID
// @access  Private
router.get('/:id', auth, mongoIdValidation, getDocument);

// @route   PUT /api/documents/:id
// @desc    Update document
// @access  Private
router.put('/:id', auth, mongoIdValidation, updateDocumentValidation, updateDocument);

// @route   DELETE /api/documents/:id
// @desc    Delete document (soft delete)
// @access  Private
router.delete('/:id', auth, mongoIdValidation, deleteDocument);

// @route   PATCH /api/documents/:id/status
// @desc    Update document status
// @access  Private
router.patch('/:id/status', auth, mongoIdValidation, updateStatusValidation, updateDocumentStatus);

// @route   PATCH /api/documents/:id/restore
// @desc    Restore deleted document
// @access  Private (Admin only)
router.patch('/:id/restore', auth, mongoIdValidation, restoreDocument);

// Client-specific document routes

// @route   GET /api/clients/:clientId/documents/category/:category
// @desc    Get documents by category for a client
// @access  Private
router.get('/clients/:clientId/category/:category', auth, clientIdValidation, categoryValidation, getDocumentsByCategory);

// @route   GET /api/clients/:clientId/documents/pending
// @desc    Get pending documents for a client
// @access  Private
router.get('/clients/:clientId/pending', auth, clientIdValidation, getPendingDocuments);

module.exports = router;