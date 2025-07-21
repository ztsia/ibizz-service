const express = require('express');
const { body, param } = require('express-validator');
const {
  createClient,
  getClients,
  getClient,
  updateClient,
  deleteClient,
  getClientByUser,
  addDependent,
  updateDependent,
  removeDependent,
  addBankAccount
} = require('../controllers/clientController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// Validation middleware
const createClientValidation = [
  body('user')
    .isMongoId()
    .withMessage('Valid user ID is required'),
  body('clientType')
    .isIn(['individual', 'business', 'nonprofit'])
    .withMessage('Client type must be individual, business, or nonprofit'),
  body('taxId')
    .notEmpty()
    .withMessage('Tax ID is required')
    .isLength({ min: 9, max: 20 })
    .withMessage('Tax ID must be between 9 and 20 characters'),
  body('businessName')
    .if(body('clientType').isIn(['business', 'nonprofit']))
    .notEmpty()
    .withMessage('Business name is required for business and nonprofit clients')
    .isLength({ max: 100 })
    .withMessage('Business name cannot exceed 100 characters'),
  body('businessType')
    .if(body('clientType').isIn(['business', 'nonprofit']))
    .isIn(['sole_proprietorship', 'partnership', 'corporation', 's_corporation', 'llc', 'nonprofit'])
    .withMessage('Invalid business type'),
  body('filingStatus')
    .if(body('clientType').equals('individual'))
    .isIn(['single', 'married_filing_jointly', 'married_filing_separately', 'head_of_household', 'qualifying_widow'])
    .withMessage('Invalid filing status'),
  body('assignedPreparer')
    .optional()
    .isMongoId()
    .withMessage('Valid preparer ID is required')
];

const updateClientValidation = [
  body('clientType')
    .optional()
    .isIn(['individual', 'business', 'nonprofit'])
    .withMessage('Client type must be individual, business, or nonprofit'),
  body('taxId')
    .optional()
    .isLength({ min: 9, max: 20 })
    .withMessage('Tax ID must be between 9 and 20 characters'),
  body('businessName')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Business name cannot exceed 100 characters'),
  body('businessType')
    .optional()
    .isIn(['sole_proprietorship', 'partnership', 'corporation', 's_corporation', 'llc', 'nonprofit'])
    .withMessage('Invalid business type'),
  body('filingStatus')
    .optional()
    .isIn(['single', 'married_filing_jointly', 'married_filing_separately', 'head_of_household', 'qualifying_widow'])
    .withMessage('Invalid filing status'),
  body('assignedPreparer')
    .optional()
    .isMongoId()
    .withMessage('Valid preparer ID is required'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean value')
];

const dependentValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Dependent name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  body('relationship')
    .trim()
    .notEmpty()
    .withMessage('Relationship is required')
    .isLength({ max: 50 })
    .withMessage('Relationship cannot exceed 50 characters'),
  body('ssn')
    .optional()
    .matches(/^\d{3}-\d{2}-\d{4}$/)
    .withMessage('SSN must be in format XXX-XX-XXXX'),
  body('dateOfBirth')
    .isISO8601()
    .withMessage('Valid date of birth is required')
];

const bankAccountValidation = [
  body('accountType')
    .isIn(['checking', 'savings'])
    .withMessage('Account type must be checking or savings'),
  body('bankName')
    .trim()
    .notEmpty()
    .withMessage('Bank name is required')
    .isLength({ max: 100 })
    .withMessage('Bank name cannot exceed 100 characters'),
  body('routingNumber')
    .matches(/^\d{9}$/)
    .withMessage('Routing number must be 9 digits'),
  body('accountNumber')
    .trim()
    .notEmpty()
    .withMessage('Account number is required')
    .isLength({ min: 4, max: 20 })
    .withMessage('Account number must be between 4 and 20 characters'),
  body('isPrimary')
    .optional()
    .isBoolean()
    .withMessage('isPrimary must be a boolean value')
];

const mongoIdValidation = [
  param('id')
    .isMongoId()
    .withMessage('Valid client ID is required'),
  param('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid user ID is required'),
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

// Get client by user ID
router.get('/user/:userId', mongoIdValidation, getClientByUser);

// Dependent management routes
router.route('/:id/dependents')
  .post(mongoIdValidation, dependentValidation, addDependent);

router.route('/:id/dependents/:dependentId')
  .put(mongoIdValidation, dependentValidation, updateDependent)
  .delete(mongoIdValidation, removeDependent);

// Bank account management routes
router.post('/:id/bank-accounts', mongoIdValidation, bankAccountValidation, addBankAccount);

module.exports = router;