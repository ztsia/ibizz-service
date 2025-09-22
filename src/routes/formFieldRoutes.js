const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const {
  createFormField,
  getFormFields,
  getFormField,
  updateFormField,
  deleteFormField,
  getFormFieldsByForm,
  getFormFieldsByType,
  validateFormField,
  getFormFieldStatistics
} = require('../controllers/formFieldController');

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/form-fields:
 *   get:
 *     summary: Get all form fields
 *     tags: [Form Fields]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page
 *       - in: query
 *         name: formId
 *         schema:
 *           type: string
 *         description: Filter by form ID
 *       - in: query
 *         name: fieldType
 *         schema:
 *           type: string
 *         description: Filter by field type
 *       - in: query
 *         name: isRequired
 *         schema:
 *           type: boolean
 *         description: Filter by required status
 *     responses:
 *       200:
 *         description: Form fields retrieved successfully
 *   post:
 *     summary: Create a new form field
 *     tags: [Form Fields]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Form field created successfully
 */
router.route('/')
  .get(getFormFields)
  .post(authorize('admin'), createFormField);

// Statistics route
router.get('/statistics', getFormFieldStatistics);

// Get fields by form
router.get('/form/:formId', getFormFieldsByForm);

// Get fields by type
router.get('/type/:fieldType', getFormFieldsByType);

// Validate form field
router.post('/validate', authorize('admin', 'tax_preparer'), validateFormField);

/**
 * @swagger
 * /api/form-fields/{id}:
 *   get:
 *     summary: Get a form field by ID
 *     tags: [Form Fields]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Form field ID
 *     responses:
 *       200:
 *         description: Form field retrieved successfully
 */
router.route('/:id')
  .get(getFormField)
  .put(authorize('admin'), updateFormField)
  .delete(authorize('admin'), deleteFormField);

module.exports = router;