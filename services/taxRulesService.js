const TaxRulesRepository = require('../repositories/TaxRulesRepository');
const UserRepository = require('../repositories/UserRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');
const mongoose = require('mongoose');
const ExcelJS = require('exceljs');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const fs = require('fs');
const path = require('path');

/**
 * Tax Rules Service
 * Handles business logic for tax rules and regulations operations
 */
class TaxRulesService {
  constructor() {
    this.taxRulesRepository = new TaxRulesRepository();
    this.userRepository = new UserRepository();
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all tax rules with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated tax rules
   */
  async getAllTaxRules(filters = {}, options = {}) {
    try {
      const paginationOptions = {
        page: options.page || 1,
        limit: options.limit || 10,
        sort: options.sort || { created_at: -1 },
        lean: true
      };

      const taxRules = await this.taxRulesRepository.paginate(filters, paginationOptions);
      
      // Populate creator information
      for (let rule of taxRules.docs) {
        if (rule.createdBy) {
          const creator = await this.userRepository.findById(rule.createdBy);
          rule.creator = creator ? {
            id: creator._id,
            name: creator.name,
            email: creator.email
          } : null;
        }
      }
      
      return taxRules;
    } catch (error) {
      throw new Error(`Error retrieving tax rules: ${error.message}`);
    }
  }

  /**
   * Get tax rule by ID
   * @param {string} id - Tax rule ID
   * @returns {Promise<Object|null>} Tax rule object
   */
  async getTaxRuleById(id) {
    try {
      const taxRule = await this.taxRulesRepository.findById(id);
      if (!taxRule) {
        return null;
      }

      // Populate creator information
      if (taxRule.createdBy) {
        const creator = await this.userRepository.findById(taxRule.createdBy);
        taxRule.creator = creator ? {
          id: creator._id,
          name: creator.name,
          email: creator.email
        } : null;
      }

      // Get related rules (dependencies)
      if (taxRule.dependencies && taxRule.dependencies.length > 0) {
        const relatedRules = await this.taxRulesRepository.find({
          _id: { $in: taxRule.dependencies }
        });
        taxRule.relatedRules = relatedRules;
      }

      return taxRule;
    } catch (error) {
      throw new Error(`Error retrieving tax rule: ${error.message}`);
    }
  }

  /**
   * Create new tax rule
   * @param {Object} taxRuleData - Tax rule data
   * @returns {Promise<Object>} Created tax rule
   */
  async createTaxRule(taxRuleData) {
    try {
      // Validate rule code uniqueness
      const existingRule = await this.taxRulesRepository.findOne({
        ruleCode: taxRuleData.ruleCode,
        effectiveYear: taxRuleData.effectiveYear
      });
      
      if (existingRule) {
        throw new Error('Tax rule with this code already exists for the specified year');
      }

      // Validate rule configuration
      const validation = await this.validateTaxRule(taxRuleData);
      if (!validation.isValid) {
        throw new Error(`Invalid tax rule configuration: ${validation.errors.join(', ')}`);
      }

      // Set default values
      taxRuleData.status = taxRuleData.status || 'draft';
      taxRuleData.priority = taxRuleData.priority || 1;
      taxRuleData.version = 1;
      taxRuleData.isCurrentVersion = true;

      const taxRule = await this.taxRulesRepository.create(taxRuleData);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: taxRuleData.createdBy,
        action: 'CREATE_TAX_RULE',
        resource: 'TaxRule',
        resourceId: taxRule._id,
        details: {
          ruleName: taxRuleData.ruleName,
          ruleCode: taxRuleData.ruleCode,
          category: taxRuleData.category,
          effectiveYear: taxRuleData.effectiveYear
        }
      });

      return taxRule;
    } catch (error) {
      throw new Error(`Error creating tax rule: ${error.message}`);
    }
  }

  /**
   * Update tax rule
   * @param {string} id - Tax rule ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated tax rule
   */
  async updateTaxRule(id, updateData) {
    try {
      const existingRule = await this.taxRulesRepository.findById(id);
      if (!existingRule) {
        return null;
      }

      // Validate rule code uniqueness if changed
      if (updateData.ruleCode && updateData.ruleCode !== existingRule.ruleCode) {
        const duplicateRule = await this.taxRulesRepository.findOne({
          ruleCode: updateData.ruleCode,
          effectiveYear: updateData.effectiveYear || existingRule.effectiveYear,
          _id: { $ne: id }
        });
        
        if (duplicateRule) {
          throw new Error('Tax rule with this code already exists for the specified year');
        }
      }

      // Validate rule configuration if changed
      if (updateData.ruleConfiguration) {
        const validation = await this.validateTaxRule({
          ...existingRule.toObject(),
          ...updateData
        });
        if (!validation.isValid) {
          throw new Error(`Invalid tax rule configuration: ${validation.errors.join(', ')}`);
        }
      }

      // Increment version if significant changes
      const significantFields = ['ruleConfiguration', 'conditions', 'effectiveYear'];
      const hasSignificantChanges = significantFields.some(field => updateData[field] !== undefined);
      
      if (hasSignificantChanges) {
        updateData.version = (existingRule.version || 1) + 1;
        updateData.lastModified = new Date();
      }

      const taxRule = await this.taxRulesRepository.update(id, updateData);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: updateData.updatedBy,
        action: 'UPDATE_TAX_RULE',
        resource: 'TaxRule',
        resourceId: id,
        details: {
          changes: updateData,
          previousData: existingRule,
          versionIncremented: hasSignificantChanges
        }
      });

      return taxRule;
    } catch (error) {
      throw new Error(`Error updating tax rule: ${error.message}`);
    }
  }

  /**
   * Delete tax rule
   * @param {string} id - Tax rule ID
   * @returns {Promise<Object|null>} Deleted tax rule
   */
  async deleteTaxRule(id) {
    try {
      const taxRule = await this.taxRulesRepository.findById(id);
      if (!taxRule) {
        return null;
      }

      // Check for dependencies
      const dependentRules = await this.taxRulesRepository.find({
        dependencies: id
      });
      
      if (dependentRules.length > 0) {
        throw new Error('Cannot delete tax rule that has dependent rules');
      }

      await this.taxRulesRepository.delete(id);

      // Log audit trail
      await this.auditLogRepository.create({
        userId: taxRule.updatedBy,
        action: 'DELETE_TAX_RULE',
        resource: 'TaxRule',
        resourceId: id,
        details: {
          deletedData: taxRule
        }
      });

      return taxRule;
    } catch (error) {
      throw new Error(`Error deleting tax rule: ${error.message}`);
    }
  }

  /**
   * Get tax rules by category
   * @param {string} category - Tax rule category
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Tax rules by category
   */
  async getTaxRulesByCategory(category, filters = {}, options = {}) {
    try {
      const categoryFilters = { ...filters, category };
      const taxRules = await this.taxRulesRepository.paginate(categoryFilters, {
        page: options.page || 1,
        limit: options.limit || 10,
        sort: options.sort || { created_at: -1 },
        lean: true
      });
      
      return taxRules;
    } catch (error) {
      throw new Error(`Error retrieving tax rules by category: ${error.message}`);
    }
  }

  /**
   * Get effective tax rules for a specific date
   * @param {Date} effectiveDate - Effective date
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Effective tax rules
   */
  async getEffectiveTaxRules(effectiveDate = new Date(), filters = {}, options = {}) {
    try {
      const year = effectiveDate.getFullYear();
      
      const effectiveFilters = {
        ...filters,
        status: 'active',
        effectiveYear: { $lte: year },
        $or: [
          { expiryYear: { $exists: false } },
          { expiryYear: null },
          { expiryYear: { $gte: year } }
        ]
      };

      const taxRules = await this.taxRulesRepository.paginate(effectiveFilters, {
        page: options.page || 1,
        limit: options.limit || 10,
        sort: options.sort || { created_at: -1 },
        lean: true
      });
      
      // Sort by priority and effective year (latest first)
      taxRules.docs.sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return b.effectiveYear - a.effectiveYear;
      });
      
      return taxRules;
    } catch (error) {
      throw new Error(`Error retrieving effective tax rules: ${error.message}`);
    }
  }

  /**
   * Calculate tax based on rules
   * @param {number} income - Taxable income
   * @param {string} category - Tax category
   * @param {Date} effectiveDate - Effective date
   * @param {Array} deductions - Deductions
   * @param {Array} exemptions - Exemptions
   * @returns {Promise<Object>} Tax calculation result
   */
  async calculateTax(income, category, effectiveDate = new Date(), deductions = [], exemptions = []) {
    try {
      // Get effective tax rules for the category
      const effectiveRules = await this.getEffectiveTaxRules(effectiveDate, { category });
      
      if (effectiveRules.docs.length === 0) {
        throw new Error(`No effective tax rules found for category: ${category}`);
      }

      let taxableIncome = income;
      let totalDeductions = 0;
      let totalExemptions = 0;
      let calculationSteps = [];
      
      // Apply deductions
      for (let deduction of deductions) {
        totalDeductions += deduction.amount;
        calculationSteps.push({
          step: 'deduction',
          description: deduction.description,
          amount: deduction.amount,
          runningTotal: taxableIncome - totalDeductions
        });
      }
      
      // Apply exemptions
      for (let exemption of exemptions) {
        totalExemptions += exemption.amount;
        calculationSteps.push({
          step: 'exemption',
          description: exemption.description,
          amount: exemption.amount,
          runningTotal: taxableIncome - totalDeductions - totalExemptions
        });
      }
      
      taxableIncome = Math.max(0, taxableIncome - totalDeductions - totalExemptions);
      
      let totalTax = 0;
      let appliedRules = [];
      
      // Apply tax rules in priority order
      for (let rule of effectiveRules.docs) {
        const ruleResult = this.applyTaxRule(rule, taxableIncome);
        if (ruleResult.applicable) {
          totalTax += ruleResult.taxAmount;
          appliedRules.push({
            ruleId: rule._id,
            ruleName: rule.ruleName,
            ruleCode: rule.ruleCode,
            taxAmount: ruleResult.taxAmount,
            rate: ruleResult.rate,
            calculation: ruleResult.calculation
          });
          
          calculationSteps.push({
            step: 'tax_calculation',
            description: `Applied ${rule.ruleName}`,
            amount: ruleResult.taxAmount,
            rate: ruleResult.rate,
            runningTotal: totalTax
          });
        }
      }
      
      return {
        originalIncome: income,
        totalDeductions,
        totalExemptions,
        taxableIncome,
        totalTax,
        netIncome: income - totalTax,
        effectiveRate: income > 0 ? (totalTax / income) * 100 : 0,
        marginalRate: this.calculateMarginalRate(appliedRules),
        appliedRules,
        calculationSteps,
        calculationDate: new Date(),
        effectiveDate
      };
    } catch (error) {
      throw new Error(`Error calculating tax: ${error.message}`);
    }
  }

  /**
   * Apply a single tax rule to income
   * @param {Object} rule - Tax rule
   * @param {number} taxableIncome - Taxable income
   * @returns {Object} Rule application result
   */
  applyTaxRule(rule, taxableIncome) {
    try {
      const config = rule.ruleConfiguration;
      
      // Check if rule is applicable based on conditions
      if (rule.conditions && rule.conditions.length > 0) {
        const applicable = this.evaluateConditions(rule.conditions, { income: taxableIncome });
        if (!applicable) {
          return { applicable: false, taxAmount: 0 };
        }
      }
      
      let taxAmount = 0;
      let rate = 0;
      let calculation = '';
      
      switch (config.type) {
        case 'flat_rate':
          rate = config.rate;
          taxAmount = taxableIncome * (rate / 100);
          calculation = `${taxableIncome} × ${rate}% = ${taxAmount}`;
          break;
          
        case 'progressive':
          const brackets = config.brackets || [];
          let remainingIncome = taxableIncome;
          let progressiveCalculation = [];
          
          for (let bracket of brackets) {
            if (remainingIncome <= 0) break;
            
            const bracketIncome = Math.min(remainingIncome, bracket.max - bracket.min);
            const bracketTax = bracketIncome * (bracket.rate / 100);
            taxAmount += bracketTax;
            
            progressiveCalculation.push(
              `${bracketIncome} × ${bracket.rate}% = ${bracketTax}`
            );
            
            remainingIncome -= bracketIncome;
          }
          
          rate = taxableIncome > 0 ? (taxAmount / taxableIncome) * 100 : 0;
          calculation = progressiveCalculation.join(' + ');
          break;
          
        case 'fixed_amount':
          taxAmount = config.amount || 0;
          calculation = `Fixed amount: ${taxAmount}`;
          break;
          
        case 'threshold':
          if (taxableIncome >= config.threshold) {
            rate = config.rate;
            taxAmount = (taxableIncome - config.threshold) * (rate / 100);
            calculation = `(${taxableIncome} - ${config.threshold}) × ${rate}% = ${taxAmount}`;
          }
          break;
          
        default:
          throw new Error(`Unsupported tax rule type: ${config.type}`);
      }
      
      // Apply minimum and maximum limits
      if (config.minTax && taxAmount < config.minTax) {
        taxAmount = config.minTax;
        calculation += ` (minimum: ${config.minTax})`;
      }
      
      if (config.maxTax && taxAmount > config.maxTax) {
        taxAmount = config.maxTax;
        calculation += ` (maximum: ${config.maxTax})`;
      }
      
      return {
        applicable: true,
        taxAmount: Math.round(taxAmount * 100) / 100, // Round to 2 decimal places
        rate,
        calculation
      };
    } catch (error) {
      throw new Error(`Error applying tax rule: ${error.message}`);
    }
  }

  /**
   * Evaluate rule conditions
   * @param {Array} conditions - Rule conditions
   * @param {Object} context - Evaluation context
   * @returns {boolean} Whether conditions are met
   */
  evaluateConditions(conditions, context) {
    try {
      for (let condition of conditions) {
        const { field, operator, value } = condition;
        const fieldValue = context[field];
        
        switch (operator) {
          case 'gt':
            if (!(fieldValue > value)) return false;
            break;
          case 'gte':
            if (!(fieldValue >= value)) return false;
            break;
          case 'lt':
            if (!(fieldValue < value)) return false;
            break;
          case 'lte':
            if (!(fieldValue <= value)) return false;
            break;
          case 'eq':
            if (fieldValue !== value) return false;
            break;
          case 'ne':
            if (fieldValue === value) return false;
            break;
          case 'in':
            if (!Array.isArray(value) || !value.includes(fieldValue)) return false;
            break;
          case 'nin':
            if (Array.isArray(value) && value.includes(fieldValue)) return false;
            break;
          default:
            throw new Error(`Unsupported condition operator: ${operator}`);
        }
      }
      
      return true;
    } catch (error) {
      throw new Error(`Error evaluating conditions: ${error.message}`);
    }
  }

  /**
   * Calculate marginal tax rate
   * @param {Array} appliedRules - Applied tax rules
   * @returns {number} Marginal tax rate
   */
  calculateMarginalRate(appliedRules) {
    if (appliedRules.length === 0) return 0;
    
    // Find the highest rate from progressive rules or the last applied rate
    let marginalRate = 0;
    
    for (let rule of appliedRules) {
      if (rule.rate > marginalRate) {
        marginalRate = rule.rate;
      }
    }
    
    return marginalRate;
  }

  /**
   * Validate tax rule configuration
   * @param {Object} taxRuleData - Tax rule data
   * @returns {Promise<Object>} Validation result
   */
  async validateTaxRule(taxRuleData) {
    try {
      const errors = [];
      const config = taxRuleData.ruleConfiguration;
      
      if (!config || typeof config !== 'object') {
        errors.push('Rule configuration is required and must be an object');
        return { isValid: false, errors };
      }
      
      // Validate based on rule type
      switch (config.type) {
        case 'flat_rate':
          if (typeof config.rate !== 'number' || config.rate < 0 || config.rate > 100) {
            errors.push('Flat rate must be a number between 0 and 100');
          }
          break;
          
        case 'progressive':
          if (!Array.isArray(config.brackets) || config.brackets.length === 0) {
            errors.push('Progressive tax must have at least one bracket');
          } else {
            for (let i = 0; i < config.brackets.length; i++) {
              const bracket = config.brackets[i];
              if (typeof bracket.min !== 'number' || typeof bracket.max !== 'number') {
                errors.push(`Bracket ${i + 1}: min and max must be numbers`);
              }
              if (bracket.min >= bracket.max) {
                errors.push(`Bracket ${i + 1}: min must be less than max`);
              }
              if (typeof bracket.rate !== 'number' || bracket.rate < 0 || bracket.rate > 100) {
                errors.push(`Bracket ${i + 1}: rate must be a number between 0 and 100`);
              }
            }
          }
          break;
          
        case 'fixed_amount':
          if (typeof config.amount !== 'number' || config.amount < 0) {
            errors.push('Fixed amount must be a non-negative number');
          }
          break;
          
        case 'threshold':
          if (typeof config.threshold !== 'number' || config.threshold < 0) {
            errors.push('Threshold must be a non-negative number');
          }
          if (typeof config.rate !== 'number' || config.rate < 0 || config.rate > 100) {
            errors.push('Threshold rate must be a number between 0 and 100');
          }
          break;
          
        default:
          errors.push(`Unsupported rule type: ${config.type}`);
      }
      
      // Validate conditions if present
      if (taxRuleData.conditions && Array.isArray(taxRuleData.conditions)) {
        for (let i = 0; i < taxRuleData.conditions.length; i++) {
          const condition = taxRuleData.conditions[i];
          if (!condition.field || !condition.operator || condition.value === undefined) {
            errors.push(`Condition ${i + 1}: field, operator, and value are required`);
          }
        }
      }
      
      return {
        isValid: errors.length === 0,
        errors
      };
    } catch (error) {
      throw new Error(`Error validating tax rule: ${error.message}`);
    }
  }

  /**
   * Get tax rule versions
   * @param {string} ruleId - Tax rule ID
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Tax rule versions
   */
  async getTaxRuleVersions(ruleId, options = {}) {
    try {
      const baseRule = await this.taxRulesRepository.findById(ruleId);
      if (!baseRule) {
        return null;
      }
      
      const versions = await this.taxRulesRepository.paginate(
        {
          $or: [
            { _id: ruleId },
            { parentRuleId: ruleId }
          ]
        },
        {
          page: options.page || 1,
          limit: options.limit || 10,
          sort: options.sort || { created_at: -1 },
          lean: true
        }
      );
      
      return versions;
    } catch (error) {
      throw new Error(`Error retrieving tax rule versions: ${error.message}`);
    }
  }

  /**
   * Create tax rule version
   * @param {string} ruleId - Tax rule ID
   * @param {Object} versionData - Version data
   * @returns {Promise<Object|null>} Created version
   */
  async createTaxRuleVersion(ruleId, versionData) {
    try {
      const baseRule = await this.taxRulesRepository.findById(ruleId);
      if (!baseRule) {
        return null;
      }
      
      // Create new version
      const newVersion = {
        ...baseRule.toObject(),
        _id: undefined,
        parentRuleId: ruleId,
        version: (baseRule.version || 1) + 1,
        isCurrentVersion: false,
        versionNotes: versionData.versionNotes,
        ruleConfiguration: versionData.ruleConfiguration || baseRule.ruleConfiguration,
        effectiveDate: versionData.effectiveDate,
        createdBy: versionData.createdBy,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const version = await this.taxRulesRepository.create(newVersion);
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: versionData.createdBy,
        action: 'CREATE_TAX_RULE_VERSION',
        resource: 'TaxRule',
        resourceId: version._id,
        details: {
          parentRuleId: ruleId,
          version: newVersion.version,
          versionNotes: versionData.versionNotes
        }
      });
      
      return version;
    } catch (error) {
      throw new Error(`Error creating tax rule version: ${error.message}`);
    }
  }

  /**
   * Activate tax rule version
   * @param {string} ruleId - Tax rule ID
   * @param {string} versionId - Version ID
   * @param {string} activatedBy - User who activated the version
   * @returns {Promise<Object|null>} Activation result
   */
  async activateTaxRuleVersion(ruleId, versionId, activatedBy) {
    const session = await mongoose.startSession();
    
    try {
      return await session.withTransaction(async () => {
        const baseRule = await this.taxRulesRepository.findById(ruleId);
        const version = await this.taxRulesRepository.findById(versionId);
        
        if (!baseRule || !version) {
          return null;
        }
        
        // Deactivate current version
        await this.taxRulesRepository.update(ruleId, {
          isCurrentVersion: false,
          updatedBy: activatedBy
        });
        
        // Update base rule with version data
        await this.taxRulesRepository.update(ruleId, {
          ruleConfiguration: version.ruleConfiguration,
          version: version.version,
          isCurrentVersion: true,
          lastActivated: new Date(),
          updatedBy: activatedBy
        });
        
        // Log audit trail
        await this.auditLogRepository.create({
          userId: activatedBy,
          action: 'ACTIVATE_TAX_RULE_VERSION',
          resource: 'TaxRule',
          resourceId: ruleId,
          details: {
            activatedVersionId: versionId,
            version: version.version
          }
        });
        
        return {
          ruleId,
          versionId,
          version: version.version,
          activatedAt: new Date()
        };
      });
    } catch (error) {
      throw new Error(`Error activating tax rule version: ${error.message}`);
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get tax rule categories
   * @returns {Promise<Array>} Tax rule categories
   */
  async getTaxRuleCategories() {
    try {
      const categories = await this.taxRulesRepository.aggregate([
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            activeCount: {
              $sum: {
                $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
              }
            }
          }
        },
        {
          $project: {
            category: '$_id',
            totalRules: '$count',
            activeRules: '$activeCount',
            _id: 0
          }
        },
        { $sort: { category: 1 } }
      ]);
      
      return categories;
    } catch (error) {
      throw new Error(`Error retrieving tax rule categories: ${error.message}`);
    }
  }

  /**
   * Import tax rules from file
   * @param {Buffer} fileBuffer - File buffer
   * @param {string} mimeType - File MIME type
   * @param {boolean} validateOnly - Whether to only validate
   * @param {string} importedBy - User who imported
   * @returns {Promise<Object>} Import result
   */
  async importTaxRules(fileBuffer, mimeType, validateOnly = false, importedBy) {
    try {
      let taxRulesData = [];
      
      // Parse file based on type
      if (mimeType === 'application/json') {
        taxRulesData = JSON.parse(fileBuffer.toString());
      } else if (mimeType === 'text/csv' || mimeType === 'application/vnd.ms-excel') {
        // Parse CSV/Excel (simplified implementation)
        const csvData = fileBuffer.toString();
        const lines = csvData.split('\n');
        const headers = lines[0].split(',');
        
        for (let i = 1; i < lines.length; i++) {
          if (lines[i].trim()) {
            const values = lines[i].split(',');
            const rule = {};
            headers.forEach((header, index) => {
              rule[header.trim()] = values[index]?.trim();
            });
            taxRulesData.push(rule);
          }
        }
      } else {
        throw new Error('Unsupported file format');
      }
      
      const results = {
        total: taxRulesData.length,
        valid: 0,
        invalid: 0,
        created: 0,
        errors: [],
        validationResults: []
      };
      
      // Validate each rule
      for (let i = 0; i < taxRulesData.length; i++) {
        const ruleData = taxRulesData[i];
        const validation = await this.validateTaxRule(ruleData);
        
        results.validationResults.push({
          index: i + 1,
          ruleName: ruleData.ruleName,
          isValid: validation.isValid,
          errors: validation.errors
        });
        
        if (validation.isValid) {
          results.valid++;
          
          if (!validateOnly) {
            try {
              ruleData.createdBy = importedBy;
              await this.createTaxRule(ruleData);
              results.created++;
            } catch (error) {
              results.errors.push({
                index: i + 1,
                ruleName: ruleData.ruleName,
                error: error.message
              });
            }
          }
        } else {
          results.invalid++;
        }
      }
      
      return results;
    } catch (error) {
      throw new Error(`Error importing tax rules: ${error.message}`);
    }
  }

  /**
   * Export tax rules
   * @param {Object} filters - Filter criteria
   * @param {string} format - Export format
   * @returns {Promise<Object>} Export data
   */
  async exportTaxRules(filters = {}, format = 'csv') {
    try {
      const taxRules = await this.taxRulesRepository.find(filters, {
        sort: { category: 1, effectiveYear: -1, ruleName: 1 }
      });
      
      if (taxRules.length === 0) {
        return null;
      }
      
      const exportData = taxRules.map(rule => ({
        id: rule._id,
        ruleName: rule.ruleName,
        ruleCode: rule.ruleCode,
        category: rule.category,
        description: rule.description,
        effectiveYear: rule.effectiveYear,
        expiryYear: rule.expiryYear,
        status: rule.status,
        priority: rule.priority,
        version: rule.version,
        ruleConfiguration: JSON.stringify(rule.ruleConfiguration),
        conditions: JSON.stringify(rule.conditions),
        applicableEntities: JSON.stringify(rule.applicableEntities),
        createdAt: rule.createdAt,
        updatedAt: rule.updatedAt
      }));
      
      if (format === 'json') {
        return {
          buffer: Buffer.from(JSON.stringify(exportData, null, 2)),
          filename: `tax_rules_${Date.now()}.json`,
          contentType: 'application/json'
        };
      }
      
      if (format === 'csv') {
        const csvWriter = createCsvWriter({
          path: '',
          header: [
            { id: 'id', title: 'ID' },
            { id: 'ruleName', title: 'Rule Name' },
            { id: 'ruleCode', title: 'Rule Code' },
            { id: 'category', title: 'Category' },
            { id: 'description', title: 'Description' },
            { id: 'effectiveYear', title: 'Effective Year' },
            { id: 'expiryYear', title: 'Expiry Year' },
            { id: 'status', title: 'Status' },
            { id: 'priority', title: 'Priority' },
            { id: 'version', title: 'Version' },
            { id: 'ruleConfiguration', title: 'Rule Configuration' },
            { id: 'conditions', title: 'Conditions' },
            { id: 'applicableEntities', title: 'Applicable Entities' },
            { id: 'createdAt', title: 'Created At' },
            { id: 'updatedAt', title: 'Updated At' }
          ]
        });
        
        const csvContent = await csvWriter.writeRecords(exportData);
        return {
          buffer: Buffer.from(csvContent),
          filename: `tax_rules_${Date.now()}.csv`,
          contentType: 'text/csv'
        };
      }
      
      if (format === 'excel') {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Tax Rules');
        
        worksheet.columns = [
          { header: 'ID', key: 'id', width: 25 },
          { header: 'Rule Name', key: 'ruleName', width: 30 },
          { header: 'Rule Code', key: 'ruleCode', width: 15 },
          { header: 'Category', key: 'category', width: 20 },
          { header: 'Description', key: 'description', width: 40 },
          { header: 'Effective Year', key: 'effectiveYear', width: 15 },
          { header: 'Expiry Year', key: 'expiryYear', width: 15 },
          { header: 'Status', key: 'status', width: 12 },
          { header: 'Priority', key: 'priority', width: 10 },
          { header: 'Version', key: 'version', width: 10 },
          { header: 'Rule Configuration', key: 'ruleConfiguration', width: 30 },
          { header: 'Conditions', key: 'conditions', width: 30 },
          { header: 'Applicable Entities', key: 'applicableEntities', width: 25 },
          { header: 'Created At', key: 'createdAt', width: 20 },
          { header: 'Updated At', key: 'updatedAt', width: 20 }
        ];
        
        worksheet.addRows(exportData);
        
        const buffer = await workbook.xlsx.writeBuffer();
        return {
          buffer,
          filename: `tax_rules_${Date.now()}.xlsx`,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        };
      }
      
      throw new Error('Unsupported export format');
    } catch (error) {
      throw new Error(`Error exporting tax rules: ${error.message}`);
    }
  }

  /**
   * Get tax rule statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Grouping field
   * @returns {Promise<Object>} Tax rule statistics
   */
  async getTaxRuleStats(filters = {}, groupBy = 'category') {
    try {
      // Group by metadata.category or section
      const groupField = groupBy === 'category' ? '$metadata.category' : `$${groupBy}`;
      
      const stats = await this.taxRulesRepository.aggregate([
        { $match: filters },
        {
          $group: {
            _id: groupField,
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);
      
      // Get overall statistics
      const overallStats = await this.taxRulesRepository.aggregate([
        { $match: filters },
        {
          $group: {
            _id: null,
            totalRules: { $sum: 1 },
            uniqueSections: { $addToSet: '$section' }
          }
        }
      ]);
      
      const overall = overallStats[0] || {};
      
      return {
        groupedStats: stats,
        overallStats: {
          totalRules: overall.totalRules || 0,
          uniqueSections: overall.uniqueSections ? overall.uniqueSections.length : 0
        },
        groupBy
      };
    } catch (error) {
      throw new Error(`Error retrieving tax rule statistics: ${error.message}`);
    }
  }

  /**
   * Get tax rules statistics (alias for getTaxRuleStats)
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Grouping field
   * @param {string} userRole - User role (unused, kept for compatibility)
   * @param {string} userId - User ID (unused, kept for compatibility)
   * @returns {Promise<Object>} Tax rule statistics
   */
  async getTaxRulesStatistics(filters = {}, groupBy = 'category', userRole = null, userId = null) {
    return this.getTaxRuleStats(filters, groupBy);
  }

  /**
   * Search tax rules
   * @param {string} searchQuery - Search query
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Search results
   */
  async searchTaxRules(searchQuery, filters = {}, options = {}) {
    try {
      const searchFilters = {
        ...filters,
        $or: [
          { ruleName: { $regex: searchQuery, $options: 'i' } },
          { ruleCode: { $regex: searchQuery, $options: 'i' } },
          { description: { $regex: searchQuery, $options: 'i' } },
          { category: { $regex: searchQuery, $options: 'i' } }
        ]
      };
      
      const searchResults = await this.taxRulesRepository.paginate(searchFilters, {
        page: options.page || 1,
        limit: options.limit || 10,
        sort: options.sort || { created_at: -1 },
        lean: true
      });
      
      // Add relevance scoring
      for (let rule of searchResults.docs) {
        let score = 0;
        const query = searchQuery.toLowerCase();
        
        if (rule.ruleName.toLowerCase().includes(query)) score += 3;
        if (rule.ruleCode.toLowerCase().includes(query)) score += 2;
        if (rule.description.toLowerCase().includes(query)) score += 1;
        if (rule.category.toLowerCase().includes(query)) score += 1;
        
        rule.relevanceScore = score;
      }
      
      // Sort by relevance score
      searchResults.docs.sort((a, b) => b.relevanceScore - a.relevanceScore);
      
      return searchResults;
    } catch (error) {
      throw new Error(`Error searching tax rules: ${error.message}`);
    }
  }

  /**
   * Get tax rule dependencies
   * @param {string} ruleId - Tax rule ID
   * @returns {Promise<Object|null>} Rule dependencies
   */
  async getTaxRuleDependencies(ruleId) {
    try {
      const rule = await this.taxRulesRepository.findById(ruleId);
      if (!rule) {
        return null;
      }
      
      // Get rules that this rule depends on
      const dependencies = rule.dependencies && rule.dependencies.length > 0 ?
        await this.taxRulesRepository.find({ _id: { $in: rule.dependencies } }) : [];
      
      // Get rules that depend on this rule
      const dependents = await this.taxRulesRepository.find({ dependencies: ruleId });
      
      return {
        rule: {
          id: rule._id,
          ruleName: rule.ruleName,
          ruleCode: rule.ruleCode,
          category: rule.category
        },
        dependencies: dependencies.map(dep => ({
          id: dep._id,
          ruleName: dep.ruleName,
          ruleCode: dep.ruleCode,
          category: dep.category
        })),
        dependents: dependents.map(dep => ({
          id: dep._id,
          ruleName: dep.ruleName,
          ruleCode: dep.ruleCode,
          category: dep.category
        }))
      };
    } catch (error) {
      throw new Error(`Error retrieving tax rule dependencies: ${error.message}`);
    }
  }

  /**
   * Clone tax rule
   * @param {string} ruleId - Tax rule ID
   * @param {Object} cloneOptions - Clone options
   * @param {string} clonedBy - User who cloned the rule
   * @returns {Promise<Object|null>} Cloned rule
   */
  async cloneTaxRule(ruleId, cloneOptions, clonedBy) {
    try {
      const originalRule = await this.taxRulesRepository.findById(ruleId);
      if (!originalRule) {
        return null;
      }
      
      const clonedRuleData = {
        ...originalRule.toObject(),
        _id: undefined,
        ruleName: cloneOptions.newRuleName,
        ruleCode: cloneOptions.newRuleCode,
        effectiveYear: cloneOptions.effectiveYear || originalRule.effectiveYear,
        status: 'draft',
        version: 1,
        isCurrentVersion: true,
        parentRuleId: ruleId,
        createdBy: clonedBy,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const clonedRule = await this.createTaxRule(clonedRuleData);
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: clonedBy,
        action: 'CLONE_TAX_RULE',
        resource: 'TaxRule',
        resourceId: clonedRule._id,
        details: {
          originalRuleId: ruleId,
          newRuleName: cloneOptions.newRuleName,
          newRuleCode: cloneOptions.newRuleCode
        }
      });
      
      return clonedRule;
    } catch (error) {
      throw new Error(`Error cloning tax rule: ${error.message}`);
    }
  }

  /**
   * Bulk update tax rules
   * @param {Array} ruleIds - Array of rule IDs
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Bulk update result
   */
  async bulkUpdateTaxRules(ruleIds, updateData) {
    try {
      const results = {
        total: ruleIds.length,
        updated: 0,
        failed: 0,
        errors: []
      };
      
      for (let ruleId of ruleIds) {
        try {
          await this.updateTaxRule(ruleId, updateData);
          results.updated++;
        } catch (error) {
          results.failed++;
          results.errors.push({
            ruleId,
            error: error.message
          });
        }
      }
      
      // Log audit trail
      await this.auditLogRepository.create({
        userId: updateData.updatedBy,
        action: 'BULK_UPDATE_TAX_RULES',
        resource: 'TaxRule',
        resourceId: null,
        details: {
          ruleIds,
          updateData,
          results
        }
      });
      
      return results;
    } catch (error) {
      throw new Error(`Error bulk updating tax rules: ${error.message}`);
    }
  }
}

module.exports = TaxRulesService;