const BaseRepository = require('./BaseRepository');
const HirePurchase = require('../models/HirePurchase');
const mongoose = require('mongoose');

/**
 * Hire Purchase Repository
 * Handles all database operations for HirePurchase model
 */
class HirePurchaseRepository extends BaseRepository {
  constructor() {
    super(HirePurchase);
  }

  /**
   * Get all hire purchase records for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options (pagination, filtering)
   * @returns {Promise<Array>} Array of hire purchase records
   */
  async getByTaxFilingId(taxFilingId, options = {}) {
    try {
      const query = { taxFilingId: new mongoose.Types.ObjectId(taxFilingId) };
      
      if (options.assetType) {
        query.assetType = options.assetType;
      }
      
      return await this.find(query, { 
        lean: true, 
        sort: { createdAt: -1 },
        ...options 
      });
    } catch (error) {
      throw new Error(`Failed to get hire purchase records by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Get a single hire purchase record by ID
   * @param {string} id - Record ID (can be MongoDB ObjectId or custom string ID)
   * @returns {Promise<Object|null>} Hire purchase record or null
   */
  async getById(id) {
    try {
      // Try to find by MongoDB _id first
      if (mongoose.Types.ObjectId.isValid(id)) {
        const result = await this.findById(id, { lean: true });
        if (result) return result;
      }
      
      // Fallback to custom id field
      return await this.findOne({ customId: id }, { lean: true });
    } catch (error) {
      throw new Error(`Failed to get hire purchase record by ID: ${error.message}`);
    }
  }

  /**
   * Create a new hire purchase record
   * @param {Object} data - Record data
   * @returns {Promise<Object>} Created record
   */
  async createAsset(data) {
    try {
      // Generate a custom ID for frontend compatibility
      const customId = data.id || `hp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      
      // Convert taxFilingId to ObjectId if it's a string
      const taxFilingId = typeof data.taxFilingId === 'string' 
        ? new mongoose.Types.ObjectId(data.taxFilingId) 
        : data.taxFilingId;
      
      // Handle clientId - make it optional by using taxFilingId lookup or a placeholder
      let clientId = data.clientId;
      if (!clientId) {
        // Try to get clientId from TaxFiling
        const TaxFiling = mongoose.model('TaxFiling');
        const taxFiling = await TaxFiling.findById(taxFilingId).lean();
        clientId = taxFiling?.clientId || taxFilingId; // Fallback to taxFilingId as placeholder
      }
      clientId = typeof clientId === 'string' ? new mongoose.Types.ObjectId(clientId) : clientId;

      // Calculate derived fields
      const monthlyPrincipal = Number(data.monthlyPrincipal) || 0;
      const monthlyInterest = Number(data.monthlyInterest) || 0;
      const monthlyInstallment = monthlyPrincipal + monthlyInterest;
      
      const acquisitionCost = Number(data.acquisitionCost) || Number(data.purchasePrice) || 0;
      const downPayment = Number(data.downPayment) || 0;
      const principalPaid = Number(data.principalPaid) || 0;
      const principalCF = acquisitionCost - downPayment - principalPaid;
      
      const financeCharges = Number(data.financeCharges) || 0;
      const interestPaid = Number(data.interestPaid) || 0;
      const interestCF = financeCharges - interestPaid;
      
      const loanPeriodMonths = Number(data.loanPeriodMonths) || 60;
      const installmentPaid = Number(data.installmentPaid) || 0;
      const installmentCF = loanPeriodMonths - installmentPaid;

      const recordData = {
        customId,
        taxFilingId,
        clientId,
        description: data.description || '',
        assetType: data.assetType || 'Motor Vehicle',
        yearAcquired: data.yearAcquired || new Date().getFullYear(),
        dateAcquired: data.dateAcquired || '',
        acquisitionCost,
        remarks: data.remarks || '',
        
        // Financing Information
        financingBank: data.financingBank || '',
        interestMethod: data.interestMethod || 'undefined',
        purchasePrice: Number(data.purchasePrice) || acquisitionCost,
        downPayment,
        financeCharges,
        loanPeriodMonths,
        
        // Monthly Payments
        monthlyPrincipal,
        monthlyInterest,
        monthlyInstallment,
        
        // Balances B/F
        principalBalanceBF: Number(data.principalBalanceBF) || 0,
        interestBalanceBF: Number(data.interestBalanceBF) || 0,
        loanPeriodBalance: Number(data.loanPeriodBalance) || 0,
        
        // Payments This Year
        principalPaid,
        interestPaid,
        installmentPaid,
        interestRebate: Number(data.interestRebate) || 0,
        
        // Calculated Balances C/F
        principalCF,
        interestCF,
        installmentCF,
        
        // CA Link
        claimCA: data.claimCA || false,
        usageType: data.usageType || 'undefined',
        condition: data.condition || 'undefined',
        qualifyingCost: Number(data.qualifyingCost) || 0,
        iaPercentage: Number(data.iaPercentage) || 20,
        aaPercentage: Number(data.aaPercentage) || 20,
        qualifyingCostBF: Number(data.qualifyingCostBF) || 0,
        qualifyingCostAddition: Number(data.qualifyingCostAddition) || 0,
        residueValueBF: Number(data.residueValueBF) || 0,
        claimRestrictedPercentage: Number(data.claimRestrictedPercentage) || 0,
        customRestrictedPercentage: Number(data.customRestrictedPercentage) || 0,
        claimRestrictedAmount: Number(data.claimRestrictedAmount) || 0,
        specialClaimType: data.specialClaimType || 'none',
        notionalAllowanceApplied: data.notionalAllowanceApplied || false,
        para71Sch3Applied: data.para71Sch3Applied || false,
        
        // Disposal
        disposalStatus: data.disposalStatus || 'not-applicable',
        costDisposal: Number(data.costDisposal) || 0,
        disposalPrice: Number(data.disposalPrice) || 0,
        depreciationDeleted: Number(data.depreciationDeleted) || 0,
        controlTransferIn: data.controlTransferIn || false,
        controlTransferOut: data.controlTransferOut || false,
        
        // Links
        fixedAssetId: data.fixedAssetId || data.linkedFAId,
        
        // Source tracking
        source: data.source || 'manual',
        extractionMetadata: data.extractionMetadata || {},
      };

      const created = await this.create(recordData);
      
      // Return with customId as id for frontend compatibility
      const result = created.toObject ? created.toObject() : created;
      result.id = customId;
      return result;
    } catch (error) {
      throw new Error(`Failed to create hire purchase record: ${error.message}`);
    }
  }

  /**
   * Update a hire purchase record
   * @param {string} id - Record ID
   * @param {Object} data - Updated record data
   * @returns {Promise<Object|null>} Updated record or null
   */
  async updateAsset(id, data) {
    try {
      // Calculate derived fields if relevant data is provided
      if (data.monthlyPrincipal !== undefined || data.monthlyInterest !== undefined) {
        const monthlyPrincipal = Number(data.monthlyPrincipal) || 0;
        const monthlyInterest = Number(data.monthlyInterest) || 0;
        data.monthlyInstallment = monthlyPrincipal + monthlyInterest;
      }
      
      if (data.acquisitionCost !== undefined || data.downPayment !== undefined || data.principalPaid !== undefined) {
        const acquisitionCost = Number(data.acquisitionCost) || Number(data.purchasePrice) || 0;
        const downPayment = Number(data.downPayment) || 0;
        const principalPaid = Number(data.principalPaid) || 0;
        data.principalCF = acquisitionCost - downPayment - principalPaid;
      }
      
      if (data.financeCharges !== undefined || data.interestPaid !== undefined) {
        const financeCharges = Number(data.financeCharges) || 0;
        const interestPaid = Number(data.interestPaid) || 0;
        data.interestCF = financeCharges - interestPaid;
      }
      
      if (data.loanPeriodMonths !== undefined || data.installmentPaid !== undefined) {
        const loanPeriodMonths = Number(data.loanPeriodMonths) || 60;
        const installmentPaid = Number(data.installmentPaid) || 0;
        data.installmentCF = loanPeriodMonths - installmentPaid;
      }

      data.updatedAt = new Date();

      // Try to find by MongoDB _id first
      if (mongoose.Types.ObjectId.isValid(id)) {
        const result = await this.update(id, data);
        if (result) {
          const obj = result.toObject ? result.toObject() : result;
          obj.id = obj.customId || obj._id.toString();
          return obj;
        }
      }
      
      // Fallback to custom id field
      const result = await this.updateOne({ customId: id }, data);
      if (result) {
        const obj = result.toObject ? result.toObject() : result;
        obj.id = obj.customId || obj._id.toString();
        return obj;
      }
      
      return null;
    } catch (error) {
      throw new Error(`Failed to update hire purchase record: ${error.message}`);
    }
  }

  /**
   * Delete a hire purchase record
   * @param {string} id - Record ID
   * @returns {Promise<Object|null>} Deleted record or null
   */
  async deleteAsset(id) {
    try {
      // Try to find by MongoDB _id first
      if (mongoose.Types.ObjectId.isValid(id)) {
        const result = await this.delete(id);
        if (result) return result;
      }
      
      // Fallback to custom id field
      return await this.deleteOne({ customId: id });
    } catch (error) {
      throw new Error(`Failed to delete hire purchase record: ${error.message}`);
    }
  }

  /**
   * Get all hire purchase records for a client
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of hire purchase records
   */
  async getByClientId(clientId, options = {}) {
    try {
      const query = { clientId: new mongoose.Types.ObjectId(clientId) };
      return await this.find(query, { lean: true, sort: { createdAt: -1 }, ...options });
    } catch (error) {
      throw new Error(`Failed to get hire purchase records by client ID: ${error.message}`);
    }
  }

  /**
   * Bulk create hire purchase records
   * @param {string} taxFilingId - Tax filing ID
   * @param {Array} records - Array of record data
   * @returns {Promise<Array>} Array of created records
   */
  async bulkCreate(taxFilingId, records) {
    try {
      const createdRecords = [];
      for (const record of records) {
        const created = await this.createAsset({ ...record, taxFilingId });
        createdRecords.push(created);
      }
      return createdRecords;
    } catch (error) {
      throw new Error(`Failed to bulk create hire purchase records: ${error.message}`);
    }
  }

  /**
   * Delete all hire purchase records for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object>} Delete result
   */
  async deleteByTaxFilingId(taxFilingId) {
    try {
      return await this.deleteMany({ taxFilingId: new mongoose.Types.ObjectId(taxFilingId) });
    } catch (error) {
      throw new Error(`Failed to delete hire purchase records by tax filing ID: ${error.message}`);
    }
  }
}

module.exports = HirePurchaseRepository;

