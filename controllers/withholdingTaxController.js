const mongoose = require('mongoose');
const WithholdingTaxService = require('../services/withholdingTaxService');
const ApiResponse = require('../utils/apiResponse');

/**
 * Get withholding tax for a tax filing
 * @route GET /api/withholding-tax/:taxFilingId
 */
const getWithholdingTax = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const withholdingTax = await WithholdingTaxService.getByTaxFilingId(taxFilingId);

    if (!withholdingTax) {
      // Return empty structure if no record exists
      return res.status(200).json({
        dashboardFields: {
          actualAmountPaidInInstallment: null,
          exemptCreditBalanceBf: null,
          exemptDividendPaidCreditedDistributed: null,
          formCCP207Clip: null,
        },
        forms: {
          form107A: [],
          form107D: [],
          form109: [],
          form109A: [],
          form109B: [],
          form109E: [],
          form109F: [],
          form109G: [],
        },
        summary: {
          totalWithholdingTax: 0,
          totalGrossPayments: 0,
          totalNetPayments: 0,
          totalFormsUploaded: 0,
        },
        listing: [],
      });
    }

    // Get listing data
    const listing = await WithholdingTaxService.getListingData(taxFilingId);

    return res.status(200).json({
      ...withholdingTax,
      listing,
    });
  } catch (error) {
    console.error('Get withholding tax error:', error);
    if (error.message === 'Tax filing not found') {
      return ApiResponse.notFound(res, 'Tax filing not found');
    }
    return ApiResponse.internalError(res, 'Failed to retrieve withholding tax');
  }
};

/**
 * Create or update withholding tax for a tax filing
 * @route PUT /api/withholding-tax/:taxFilingId
 */
const upsertWithholdingTax = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const data = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const result = await WithholdingTaxService.upsertByTaxFilingId(taxFilingId, data);

    return res.status(200).json({
      success: true,
      message: 'Withholding tax saved successfully',
      data: result,
    });
  } catch (error) {
    console.error('Upsert withholding tax error:', error);
    if (error.message === 'Tax filing not found') {
      return ApiResponse.notFound(res, 'Tax filing not found');
    }
    return ApiResponse.internalError(res, 'Failed to save withholding tax');
  }
};

/**
 * Update dashboard fields only
 * @route PATCH /api/withholding-tax/:taxFilingId/dashboard
 */
const updateDashboardFields = async (req, res) => {
  try {
    const { taxFilingId } = req.params;
    const dashboardFields = req.body;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const result = await WithholdingTaxService.updateDashboardFields(taxFilingId, dashboardFields);

    return res.status(200).json({
      success: true,
      message: 'Dashboard fields updated successfully',
      data: result,
    });
  } catch (error) {
    console.error('Update dashboard fields error:', error);
    if (error.message === 'Tax filing not found') {
      return ApiResponse.notFound(res, 'Tax filing not found');
    }
    return ApiResponse.internalError(res, 'Failed to update dashboard fields');
  }
};

/**
 * Add a new form entry
 * @route POST /api/withholding-tax/:taxFilingId/forms/:formType
 */
const addFormEntry = async (req, res) => {
  try {
    const { taxFilingId, formType } = req.params;
    const formData = req.body;
    const userId = req.user?.id || req.user?._id;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!formType) {
      return ApiResponse.validationError(res, [{ msg: 'Form type is required' }]);
    }

    const result = await WithholdingTaxService.addForm(taxFilingId, formType, formData, userId);

    return res.status(201).json({
      success: true,
      message: 'Form entry added successfully',
      data: result,
    });
  } catch (error) {
    console.error('Add form entry error:', error);
    if (error.message === 'Tax filing not found') {
      return ApiResponse.notFound(res, 'Tax filing not found');
    }
    if (error.message.includes('Invalid form type')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    return ApiResponse.internalError(res, 'Failed to add form entry');
  }
};

/**
 * Update an existing form entry
 * @route PUT /api/withholding-tax/:taxFilingId/forms/:formType/:formIndex
 */
