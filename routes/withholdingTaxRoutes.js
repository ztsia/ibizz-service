const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { auth: protect, authorize } = require('../middleware/auth');
const {
  getWithholdingTax,
  upsertWithholdingTax,
  updateDashboardFields,
  addFormEntry,
  updateFormEntry,
  deleteFormEntry,
  uploadReceipt,
  getListingData,
} = require('../controllers/withholdingTaxController');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads/withholding-tax');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'wht-receipt-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  // Accept only PDF, images, and common document formats
  const allowedMimes = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, images, and documents are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Apply authentication to all routes
router.use(protect);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}:
 *   get:
 *     summary: Get withholding tax for a tax filing
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Withholding tax retrieved successfully
 *       404:
 *         description: Tax filing not found
 */
router.get('/:taxFilingId', getWithholdingTax);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}/listing:
 *   get:
 *     summary: Get listing data for display
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     responses:
 *       200:
 *         description: Listing data retrieved successfully
 */
router.get('/:taxFilingId/listing', getListingData);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}:
 *   put:
 *     summary: Create or update withholding tax for a tax filing
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Withholding tax saved successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Tax filing not found
 */
router.put('/:taxFilingId', authorize('admin', 'tax_preparer'), upsertWithholdingTax);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}/dashboard:
 *   patch:
 *     summary: Update dashboard fields only
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               actualAmountPaidInInstallment:
 *                 type: number
 *               exemptCreditBalanceBf:
 *                 type: number
 *               exemptDividendPaidCreditedDistributed:
 *                 type: number
 *               formCCP207Clip:
 *                 type: number
 *     responses:
 *       200:
 *         description: Dashboard fields updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Tax filing not found
 */
router.patch('/:taxFilingId/dashboard', authorize('admin', 'tax_preparer'), updateDashboardFields);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}/forms/{formType}:
 *   post:
 *     summary: Add a new form entry
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *       - in: path
 *         name: formType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [107A, 107D, 109, 109A, 109B, 109E, 109F, 109G]
 *         description: Form type
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       201:
 *         description: Form entry added successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Tax filing not found
 */
router.post('/:taxFilingId/forms/:formType', authorize('admin', 'tax_preparer'), addFormEntry);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}/forms/{formType}/{formIndex}:
 *   put:
 *     summary: Update an existing form entry
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *       - in: path
 *         name: formType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [107A, 107D, 109, 109A, 109B, 109E, 109F, 109G]
 *         description: Form type
 *       - in: path
 *         name: formIndex
 *         required: true
 *         schema:
 *           type: integer
 *         description: Form index in array
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Form entry updated successfully
 *       400:
 *         description: Validation error
 *       404:
 *         description: Form entry not found
 */
router.put('/:taxFilingId/forms/:formType/:formIndex', authorize('admin', 'tax_preparer'), updateFormEntry);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}/forms/{formType}/{formIndex}:
 *   delete:
 *     summary: Delete a form entry
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *       - in: path
 *         name: formType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [107A, 107D, 109, 109A, 109B, 109E, 109F, 109G]
 *         description: Form type
 *       - in: path
 *         name: formIndex
 *         required: true
 *         schema:
 *           type: integer
 *         description: Form index in array
 *     responses:
 *       200:
 *         description: Form entry deleted successfully
 *       404:
 *         description: Form entry not found
 */
router.delete('/:taxFilingId/forms/:formType/:formIndex', authorize('admin', 'tax_preparer'), deleteFormEntry);

/**
 * @swagger
 * /api/withholding-tax/{taxFilingId}/forms/{formType}/{formIndex}/receipt:
 *   post:
 *     summary: Upload receipt to a form entry
 *     tags: [Withholding Tax]
 *     security:
 *       - bearerAuth: []
 *     consumes:
 *       - multipart/form-data
 *     parameters:
 *       - in: path
 *         name: taxFilingId
 *         required: true
 *         schema:
 *           type: string
 *         description: Tax filing ID
 *       - in: path
 *         name: formType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [107A, 107D, 109, 109A, 109B, 109E, 109F, 109G]
 *         description: Form type
 *       - in: path
 *         name: formIndex
 *         required: true
 *         schema:
 *           type: integer
 *         description: Form index in array
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               receipt:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Receipt uploaded successfully
 *       400:
 *         description: Validation error or invalid file
 *       404:
 *         description: Form entry not found
 */
router.post(
  '/:taxFilingId/forms/:formType/:formIndex/receipt',
  authorize('admin', 'tax_preparer'),
  upload.single('receipt'),
  uploadReceipt
);

module.exports = router;









