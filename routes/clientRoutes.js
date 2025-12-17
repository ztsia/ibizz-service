const express = require('express');
const { body, param } = require('express-validator');
const {
  createClient,
  getClients,
  getClient,
  updateClient,
  deleteClient,
  getClientHistory
} = require('../controllers/clientController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// Validation middleware - aligned with frontend form
const createClientValidation = [
  body('companyName')
    .trim()
    .notEmpty()
    .withMessage('Company name is required')
    .isLength({ max: 100 })
    .withMessage('Company name cannot exceed 100 characters'),
  body('businessCode')
    .notEmpty()
    .withMessage('Business code is required'),
  body('taxReferenceNo')
    .notEmpty()
    .withMessage('Tax reference number is required'),
];

const updateClientValidation = [
  body('companyName')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Company name cannot exceed 100 characters'),
  body('assignedPreparer')
    .optional()
    .isMongoId()
    .withMessage('Valid preparer ID is required'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean value')
];


const mongoIdValidation = [
  param('id')
    .isMongoId()
    .withMessage('Valid client ID is required'),
  param('dependentId')
    .optional()
    .isMongoId()
    .withMessage('Valid dependent ID is required')
];

// Routes
router.route('/')
  .get(getClients)
  .post(authorize('admin', 'tax_preparer'), createClientValidation, createClient);

router.route('/:id')
  .get(mongoIdValidation, getClient)
  .put(mongoIdValidation, updateClientValidation, updateClient)
  .delete(mongoIdValidation, authorize('admin'), deleteClient);

router.get('/:id/history', mongoIdValidation, getClientHistory);





module.exports = router;