const updateFormEntry = async (req, res) => {
  try {
    const { taxFilingId, formType, formIndex } = req.params;
    const formData = req.body;
    const userId = req.user?.id || req.user?._id;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!formType) {
      return ApiResponse.validationError(res, [{ msg: 'Form type is required' }]);
    }

    const index = parseInt(formIndex, 10);
    if (isNaN(index) || index < 0) {
      return ApiResponse.validationError(res, [{ msg: 'Valid form index is required' }]);
    }

    const result = await WithholdingTaxService.updateForm(taxFilingId, formType, index, formData, userId);

    return res.status(200).json({
      success: true,
      message: 'Form entry updated successfully',
      data: result,
    });
  } catch (error) {
    console.error('Update form entry error:', error);
    if (error.message === 'Tax filing not found' || error.message === 'Withholding tax record not found') {
      return ApiResponse.notFound(res, error.message);
    }
    if (error.message === 'Form entry not found') {
      return ApiResponse.notFound(res, 'Form entry not found');
    }
    if (error.message.includes('Invalid form type')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    return ApiResponse.internalError(res, 'Failed to update form entry');
  }
};

/**
 * Delete a form entry
 * @route DELETE /api/withholding-tax/:taxFilingId/forms/:formType/:formIndex
 */
const deleteFormEntry = async (req, res) => {
  try {
    const { taxFilingId, formType, formIndex } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!formType) {
      return ApiResponse.validationError(res, [{ msg: 'Form type is required' }]);
    }

    const index = parseInt(formIndex, 10);
    if (isNaN(index) || index < 0) {
      return ApiResponse.validationError(res, [{ msg: 'Valid form index is required' }]);
    }

    const result = await WithholdingTaxService.deleteForm(taxFilingId, formType, index);

    return res.status(200).json({
      success: true,
      message: 'Form entry deleted successfully',
      data: result,
    });
  } catch (error) {
    console.error('Delete form entry error:', error);
    if (error.message === 'Withholding tax record not found' || error.message === 'Form entry not found') {
      return ApiResponse.notFound(res, error.message);
    }
    if (error.message.includes('Invalid form type')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    return ApiResponse.internalError(res, 'Failed to delete form entry');
  }
};

/**
 * Upload receipt to a form entry
 * @route POST /api/withholding-tax/:taxFilingId/forms/:formType/:formIndex/receipt
 */
const uploadReceipt = async (req, res) => {
  try {
    const { taxFilingId, formType, formIndex } = req.params;
    const userId = req.user?.id || req.user?._id;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    if (!formType) {
      return ApiResponse.validationError(res, [{ msg: 'Form type is required' }]);
    }

    const index = parseInt(formIndex, 10);
    if (isNaN(index) || index < 0) {
      return ApiResponse.validationError(res, [{ msg: 'Valid form index is required' }]);
    }

    // Check if file was uploaded
    if (!req.file) {
      return ApiResponse.validationError(res, [{ msg: 'Receipt file is required' }]);
    }

    const fileData = {
      fileName: req.file.filename,
      originalName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      filePath: req.file.path,
      fileUrl: `/uploads/${req.file.filename}`,
    };

    const result = await WithholdingTaxService.uploadReceipt(taxFilingId, formType, index, fileData, userId);

    return res.status(200).json({
      success: true,
      message: 'Receipt uploaded successfully',
      data: result,
    });
  } catch (error) {
    console.error('Upload receipt error:', error);
    if (error.message === 'Withholding tax record not found' || error.message === 'Form entry not found') {
      return ApiResponse.notFound(res, error.message);
    }
    if (error.message.includes('Invalid form type')) {
      return ApiResponse.validationError(res, [{ msg: error.message }]);
    }
    return ApiResponse.internalError(res, 'Failed to upload receipt');
  }
};

/**
 * Get listing data for display
 * @route GET /api/withholding-tax/:taxFilingId/listing
 */
const getListingData = async (req, res) => {
  try {
    const { taxFilingId } = req.params;

    if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
      return ApiResponse.validationError(res, [{ msg: 'Valid taxFilingId is required' }]);
    }

    const listing = await WithholdingTaxService.getListingData(taxFilingId);

    return res.status(200).json({
      success: true,
      listing,
    });
  } catch (error) {
    console.error('Get listing data error:', error);
    return ApiResponse.internalError(res, 'Failed to retrieve listing data');
  }
};

module.exports = {
  getWithholdingTax,
  upsertWithholdingTax,
  updateDashboardFields,
  addFormEntry,
  updateFormEntry,
  deleteFormEntry,
  uploadReceipt,
  getListingData,
};









