const BaseRepository = require('./BaseRepository');
const FormC = require('../models/FormC');

/**
 * Form C Repository
 * Handles all database operations for FormC model (Malaysian Corporate Tax Form)
 */
class FormCRepository extends BaseRepository {
  constructor() {
    super(FormC);
  }

  /**
   * Find Form C by tax filing ID
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Form C or null
   */
  async findByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Find Form C by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of Form C records
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ clientId }, {
        sort: { assessmentYear: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find Form C by client ID: ${error.message}`);
    }
  }

  /**
   * Find Form C by company registration number
   * @param {string} registrationNumber - Company registration number
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of Form C records
   */
  async findByRegistrationNumber(registrationNumber, options = {}) {
    try {
      return await this.find({ registrationNumber }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by registration number: ${error.message}`);
    }
  }

  /**
   * Find Form C by assessment year
   * @param {Date} assessmentYear - Assessment year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of Form C records
   */
  async findByAssessmentYear(assessmentYear, options = {}) {
    try {
      return await this.find({ assessmentYear }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by assessment year: ${error.message}`);
    }
  }

  /**
   * Find Form C by company type
   * @param {string} companyType - Company type
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of Form C records
   */
  async findByCompanyType(companyType, options = {}) {
    try {
      return await this.find({ companyType }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by company type: ${error.message}`);
    }
  }

  /**
   * Find Form C by client and assessment year
   * @param {string} clientId - Client ID
   * @param {Date} assessmentYear - Assessment year
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Form C or null
   */
  async findByClientAndYear(clientId, assessmentYear, options = {}) {
    try {
      return await this.findOne({ clientId, assessmentYear }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by client and year: ${error.message}`);
    }
  }

  /**
   * Find Form C with high business income
   * @param {number} threshold - Income threshold
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of Form C records
   */
  async findByBusinessIncomeThreshold(threshold, options = {}) {
    try {
      return await this.find({
        a3_aggregateBusinessIncome: { $gte: threshold }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by business income threshold: ${error.message}`);
    }
  }

  /**
   * Find Form C with tax payable above threshold
   * @param {number} threshold - Tax payable threshold
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of Form C records
   */
  async findByTaxPayableThreshold(threshold, options = {}) {
    try {
      return await this.find({
        b10_taxPayable: { $gte: threshold }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find Form C by tax payable threshold: ${error.message}`);
    }
  }

  /**
   * Update business income sections
   * @param {string} formCId - Form C ID
   * @param {Object} incomeData - Income data
   * @returns {Promise<Object>} Updated Form C
   */
  async updateBusinessIncome(formCId, incomeData) {
    try {
      const updateData = {};
      
      if (incomeData.businessIncomeMalaysia !== undefined) {
        updateData.a1_businessIncomeMalaysia = incomeData.businessIncomeMalaysia;
      }
      
      if (incomeData.businessIncomeOutsideMalaysia !== undefined) {
        updateData.a2_businessIncomeOutsideMalaysia = incomeData.businessIncomeOutsideMalaysia;
      }
      
      // Calculate aggregate business income
      if (incomeData.businessIncomeMalaysia !== undefined || incomeData.businessIncomeOutsideMalaysia !== undefined) {
        const formC = await this.findById(formCId);
        const a1 = incomeData.businessIncomeMalaysia !== undefined ? incomeData.businessIncomeMalaysia : formC.a1_businessIncomeMalaysia || 0;
        const a2 = incomeData.businessIncomeOutsideMalaysia !== undefined ? incomeData.businessIncomeOutsideMalaysia : formC.a2_businessIncomeOutsideMalaysia || 0;
        updateData.a3_aggregateBusinessIncome = a1 + a2;
      }
      
      return await this.update(formCId, updateData);
    } catch (error) {
      throw new Error(`Failed to update business income: ${error.message}`);
    }
  }

  /**
   * Update other income sections
   * @param {string} formCId - Form C ID
   * @param {Object} incomeData - Other income data
   * @returns {Promise<Object>} Updated Form C
   */
  async updateOtherIncome(formCId, incomeData) {
    try {
      const updateData = {};
      
      if (incomeData.otherIncomeMalaysia !== undefined) {
        updateData.a6_otherIncomeMalaysia = incomeData.otherIncomeMalaysia;
      }
      
      if (incomeData.otherIncomeOutsideMalaysia !== undefined) {
        updateData.a7_otherIncomeOutsideMalaysia = incomeData.otherIncomeOutsideMalaysia;
      }
      
      // Calculate aggregate other income
      if (incomeData.otherIncomeMalaysia !== undefined || incomeData.otherIncomeOutsideMalaysia !== undefined) {
        const formC = await this.findById(formCId);
        const a6 = incomeData.otherIncomeMalaysia !== undefined ? incomeData.otherIncomeMalaysia : formC.a6_otherIncomeMalaysia || 0;
        const a7 = incomeData.otherIncomeOutsideMalaysia !== undefined ? incomeData.otherIncomeOutsideMalaysia : formC.a7_otherIncomeOutsideMalaysia || 0;
        updateData.a8_aggregateOtherIncome = a6 + a7;
      }
      
      return await this.update(formCId, updateData);
    } catch (error) {
      throw new Error(`Failed to update other income: ${error.message}`);
    }
  }

  /**
   * Calculate and update aggregate income
   * @param {string} formCId - Form C ID
   * @returns {Promise<Object>} Updated Form C
   */
  async calculateAggregateIncome(formCId) {
    try {
      const formC = await this.findById(formCId);
      if (!formC) {
        throw new Error('Form C not found');
      }
      
      const aggregateIncome = (formC.a3_aggregateBusinessIncome || 0) + (formC.a8_aggregateOtherIncome || 0);
      
      return await this.update(formCId, {
        a9_aggregateIncome: aggregateIncome
      });
    } catch (error) {
      throw new Error(`Failed to calculate aggregate income: ${error.message}`);
    }
  }

  /**
   * Update tax computation sections
   * @param {string} formCId - Form C ID
   * @param {Object} taxData - Tax computation data
   * @returns {Promise<Object>} Updated Form C
   */
  async updateTaxComputation(formCId, taxData) {
    try {
      const updateData = {};
      
      if (taxData.chargeableIncome !== undefined) {
        updateData.a18_chargeableIncome = taxData.chargeableIncome;
        updateData.b1_totalChargeableIncome = taxData.chargeableIncome;
      }
      
      if (taxData.incomeTaxCharged !== undefined) {
        updateData.b3_totalIncomeTaxCharged = taxData.incomeTaxCharged;
      }
      
      if (taxData.taxPayable !== undefined) {
        updateData.b10_taxPayable = taxData.taxPayable;
      }
      
      return await this.update(formCId, updateData);
    } catch (error) {
      throw new Error(`Failed to update tax computation: ${error.message}`);
    }
  }

  /**
   * Update additional sections
   * @param {string} formCId - Form C ID
   * @param {Object} additionalData - Additional sections data
   * @returns {Promise<Object>} Updated Form C
   */
  async updateAdditionalSections(formCId, additionalData) {
    try {
      return await this.update(formCId, {
        additionalSections: additionalData
      });
    } catch (error) {
      throw new Error(`Failed to update additional sections: ${error.message}`);
    }
  }

  /**
   * Get Form C statistics
   * @param {Object} filters - Optional filters
   * @returns {Promise<Object>} Form C statistics
   */
  async getFormCStats(filters = {}) {
    try {
      const matchStage = { ...filters };
      
      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalForms: { $sum: 1 },
            totalBusinessIncome: { $sum: '$a3_aggregateBusinessIncome' },
            totalOtherIncome: { $sum: '$a8_aggregateOtherIncome' },
            totalAggregateIncome: { $sum: '$a9_aggregateIncome' },
            totalChargeableIncome: { $sum: '$a18_chargeableIncome' },
            totalTaxPayable: { $sum: '$b10_taxPayable' },
            avgBusinessIncome: { $avg: '$a3_aggregateBusinessIncome' },
            avgTaxPayable: { $avg: '$b10_taxPayable' }
          }
        }
      ]);

      const companyTypeStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$companyType',
            count: { $sum: 1 },
            totalIncome: { $sum: '$a9_aggregateIncome' },
            totalTax: { $sum: '$b10_taxPayable' }
          }
        }
      ]);

      const yearStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $year: '$assessmentYear' },
            count: { $sum: 1 },
            totalIncome: { $sum: '$a9_aggregateIncome' },
            totalTax: { $sum: '$b10_taxPayable' }
          }
        },
        { $sort: { _id: -1 } }
      ]);

      return {
        summary: stats[0] || {
          totalForms: 0,
          totalBusinessIncome: 0,
          totalOtherIncome: 0,
          totalAggregateIncome: 0,
          totalChargeableIncome: 0,
          totalTaxPayable: 0,
          avgBusinessIncome: 0,
          avgTaxPayable: 0
        },
        companyTypeDistribution: companyTypeStats,
        yearDistribution: yearStats
      };
    } catch (error) {
      throw new Error(`Failed to get Form C statistics: ${error.message}`);
    }
  }

  /**
   * Get income analysis
   * @param {string} clientId - Client ID (optional)
   * @param {number} years - Number of years to analyze
   * @returns {Promise<Object>} Income analysis
   */
  async getIncomeAnalysis(clientId = null, years = 5) {
    try {
      const matchStage = {};
      if (clientId) {
        matchStage.clientId = clientId;
      }
      
      const cutoffDate = new Date();
      cutoffDate.setFullYear(cutoffDate.getFullYear() - years);
      matchStage.assessmentYear = { $gte: cutoffDate };
      
      const analysis = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $year: '$assessmentYear' },
            totalBusinessIncome: { $sum: '$a3_aggregateBusinessIncome' },
            totalOtherIncome: { $sum: '$a8_aggregateOtherIncome' },
            totalAggregateIncome: { $sum: '$a9_aggregateIncome' },
            totalTaxPayable: { $sum: '$b10_taxPayable' },
            formCount: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      
      return analysis;
    } catch (error) {
      throw new Error(`Failed to get income analysis: ${error.message}`);
    }
  }

  /**
   * Search Form C records
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching Form C records
   */
  async searchFormC(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { companyName: regex },
          { registrationNumber: regex },
          { taxFileNumber: regex },
          { companyType: regex }
        ]
      }, {
        populate: [
          { path: 'clientId', select: 'name contactEmail' },
          { path: 'taxFilingId', select: 'taxYear filingStatus' }
        ],
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to search Form C: ${error.message}`);
    }
  }

  /**
   * Validate Form C data
   * @param {string} formCId - Form C ID
   * @returns {Promise<Object>} Validation result
   */
  async validateFormC(formCId) {
    try {
      const formC = await this.findById(formCId);
      if (!formC) {
        throw new Error('Form C not found');
      }
      
      const errors = [];
      const warnings = [];
      
      // Validate required fields
      if (!formC.companyName) errors.push('Company name is required');
      if (!formC.registrationNumber) errors.push('Registration number is required');
      if (!formC.assessmentYear) errors.push('Assessment year is required');
      
      // Validate calculations
      const calculatedA3 = (formC.a1_businessIncomeMalaysia || 0) + (formC.a2_businessIncomeOutsideMalaysia || 0);
      if (formC.a3_aggregateBusinessIncome !== calculatedA3) {
        warnings.push('Aggregate business income calculation may be incorrect');
      }
      
      const calculatedA8 = (formC.a6_otherIncomeMalaysia || 0) + (formC.a7_otherIncomeOutsideMalaysia || 0);
      if (formC.a8_aggregateOtherIncome !== calculatedA8) {
        warnings.push('Aggregate other income calculation may be incorrect');
      }
      
      const calculatedA9 = (formC.a3_aggregateBusinessIncome || 0) + (formC.a8_aggregateOtherIncome || 0);
      if (formC.a9_aggregateIncome !== calculatedA9) {
        warnings.push('Total aggregate income calculation may be incorrect');
      }
      
      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };
    } catch (error) {
      throw new Error(`Failed to validate Form C: ${error.message}`);
    }
  }
}

module.exports = FormCRepository;