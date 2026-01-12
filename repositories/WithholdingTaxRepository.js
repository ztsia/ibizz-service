const BaseRepository = require('./BaseRepository');
const TaxFilingWithholdingTax = require('../models/TaxFilingWithholdingTax');
const mongoose = require('mongoose');

/**
 * Withholding Tax Repository
 * Handles all database operations for TaxFilingWithholdingTax model
 */
class WithholdingTaxRepository extends BaseRepository {
  constructor() {
    super(TaxFilingWithholdingTax);
  }

  /**
   * Get withholding tax record for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Withholding tax document or null
   */
  async getByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get withholding tax by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Get withholding tax records by client ID and optional tax year
   * @param {string} clientId - Client ID
   * @param {number} taxYear - Optional tax year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of withholding tax documents
   */
  async getByClientId(clientId, taxYear = null, options = {}) {
    try {
      const query = { clientId };
      if (taxYear) {
        query.taxYear = taxYear;
      }
      return await this.find(query, { lean: true, sort: { createdAt: -1 }, ...options });
    } catch (error) {
      throw new Error(`Failed to get withholding tax by client ID: ${error.message}`);
    }
  }

  /**
   * Create or update withholding tax record for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} data - Withholding tax data
   * @returns {Promise<Object>} Created or updated withholding tax record
   */
  async upsertByTaxFilingId(taxFilingId, data) {
    try {
      return await this.updateOne(
        { taxFilingId },
        {
          ...data,
          taxFilingId,
          updatedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert withholding tax: ${error.message}`);
    }
  }

  /**
   * Update only the dashboard fields
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} dashboardFields - Dashboard fields to update
   * @returns {Promise<Object>} Updated withholding tax record
   */
  async updateDashboardFields(taxFilingId, dashboardFields) {
    try {
      const updateData = {};

      if (dashboardFields.actualAmountPaidInInstallment !== undefined) {
        updateData['dashboardFields.actualAmountPaidInInstallment'] = dashboardFields.actualAmountPaidInInstallment;
      }
      if (dashboardFields.exemptCreditBalanceBf !== undefined) {
        updateData['dashboardFields.exemptCreditBalanceBf'] = dashboardFields.exemptCreditBalanceBf;
      }
      if (dashboardFields.exemptDividendPaidCreditedDistributed !== undefined) {
        updateData['dashboardFields.exemptDividendPaidCreditedDistributed'] = dashboardFields.exemptDividendPaidCreditedDistributed;
      }
      if (dashboardFields.formCCP207Clip !== undefined) {
        updateData['dashboardFields.formCCP207Clip'] = dashboardFields.formCCP207Clip;
      }

      return await this.updateOne(
        { taxFilingId },
        { $set: updateData, updatedAt: new Date() },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Failed to update dashboard fields: ${error.message}`);
    }
  }

  /**
   * Add a new form entry to a specific form type
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type (e.g., 'form107A', 'form109')
   * @param {Object} formData - Form data to add
   * @returns {Promise<Object>} Updated withholding tax record
   */
  async addFormEntry(taxFilingId, formType, formData) {
    try {
      const formKey = `forms.${formType}`;

      return await this.updateOne(
        { taxFilingId },
        {
          $push: { [formKey]: formData },
          $set: { updatedAt: new Date() }
        },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Failed to add form entry: ${error.message}`);
    }
  }

  /**
   * Update an existing form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type (e.g., 'form107A', 'form109')
   * @param {number} formIndex - Index of the form in the array
   * @param {Object} formData - Updated form data
   * @returns {Promise<Object>} Updated withholding tax record
   */
  async updateFormEntry(taxFilingId, formType, formIndex, formData) {
    try {
      const formKey = `forms.${formType}.${formIndex}`;
      const updateData = {};

      // Build update object for each field
      Object.keys(formData).forEach(key => {
        updateData[`${formKey}.${key}`] = formData[key];
      });
      updateData[`${formKey}.lastModifiedAt`] = new Date();

      return await this.updateOne(
        { taxFilingId },
        { $set: { ...updateData, updatedAt: new Date() } },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Failed to update form entry: ${error.message}`);
    }
  }

  /**
   * Delete a form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type (e.g., 'form107A', 'form109')
   * @param {number} formIndex - Index of the form to delete
   * @returns {Promise<Object>} Updated withholding tax record
   */
  async deleteFormEntry(taxFilingId, formType, formIndex) {
    try {
      // First, get the current document to modify the array
      const doc = await this.findOne({ taxFilingId }, { lean: false });
      if (!doc) {
        throw new Error('Withholding tax record not found');
      }

      const forms = doc.forms[formType];
      if (!forms || formIndex < 0 || formIndex >= forms.length) {
        throw new Error('Form entry not found');
      }

      // Remove the form at the specified index
      forms.splice(formIndex, 1);
      doc.updatedAt = new Date();

      return await doc.save();
    } catch (error) {
      throw new Error(`Failed to delete form entry: ${error.message}`);
    }
  }

  /**
   * Add receipt to a form entry
   * @param {string} taxFilingId - Tax filing ID
   * @param {string} formType - Form type
   * @param {number} formIndex - Form index
   * @param {Object} receiptData - Receipt document data
   * @returns {Promise<Object>} Updated withholding tax record
   */
  async addFormReceipt(taxFilingId, formType, formIndex, receiptData) {
    try {
      const formKey = `forms.${formType}.${formIndex}.uploadedForms`;

      return await this.updateOne(
        { taxFilingId },
        {
          $push: { [formKey]: receiptData },
          $set: { updatedAt: new Date() }
        },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Failed to add form receipt: ${error.message}`);
    }
  }

  /**
   * Get listing data formatted for display
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Array>} Array of listing items
   */
  async getListingData(taxFilingId) {
    try {
      const doc = await this.findOne({ taxFilingId }, { lean: true });
      if (!doc) {
        return [];
      }

      const listingItems = [];
      const formTypeLabels = {
        form107A: { type: '107A', typeOfIncome: 'Non-resident Contractor' },
        form107D: { type: '107D', typeOfIncome: 'Agent/Dealer/Distributor' },
        form109: { type: '109', typeOfIncome: 'Royalty and Interest' },
        form109A: { type: '109A', typeOfIncome: 'Public Entertainer' },
        form109B: { type: '109B', typeOfIncome: 'Income under Sec.4A' },
        form109E: { type: '109E', typeOfIncome: 'Resident Company' },
        form109F: { type: '109F', typeOfIncome: 'Non Resident' },
        form109G: { type: '109G', typeOfIncome: 'Private Retirement Scheme' },
        formPrecedingYear: { type: 'precedingYear', typeOfIncome: "Preceding Year's Taxable Income" },
      };

      Object.entries(doc.forms || {}).forEach(([formType, forms]) => {
        if (Array.isArray(forms)) {
          forms.forEach((form, index) => {
            const labels = formTypeLabels[formType] || { type: formType, typeOfIncome: 'Unknown' };

            // Calculate amount based on form type
            let amount = 0;
            if (form.deductionDetails) {
              amount = form.deductionDetails.deductionAmount ||
                form.deductionDetails.deduction107A1a ||
                form.deductionDetails.deduction107A1b ||
                (form.deductionDetails.royalty?.deductionAmount || 0) +
                (form.deductionDetails.interest?.deductionAmount || 0) ||
                0;
            }
            if (form.paymentDetails?.total2PercentTaxDeduction) {
              amount = form.paymentDetails.total2PercentTaxDeduction;
            }

            // Extract payee details
            const payeeName = form.payeeParticulars?.fullName ||
              form.nonResidentContractor?.fullName ||
              form.entertainerParticulars?.fullName || null;
            const tin = form.payeeParticulars?.tin ||
              form.payeeParticulars?.malaysianTin ||
              form.nonResidentContractor?.malaysianTin || null;

            // Extract amounts
            const grossAmount = form.deductionDetails?.grossAmount ||
              form.deductionDetails?.grossContractPayment ||
              form.deductionDetails?.grossIncomeDistributed ||
              form.deductionDetails?.royalty?.grossAmount ||
              form.contractDetails?.totalGrossIncome || null;
            const deductionAmount = form.deductionDetails?.deductionAmount ||
              form.deductionDetails?.deduction107A1a ||
              form.deductionDetails?.royalty?.deductionAmount || null;
            const netAmount = form.deductionDetails?.netAmount ||
              form.deductionDetails?.netAmountDistributed ||
              form.deductionDetails?.royalty?.netAmount || null;

            // Get file URL from first uploaded form
            const fileUrl = form.uploadedForms && form.uploadedForms.length > 0
              ? form.uploadedForms[0].fileUrl
              : null;

            // Build listing item
            const listingItem = {
              formType,
              formIndex: index,
              type: labels.type,
              typeOfIncome: labels.typeOfIncome,
              assessmentYear: formType === 'formPrecedingYear' ? form.assessmentYear : doc.taxYear,
              amount,
              status: form.status || 'draft',
              receiptNo: form.receiptNo || '',
              hasReceipt: form.uploadedForms && form.uploadedForms.length > 0,
              payeeName,
              tin,
              grossAmount,
              deductionAmount,
              netAmount,
              fileUrl,
            };

            // Add Preceding Year specific fields
            if (formType === 'formPrecedingYear') {
              listingItem.taxableIncome = form.taxableIncome || null;
              listingItem.additionalTax = form.additionalTax || null;
              listingItem.reducedTax = form.reducedTax || null;
              listingItem.taxRepayable = form.taxRepayable || null;
              listingItem.typeOfIncome = form.typeOfIncome || "Preceding Year's Taxable Income";
            }

            listingItems.push(listingItem);
          });
        }
      });

      return listingItems;
    } catch (error) {
      throw new Error(`Failed to get listing data: ${error.message}`);
    }
  }
}

module.exports = WithholdingTaxRepository;









