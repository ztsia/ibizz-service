const WithholdingTaxRepository = require('../repositories/WithholdingTaxRepository');
const TaxFiling = require('../models/TaxFiling');
const mongoose = require('mongoose');
const crypto = require('crypto');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

/**
 * Withholding Tax Service
 * Handles business logic for withholding tax operations
 */
class WithholdingTaxService {
  /**
   * Get withholding tax for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object|null>} Withholding tax data or null if not found
   */
  static async getByTaxFilingId(taxFilingId) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Verify tax filing exists
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      const repository = new WithholdingTaxRepository();
      const withholdingTax = await repository.getByTaxFilingId(taxFilingId);

      return withholdingTax;
    } catch (error) {
      console.error('Error in WithholdingTaxService.getByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Get withholding tax records by client ID
   * @param {string} clientId - Client ID
   * @param {number} taxYear - Optional tax year
   * @returns {Promise<Array>} Array of withholding tax records
   */
  static async getByClientId(clientId, taxYear = null) {
    try {
      if (!clientId || !mongoose.Types.ObjectId.isValid(clientId)) {
        throw new Error('Valid clientId is required');
      }

      const repository = new WithholdingTaxRepository();
      return await repository.getByClientId(clientId, taxYear);
    } catch (error) {
      console.error('Error in WithholdingTaxService.getByClientId:', error);
      throw error;
    }
  }

  /**
   * Create or update withholding tax for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Withholding tax data
   * @returns {Promise<Object>} Created or updated withholding tax
   */
  static async upsertByTaxFilingId(taxFilingId, data) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Verify tax filing exists and get client/user info
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      // Validate data structure
      if (!data || typeof data !== 'object') {
        throw new Error('Withholding tax data is required');
      }

      const repository = new WithholdingTaxRepository();
      const result = await repository.upsertByTaxFilingId(taxFilingId, {
        ...data,
        clientId: data.clientId || taxFiling.clientId,
        userId: data.userId || taxFiling.userId,
        taxYear: data.taxYear || taxFiling.assessmentYear,
      });

      return result;
    } catch (error) {
      console.error('Error in WithholdingTaxService.upsertByTaxFilingId:', error);
      throw error;
    }
  }

  /**
   * Update dashboard fields only
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} dashboardFields - Dashboard fields to update
   * @returns {Promise<Object>} Updated withholding tax
   */
  static async updateDashboardFields(taxFilingId, dashboardFields) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Verify tax filing exists
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      // Validate dashboard fields
      const validFields = [
        'actualAmountPaidInInstallment',
        'exemptCreditBalanceBf',
        'exemptDividendPaidCreditedDistributed',
        'formCCP207Clip'
      ];

      const filteredFields = {};
      for (const field of validFields) {
        if (dashboardFields[field] !== undefined) {
          // Allow null or number (including negative)
          if (dashboardFields[field] !== null && typeof dashboardFields[field] !== 'number') {
            throw new Error(`${field} must be a number or null`);
          }
          filteredFields[field] = dashboardFields[field];
        }
      }

      const repository = new WithholdingTaxRepository();

      // Check if record exists, create if not
      let record = await repository.getByTaxFilingId(taxFilingId);
      if (!record) {
        // Create initial record
        record = await repository.upsertByTaxFilingId(taxFilingId, {
          clientId: taxFiling.clientId,
          userId: taxFiling.userId,
          taxYear: taxFiling.assessmentYear,
          dashboardFields: filteredFields,
        });
        return record;
      }

      return await repository.updateDashboardFields(taxFilingId, filteredFields);
    } catch (error) {
      console.error('Error in WithholdingTaxService.updateDashboardFields:', error);
      throw error;
    }
  }

  /**
   * Add a new form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type (107A, 107D, 109, etc.)
   * @param {Object} formData - Form data
   * @param {string} userId - User ID performing the action
   * @returns {Promise<Object>} Updated withholding tax
   */
  static async addForm(taxFilingId, formType, formData, userId = null) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      // Validate form type
      const validFormTypes = ['107A', '107D', '109', '109A', '109B', '109E', '109F', '109G', 'precedingYear'];
      if (!validFormTypes.includes(formType)) {
        throw new Error(`Invalid form type. Must be one of: ${validFormTypes.join(', ')}`);
      }

      // Verify tax filing exists
      const taxFiling = await TaxFiling.findById(taxFilingId);
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      const repository = new WithholdingTaxRepository();

      // Ensure record exists
      let record = await repository.getByTaxFilingId(taxFilingId);
      if (!record) {
        // Create initial record
        await repository.upsertByTaxFilingId(taxFilingId, {
          clientId: taxFiling.clientId,
          userId: taxFiling.userId || userId,
          taxYear: taxFiling.assessmentYear,
        });
      }

      // Prepare form data with defaults
      const formKey = `form${formType}`;
      const preparedFormData = {
        ...formData,
        status: formData.status || 'draft',
        lastModifiedBy: userId ? new mongoose.Types.ObjectId(userId) : null,
        lastModifiedAt: new Date(),
        uploadedForms: formData.uploadedForms || [],
      };

      return await repository.addFormEntry(taxFilingId, formKey, preparedFormData);
    } catch (error) {
      console.error('Error in WithholdingTaxService.addForm:', error);
      throw error;
    }
  }

  /**
   * Update an existing form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type
   * @param {number} formIndex - Index of form in array
   * @param {Object} formData - Updated form data
   * @param {string} userId - User ID performing the action
   * @returns {Promise<Object>} Updated withholding tax
   */
  static async updateForm(taxFilingId, formType, formIndex, formData, userId = null) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      if (typeof formIndex !== 'number' || formIndex < 0) {
        throw new Error('Valid form index is required');
      }

      const validFormTypes = ['107A', '107D', '109', '109A', '109B', '109E', '109F', '109G', 'precedingYear'];
      if (!validFormTypes.includes(formType)) {
        throw new Error(`Invalid form type. Must be one of: ${validFormTypes.join(', ')}`);
      }

      const repository = new WithholdingTaxRepository();
      const record = await repository.getByTaxFilingId(taxFilingId);

      if (!record) {
        throw new Error('Withholding tax record not found');
      }

      const formKey = `form${formType}`;
      const forms = record.forms?.[formKey];

      if (!forms || formIndex >= forms.length) {
        throw new Error('Form entry not found');
      }

      const updateData = {
        ...formData,
        lastModifiedBy: userId ? new mongoose.Types.ObjectId(userId) : null,
      };

      return await repository.updateFormEntry(taxFilingId, formKey, formIndex, updateData);
    } catch (error) {
      console.error('Error in WithholdingTaxService.updateForm:', error);
      throw error;
    }
  }

  /**
   * Delete a form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type
   * @param {number} formIndex - Index of form to delete
   * @returns {Promise<Object>} Updated withholding tax
   */
  static async deleteForm(taxFilingId, formType, formIndex) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      if (typeof formIndex !== 'number' || formIndex < 0) {
        throw new Error('Valid form index is required');
      }

      const validFormTypes = ['107A', '107D', '109', '109A', '109B', '109E', '109F', '109G', 'precedingYear'];
      if (!validFormTypes.includes(formType)) {
        throw new Error(`Invalid form type. Must be one of: ${validFormTypes.join(', ')}`);
      }

      const repository = new WithholdingTaxRepository();
      const formKey = `form${formType}`;

      return await repository.deleteFormEntry(taxFilingId, formKey, formIndex);
    } catch (error) {
      console.error('Error in WithholdingTaxService.deleteForm:', error);
      throw error;
    }
  }

  /**
   * Upload receipt to a form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type
   * @param {number} formIndex - Form index
   * @param {Object} fileData - File data (fileName, originalName, fileSize, mimeType, filePath, fileUrl)
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated withholding tax
   */
  static async uploadReceipt(taxFilingId, formType, formIndex, fileData, userId = null) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      if (typeof formIndex !== 'number' || formIndex < 0) {
        throw new Error('Valid form index is required');
      }

      const validFormTypes = ['107A', '107D', '109', '109A', '109B', '109E', '109F', '109G', 'precedingYear'];
      if (!validFormTypes.includes(formType)) {
        throw new Error(`Invalid form type. Must be one of: ${validFormTypes.join(', ')}`);
      }

      if (!fileData || !fileData.fileName) {
        throw new Error('File data is required');
      }

      const repository = new WithholdingTaxRepository();
      const record = await repository.getByTaxFilingId(taxFilingId);

      if (!record) {
        throw new Error('Withholding tax record not found');
      }

      const formKey = `form${formType}`;
      const forms = record.forms?.[formKey];

      if (!forms || formIndex >= forms.length) {
        throw new Error('Form entry not found');
      }

      const receiptData = {
        id: crypto.randomBytes(16).toString('hex'),
        fileName: fileData.fileName,
        originalName: fileData.originalName || fileData.fileName,
        fileSize: fileData.fileSize || 0,
        mimeType: fileData.mimeType || 'application/pdf',
        fileUrl: fileData.fileUrl || '',
        filePath: fileData.filePath || '',
        uploadedAt: new Date(),
        uploadedBy: userId ? new mongoose.Types.ObjectId(userId) : null,
        documentType: 'original_form',
        status: 'uploaded',
      };

      // Save receipt first
      const result = await repository.addFormReceipt(taxFilingId, formKey, formIndex, receiptData);

      // Call AI extraction service
      let extractionSuccess = false;
      let extractedData = null;

      // Only attempt extraction for PDF files
      if (fileData.mimeType === 'application/pdf' && fileData.filePath) {
        try {
          const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';

          const formDataForAI = new FormData();
          formDataForAI.append('file', fs.createReadStream(fileData.filePath));
          formDataForAI.append('documentType', 'wht_forms');
          formDataForAI.append('extractionType', 'structured');

          const aiResponse = await axios.post(`${AI_SERVICE_URL}/api/ai/extraction`, formDataForAI, {
            headers: formDataForAI.getHeaders(),
            timeout: 60000, // 60 second timeout
          });

          if (aiResponse.data?.success && aiResponse.data?.data?.extractedData) {
            extractedData = aiResponse.data.data.extractedData;
            extractionSuccess = true;
            console.log('WHT extraction successful:', JSON.stringify(extractedData, null, 2));
          }
        } catch (aiError) {
          console.error('WHT extraction failed:', aiError.message);
          // Don't throw - extraction failure shouldn't fail the upload
        }
      }

      // Update form entry with extracted data if successful
      if (extractionSuccess && extractedData) {
        try {
          const updateData = {
            status: 'data_entered',
          };

          // Map extracted fields
          if (extractedData.recipientName || extractedData.payerName) {
            updateData.payeeParticulars = {
              fullName: extractedData.recipientName || extractedData.payerName || '',
              tin: extractedData.tin || '',
            };
          }

          if (extractedData.paymentAmount || extractedData.taxWithheldAmount) {
            const grossAmount = parseFloat(extractedData.paymentAmount) || 0;
            const deductionAmount = parseFloat(extractedData.taxWithheldAmount) || 0;
            updateData.deductionDetails = {
              grossAmount,
              deductionAmount,
              netAmount: grossAmount - deductionAmount,
            };
          }

          if (extractedData.paymentType) {
            updateData.typeOfIncome = extractedData.paymentType;
          }

          await repository.updateFormEntry(taxFilingId, formKey, formIndex, updateData);
          console.log('WHT form entry updated with extracted data');
        } catch (updateError) {
          console.error('Failed to update form with extracted data:', updateError.message);
          // Don't throw - update failure shouldn't fail the upload
        }
      }

      return {
        ...result,
        extractionSuccess,
        extractedData,
      };
    } catch (error) {
      console.error('Error in WithholdingTaxService.uploadReceipt:', error);
      throw error;
    }
  }

  /**
   * Get listing data for display in table
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Array>} Array of listing items
   */
  static async getListingData(taxFilingId) {
    try {
      if (!taxFilingId || !mongoose.Types.ObjectId.isValid(taxFilingId)) {
        throw new Error('Valid taxFilingId is required');
      }

      const repository = new WithholdingTaxRepository();
      return await repository.getListingData(taxFilingId);
    } catch (error) {
      console.error('Error in WithholdingTaxService.getListingData:', error);
      throw error;
    }
  }
}

module.exports = WithholdingTaxService;









