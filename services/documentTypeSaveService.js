const DocumentExtraction = require('../models/DocumentExtraction');
const FinancialStatement = require('../models/FinancialStatement');
const IncomeStatement = require('../models/IncomeStatement');
const BalanceSheet = require('../models/BalanceSheet');
const ManufacturingAccount = require('../models/ManufacturingAccount');
const NotificationService = require('./notificationService');
const TaxFiling = require('../models/TaxFiling');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Document Type Save Service
 * 
 * Dynamically saves extracted data for each document type found in the extraction result.
 * Supports all document types defined in seed-document-types.js
 */
class DocumentTypeSaveService {
  /**
   * Save extraction result by document types dynamically
   * 
   * @param {Object} extractionResult - Full extraction result from AI engine
   * @param {Object} options - Options for saving
   * @param {String} options.taxFilingId - Tax filing ID (required)
   * @param {Object} options.fileInfo - File information (optional)
   * @returns {Promise<Object>} Save results summary
   */
  static async saveByDocumentTypes(extractionResult, options = {}) {
    const {
      taxFilingId,
      userId,
      fileInfo = {}
    } = options;

    // Validate required fields - only taxFilingId is required
    if (!taxFilingId) {
      throw new Error('taxFilingId is required');
    }

    const results = {
      saved: [],
      failed: [],
      notifications: []
    };

    try {
      // Extract the full result (may be nested)
      const fullResult = extractionResult?.data || extractionResult;
      
      // Get extracted data - can be in different locations
      const extractedData = fullResult?.items?.extractedData || 
                           fullResult?.extractedData || 
                           fullResult?.data?.extractedData ||
                           fullResult;

      // Check if we have sections (multi-document PDF)
      const sections = extractedData?.sections || {};
      
      // Also check for direct document type data at root level
      const rootLevelData = {};
      const documentTypeKeys = [
        'manufacturing_account', 'income_statement', 'balance_sheet',
        'trial_balance', 'dividend_warrant', 'dividend_list', 
        'hp_agreement', 'fa_ca_hp_template', 'tenancy_agreement',
        'wht_forms', 'cp204', 'secretarial_doc', 'fixed_asset_listing',
        'audit_report', 'general_ledger', 'general_financial_documents'
      ];

      // Check root level for document type data
      documentTypeKeys.forEach(key => {
        if (extractedData[key]) {
          rootLevelData[key] = extractedData[key];
        }
      });

      // If we have sections, save each section separately
      const allDocumentTypes = new Set(Object.keys(sections));
      Object.keys(rootLevelData).forEach(key => allDocumentTypes.add(key));

      if (allDocumentTypes.size === 0) {
        logger.warn('No document types found in extraction result');
        return results;
      }

      logger.info(`Found ${allDocumentTypes.size} document type(s) to save: ${Array.from(allDocumentTypes).join(', ')}`);

      // Get tax filing for additional info
      const taxFiling = await TaxFiling.findById(taxFilingId).lean();
      
      if (!taxFiling) {
        throw new Error(`Tax filing ${taxFilingId} not found`);
      }

      // Process each document type
      for (const docType of allDocumentTypes) {
        try {
          let sectionData = null;
          
          // Get data from sections or root level
          if (sections[docType]) {
            // If multiple pages exist, merge them into a single section data
            sectionData = this.mergeSectionData(docType, sections[docType], rootLevelData[docType]);
          } else if (rootLevelData[docType]) {
            sectionData = rootLevelData[docType];
          }

          if (!sectionData) {
            logger.warn(`No data found for document type: ${docType}`);
            continue;
          }

          // Extract company information
          const companyInfo = this.extractCompanyInfo(sectionData, extractedData);

          // Save based on document type
          const saveResult = await this.saveDocumentType(docType, {
            sectionData,
            companyInfo,
            taxFilingId,
            fileInfo,
            extractedData: fullResult,
            taxFiling
          });

          if (saveResult.success) {
            results.saved.push({
              documentType: docType,
              documentId: saveResult.documentId,
              model: saveResult.model
            });

          

            // Create notification for successful save
            await this.createSaveNotification({
              taxFilingId,
              userId,
              documentType: docType,
              fileName: fileInfo.fileName || 'document',
              documentId: saveResult.documentId,
              success: true
            });

            results.notifications.push({
              documentType: docType,
              status: 'sent'
            });

            logger.info(`Successfully saved ${docType} (${saveResult.model}): ${saveResult.documentId}`);
          } else {
            results.failed.push({
              documentType: docType,
              error: saveResult.error
            });
            logger.error(`Failed to save ${docType}: ${saveResult.error}`);
          }
        } catch (error) {
          logger.error(`Error saving document type ${docType}:`, error);
          results.failed.push({
            documentType: docType,
            error: error.message
          });
        }
      }

      // Create summary notification if multiple document types were saved
      if (results.saved.length > 1) {
        await this.createSummaryNotification({
          taxFilingId,
          userId,
          savedCount: results.saved.length,
          fileName: fileInfo.fileName || 'document',
          documentTypes: results.saved.map(r => r.documentType)
        });
      }

      return results;
    } catch (error) {
      logger.error('Error in saveByDocumentTypes:', error);
      throw error;
    }
  }

  /**
   * Extract company information from section data
   */
  static extractCompanyInfo(sectionData, extractedData) {
    const companyInfo = {};

    // Check section data first
    if (sectionData?.companyInformation) {
      Object.assign(companyInfo, sectionData.companyInformation);
    }
    if (sectionData?.['Company Information']) {
      Object.assign(companyInfo, sectionData['Company Information']);
    }
    if (sectionData?.company_information) {
      Object.assign(companyInfo, sectionData.company_information);
    }

    // Check root extracted data
    if (extractedData?.companyInformation) {
      Object.assign(companyInfo, extractedData.companyInformation);
    }

    // Normalize field names
    const normalized = {};
    if (companyInfo.name || companyInfo.NAME || companyInfo.companyName) {
      normalized.name = companyInfo.name || companyInfo.NAME || companyInfo.companyName;
    }
    if (companyInfo.taxFileNumber || companyInfo['TAX FILE NO.'] || companyInfo.taxFileNo) {
      normalized.taxFileNumber = companyInfo.taxFileNumber || companyInfo['TAX FILE NO.'] || companyInfo.taxFileNo;
    }
    if (companyInfo.companyNumber || companyInfo['CO. NO.'] || companyInfo.companyNo) {
      normalized.companyNumber = companyInfo.companyNumber || companyInfo['CO. NO.'] || companyInfo.companyNo;
    }
    if (companyInfo.basisPeriod || companyInfo['BASIS PERIOD']) {
      normalized.basisPeriod = companyInfo.basisPeriod || companyInfo['BASIS PERIOD'];
    }
    if (companyInfo.yearOfAssessment || companyInfo['YEAR OF ASSESSMENT']) {
      normalized.yearOfAssessment = companyInfo.yearOfAssessment || companyInfo['YEAR OF ASSESSMENT'];
    }

    return normalized;
  }

  /**
   * Merge section data from multiple pages into a single data object
   * Handles cases where the same document type appears on multiple pages
   */
  static mergeSectionData(docType, section, rootLevelData) {
    // If section already has merged data, use it
    if (section.data) {
      let mergedData = JSON.parse(JSON.stringify(section.data)); // Deep copy
      
      // Log to verify data structure
      logger.debug('mergeSectionData: Processing section data', {
        docType,
        hasManufacturingAccount: !!mergedData.manufacturingAccount,
        hasProfitAndLoss: !!mergedData.profitAndLoss,
        hasBalanceSheet: !!mergedData.balanceSheet,
        manufacturingAccountItems: mergedData.manufacturingAccount?.rawMaterials?.openingStockItems?.length || 0,
        profitAndLossItems: mergedData.profitAndLoss?.revenueItems?.length || 0,
        balanceSheetItems: mergedData.balanceSheet?.currentAssetItems?.length || 0
      });
      
      // Merge with root level data if it exists
      if (rootLevelData) {
        mergedData = this.deepMerge(mergedData, rootLevelData);
      }
      
      // Special handling for income statement to merge operatingExpenses if separate
      if (docType === 'income_statement' && section.data.profitAndLoss) {
        // Merge operatingExpenses.items into profitAndLoss.operatingExpenseItems if separate
        if (section.data.operatingExpenses && section.data.operatingExpenses.items && Array.isArray(section.data.operatingExpenses.items)) {
          if (!mergedData.profitAndLoss.operatingExpenseItems) {
            mergedData.profitAndLoss.operatingExpenseItems = [];
          }
          // Add items that don't already exist (by description)
          const existingDescriptions = new Set(
            mergedData.profitAndLoss.operatingExpenseItems.map(item => item.description)
          );
          section.data.operatingExpenses.items.forEach(item => {
            if (!existingDescriptions.has(item.description)) {
              mergedData.profitAndLoss.operatingExpenseItems.push(item);
            }
          });
          // Update operatingExpenses total if provided and current is 0 or missing
          if (section.data.operatingExpenses.total && (!mergedData.profitAndLoss.operatingExpenses || mergedData.profitAndLoss.operatingExpenses === 0)) {
            mergedData.profitAndLoss.operatingExpenses = section.data.operatingExpenses.total;
          }
        }
        // Use netProfit from root level if profitAndLoss netProfit is 0 or missing
        if (section.data.netProfit !== undefined && section.data.netProfit !== null && 
            (!mergedData.profitAndLoss.netProfit || mergedData.profitAndLoss.netProfit === 0)) {
          mergedData.profitAndLoss.netProfit = section.data.netProfit;
        }
      }
      
      return mergedData;
    }
    
    // If no pre-merged data, try to merge from pages (if they have data)
    // This is a fallback - normally AI should provide merged data
    if (section.pages && Array.isArray(section.pages) && section.pages.length > 1) {
      logger.info(`Merging data from ${section.pages.length} pages for ${docType}`);
      // For now, return the section itself (AI should provide merged data)
      // If pages have separate data, we'd need to implement page-by-page merging here
    }
    
    // Fallback: use section itself or root level data
    return rootLevelData || section;
  }

  /**
   * Deep merge two objects
   */
  static deepMerge(target, source) {
    const output = Object.assign({}, target);
    if (this.isObject(target) && this.isObject(source)) {
      Object.keys(source).forEach(key => {
        if (this.isObject(source[key])) {
          if (!(key in target)) {
            Object.assign(output, { [key]: source[key] });
          } else {
            output[key] = this.deepMerge(target[key], source[key]);
          }
        } else if (Array.isArray(source[key])) {
          // For arrays, concatenate unique items
          if (!output[key]) {
            output[key] = [];
          }
          const existingIds = new Set((output[key] || []).map(item => 
            item.description || item.id || JSON.stringify(item)
          ));
          source[key].forEach(item => {
            const itemId = item.description || item.id || JSON.stringify(item);
            if (!existingIds.has(itemId)) {
              output[key].push(item);
              existingIds.add(itemId);
            }
          });
        } else {
          Object.assign(output, { [key]: source[key] });
        }
      });
    }
    return output;
  }

  /**
   * Check if value is a plain object
   */
  static isObject(item) {
    return item && typeof item === 'object' && !Array.isArray(item);
  }

  /**
   * Save document type to appropriate model
   */
  static async saveDocumentType(docType, options) {
    const {
      sectionData,
      companyInfo,
      taxFilingId,
      fileInfo,
      extractedData,
      taxFiling
    } = options;

    try {
      // Determine which model to use based on document type
      const modelStrategy = this.getModelStrategy(docType);

      if (modelStrategy === 'income_statement') {
        return await this.saveToIncomeStatement(docType, {
          sectionData,
          companyInfo,
          taxFilingId,
          fileInfo,
          extractedData
        });
      } else if (modelStrategy === 'balance_sheet') {
        return await this.saveToBalanceSheet(docType, {
          sectionData,
          companyInfo,
          taxFilingId,
          fileInfo,
          extractedData
        });
      } else if (modelStrategy === 'manufacturing_account') {
        return await this.saveToManufacturingAccount(docType, {
          sectionData,
          companyInfo,
          taxFilingId,
          fileInfo,
          extractedData
        });
      } else if (modelStrategy === 'financial_statement') {
        return await this.saveToFinancialStatement(docType, {
          sectionData,
          companyInfo,
          taxFilingId,
          fileInfo,
          taxFiling
        });
      } else {
        // Save to DocumentExtraction for other document types
        return await this.saveToDocumentExtraction(docType, {
          sectionData,
          companyInfo,
          taxFilingId,
          fileInfo,
          extractedData
        });
      }
    } catch (error) {
      logger.error(`Error saving document type ${docType}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get model strategy for document type
   */
  static getModelStrategy(docType) {
    // Specific models for main financial document types
    const specificModelTypes = {
      'income_statement': 'income_statement',
      'balance_sheet': 'balance_sheet',
      'manufacturing_account': 'manufacturing_account'
    };

    if (specificModelTypes[docType]) {
      return specificModelTypes[docType];
    }

    // Other financial statements go to FinancialStatement model
    const financialStatementTypes = [
      'cash_flow',
      'equity_changes'
    ];

    if (financialStatementTypes.includes(docType)) {
      return 'financial_statement';
    }

    // All other types go to DocumentExtraction
    return 'document_extraction';
  }

  /**
   * Parse nested object structure to array of items
   * Converts { "Item Name": 1000, "Another Item": 2000 } to [{ description: "Item Name", amount: 1000, isReviewed: false }, ...]
   * 
   * NOTE: This is only used as a minimal fallback for backward compatibility when AI doesn't return structured JSON.
   * The AI prompt now handles all extraction and excludes totals, so this is just a basic safety net.
   */
  static parseItemsFromObject(obj, excludeKeys = ['Total', 'total', 'TOTAL']) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
    
    const items = [];
    for (const [key, value] of Object.entries(obj)) {
      // Skip totals and non-numeric values (minimal safety net)
      if (excludeKeys.some(exclude => key.includes(exclude))) continue;
      if (typeof value !== 'number') continue;
      
      items.push({
        description: key,
        amount: value,
        isReviewed: false
      });
    }
    return items;
  }

  /**
   * Extract revenue items from extraction data - simple fallback
   * 
   * NOTE: This is only used as a fallback when AI doesn't return structured JSON.
   * When AI returns structured JSON (sectionData.profitAndLoss.revenueItems), this is not called.
   * AI prompt now handles all extraction, so this is just a minimal safety net.
   */
  static extractRevenueItems(sectionData) {
    // Simple fallback: just extract numeric values from objects
    // AI should handle all the complex extraction, so this is minimal
    return this.parseItemsFromObject(sectionData, ['Total', 'total', 'TOTAL']);
  }

  /**
   * Extract cost of sales items from extraction data - simple fallback
   * 
   * NOTE: This is only used as a fallback when AI doesn't return structured JSON.
   * When AI returns structured JSON (sectionData.profitAndLoss.costOfSalesItems), this is not called.
   * AI prompt now handles all extraction, so this is just a minimal safety net.
   */
  static extractCostOfSalesItems(sectionData) {
    // Simple fallback: just extract numeric values from objects
    return this.parseItemsFromObject(sectionData, ['Total', 'total', 'TOTAL']);
  }

  /**
   * Extract other income items from extraction data - simple fallback
   * 
   * NOTE: This is only used as a fallback when AI doesn't return structured JSON.
   * When AI returns structured JSON (sectionData.profitAndLoss.otherIncomeItems), this is not called.
   * AI prompt now handles all extraction, so this is just a minimal safety net.
   */
  static extractOtherIncomeItems(sectionData) {
    // Simple fallback: just extract numeric values from objects
    return this.parseItemsFromObject(sectionData, ['Total', 'total', 'TOTAL']);
  }

  /**
   * Extract operating expense items from extraction data - simple fallback
   * 
   * NOTE: This is only used as a fallback when AI doesn't return structured JSON.
   * When AI returns structured JSON (sectionData.profitAndLoss.operatingExpenseItems), this is not called.
   * AI prompt now handles all extraction, so this is just a minimal safety net.
   */
  static extractOperatingExpenseItems(sectionData) {
    // Simple fallback: just extract numeric values from objects
    return this.parseItemsFromObject(sectionData, ['Total', 'total', 'TOTAL', 'NET PROFIT FOR THE YEAR']);
  }

  /**
   * Save to IncomeStatement model
   * Now uses structured JSON directly from AI (matching model schema)
   */
  static async saveToIncomeStatement(docType, options) {
    const {
      sectionData,
      companyInfo,
      taxFilingId,
      fileInfo,
      extractedData
    } = options;

    try {
      // AI now returns structured JSON matching the model schema
      // Check if sectionData already has the structured format
      let profitAndLossData = null;
      let companyInfoFromData = null;
      
      if (sectionData?.profitAndLoss) {
        // AI returned structured format directly
        profitAndLossData = sectionData.profitAndLoss;
        companyInfoFromData = sectionData.companyInformation || sectionData.companyInfo;
        
        // Log to verify items are present
        logger.debug('IncomeStatement: Found structured data', {
          hasRevenueItems: !!(profitAndLossData.revenueItems?.length),
          revenueItemsCount: profitAndLossData.revenueItems?.length || 0,
          hasCostOfSalesItems: !!(profitAndLossData.costOfSalesItems?.length),
          costOfSalesItemsCount: profitAndLossData.costOfSalesItems?.length || 0,
          hasOperatingExpenseItems: !!(profitAndLossData.operatingExpenseItems?.length),
          operatingExpenseItemsCount: profitAndLossData.operatingExpenseItems?.length || 0
        });
      } else {
        // Fallback: Use dynamic extraction for backward compatibility
        const revenueItems = this.extractRevenueItems(sectionData);
        const costOfSalesItems = this.extractCostOfSalesItems(sectionData);
        const otherIncomeItems = this.extractOtherIncomeItems(sectionData);
        const operatingExpenseItems = this.extractOperatingExpenseItems(sectionData);
        
        // Calculate totals from items (fallback - AI should provide totals directly)
        const revenue = revenueItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const costOfSales = costOfSalesItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const otherIncome = otherIncomeItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const operatingExpenses = operatingExpenseItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const grossProfit = revenue - costOfSales;
        const netProfit = grossProfit + otherIncome - operatingExpenses;
        
        profitAndLossData = {
          revenue,
          revenueItems,
          costOfSales,
          costOfSalesItems,
          grossProfit,
          otherIncome,
          otherIncomeItems,
          operatingExpenses,
          operatingExpenseItems,
          netProfit
        };
      }

      // Use company info from structured data or fallback to extracted companyInfo
      const finalCompanyInfo = companyInfoFromData || companyInfo;

      // Prepare income statement data
      const incomeStatementData = {
        taxFilingId,
        companyName: finalCompanyInfo?.name || finalCompanyInfo?.companyName || finalCompanyInfo?.NAME,
        taxFileNumber: finalCompanyInfo?.taxFileNumber || finalCompanyInfo?.['TAX FILE NO.'],
        basisPeriod: finalCompanyInfo?.basisPeriod || finalCompanyInfo?.['BASIS PERIOD'],
        yearOfAssessment: finalCompanyInfo?.yearOfAssessment || finalCompanyInfo?.['YEAR OF ASSESSMENT'],
        // Store complete raw extraction data for dynamic rendering
        rawData: sectionData || {},
        // Structured fields from AI (or fallback extraction)
        profitAndLoss: profitAndLossData,
        sourceFileName: fileInfo?.fileName,
        sourceFileType: fileInfo?.fileType,
        extractionMetadata: {
          extractedAt: new Date(),
          extractionJobId: extractedData?.extractionJobId,
          confidence: extractedData?.confidence
        },
        status: 'draft'
      };

      // Check if income statement already exists
      const existing = await IncomeStatement.findOne({
        taxFilingId,
        yearOfAssessment: incomeStatementData.yearOfAssessment
      }).sort({ createdAt: -1 });

      let incomeStatement;
      if (existing) {
        // Update existing - use set() for nested objects to ensure proper merging
        existing.set(incomeStatementData);
        existing.calculateTotals(); // Recalculate totals
        incomeStatement = await existing.save();
        
        // Log to verify items were saved
        logger.debug('IncomeStatement: After update', {
          id: incomeStatement._id,
          revenueItemsCount: incomeStatement.profitAndLoss?.revenueItems?.length || 0,
          costOfSalesItemsCount: incomeStatement.profitAndLoss?.costOfSalesItems?.length || 0,
          operatingExpenseItemsCount: incomeStatement.profitAndLoss?.operatingExpenseItems?.length || 0
        });
        logger.info(`Updated IncomeStatement ${incomeStatement._id} for tax filing ${taxFilingId}`);
      } else {
        // Create new
        incomeStatement = new IncomeStatement(incomeStatementData);
        incomeStatement.calculateTotals(); // Calculate totals before saving
        incomeStatement = await incomeStatement.save();
        
        // Log to verify items were saved
        logger.debug('IncomeStatement: After create', {
          id: incomeStatement._id,
          revenueItemsCount: incomeStatement.profitAndLoss?.revenueItems?.length || 0,
          costOfSalesItemsCount: incomeStatement.profitAndLoss?.costOfSalesItems?.length || 0,
          operatingExpenseItemsCount: incomeStatement.profitAndLoss?.operatingExpenseItems?.length || 0
        });
        logger.info(`Created IncomeStatement ${incomeStatement._id} for tax filing ${taxFilingId}`);
      }

      return {
        success: true,
        documentId: incomeStatement._id.toString(),
        model: 'IncomeStatement'
      };
    } catch (error) {
      logger.error(`Error saving to IncomeStatement for ${docType}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Extract balance sheet items from extraction data for model schema - simple fallback
   * 
   * NOTE: This is only used as a fallback when AI doesn't return structured JSON.
   * When AI returns structured JSON (sectionData.balanceSheet), this is not called.
   * AI prompt now handles all extraction with fixed field names, so this is just a minimal safety net.
   */
  static extractBalanceSheetItemsForModel() {
    // Minimal fallback: just return empty arrays - AI should handle everything
    // This is only for backward compatibility with old data formats
    return {
      fixedAssetItems: [],
      currentAssetItems: [],
      investmentItems: [],
      currentLiabilityItems: [],
      longTermLiabilityItems: [],
      shareCapital: 0,
      retainedEarnings: 0
    };
  }

  /**
   * Save to BalanceSheet model
   * Now uses structured JSON directly from AI (matching model schema)
   */
  static async saveToBalanceSheet(docType, options) {
    const {
      sectionData,
      companyInfo,
      taxFilingId,
      fileInfo,
      extractedData
    } = options;

    try {
      // AI now returns structured JSON matching the model schema
      // Check if sectionData already has the structured format
      let balanceSheetData = null;
      let companyInfoFromData = null;
      
      if (sectionData?.balanceSheet) {
        // AI returned structured format directly
        balanceSheetData = sectionData.balanceSheet;
        companyInfoFromData = sectionData.companyInformation || sectionData.companyInfo;
        
        // Log to verify items are present
        logger.debug('BalanceSheet: Found structured data', {
          hasFixedAssetItems: !!(balanceSheetData.fixedAssetItems?.length),
          fixedAssetItemsCount: balanceSheetData.fixedAssetItems?.length || 0,
          hasCurrentAssetItems: !!(balanceSheetData.currentAssetItems?.length),
          currentAssetItemsCount: balanceSheetData.currentAssetItems?.length || 0,
          hasCurrentLiabilityItems: !!(balanceSheetData.currentLiabilityItems?.length),
          currentLiabilityItemsCount: balanceSheetData.currentLiabilityItems?.length || 0,
          hasCapitalItems: !!(balanceSheetData.capitalItems?.length),
          capitalItemsCount: balanceSheetData.capitalItems?.length || 0
        });
      } else {
        // Fallback: Use dynamic extraction for backward compatibility
        const {
          fixedAssetItems,
          currentAssetItems,
          investmentItems,
          currentLiabilityItems,
          longTermLiabilityItems,
          shareCapital,
          retainedEarnings
        } = this.extractBalanceSheetItemsForModel(sectionData);
        
        // Calculate totals from items (fallback - AI should provide totals directly)
        const fixedAssets = fixedAssetItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const currentAssets = currentAssetItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const investment = investmentItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const currentLiabilities = currentLiabilityItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const longTermLiabilities = longTermLiabilityItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        
        balanceSheetData = {
          fixedAssets,
          fixedAssetItems,
          currentAssets,
          currentAssetItems,
          investment,
          investmentItems,
          currentLiabilities,
          currentLiabilityItems,
          longTermLiabilities,
          longTermLiabilityItems,
          shareCapital,
          retainedEarnings
        };
      }

      // Use company info from structured data or fallback to extracted companyInfo
      const finalCompanyInfo = companyInfoFromData || companyInfo;

      // Prepare balance sheet data
      const balanceSheetDoc = {
        taxFilingId,
        companyName: finalCompanyInfo?.name || finalCompanyInfo?.companyName || finalCompanyInfo?.NAME,
        taxFileNumber: finalCompanyInfo?.taxFileNumber || finalCompanyInfo?.['TAX FILE NO.'],
        basisPeriod: finalCompanyInfo?.basisPeriod || finalCompanyInfo?.['BASIS PERIOD'],
        yearOfAssessment: finalCompanyInfo?.yearOfAssessment || finalCompanyInfo?.['YEAR OF ASSESSMENT'],
        // Store complete raw extraction data for dynamic rendering
        rawData: sectionData || {},
        // Structured fields from AI (or fallback extraction)
        balanceSheet: balanceSheetData,
        sourceFileName: fileInfo?.fileName,
        sourceFileType: fileInfo?.fileType,
        extractionMetadata: {
          extractedAt: new Date(),
          extractionJobId: extractedData?.extractionJobId,
          confidence: extractedData?.confidence
        },
        status: 'draft'
      };

      // Check if balance sheet already exists
      const existing = await BalanceSheet.findOne({
        taxFilingId,
        yearOfAssessment: balanceSheetDoc.yearOfAssessment
      }).sort({ createdAt: -1 });

      let balanceSheet;
      if (existing) {
        // Update existing - use set() for nested objects to ensure proper merging
        existing.set(balanceSheetDoc);
        existing.calculateTotals(); // Recalculate totals
        balanceSheet = await existing.save();
        
        // Log to verify items were saved
        logger.debug('BalanceSheet: After update', {
          id: balanceSheet._id,
          fixedAssetItemsCount: balanceSheet.balanceSheet?.fixedAssetItems?.length || 0,
          currentAssetItemsCount: balanceSheet.balanceSheet?.currentAssetItems?.length || 0,
          currentLiabilityItemsCount: balanceSheet.balanceSheet?.currentLiabilityItems?.length || 0,
          capitalItemsCount: balanceSheet.balanceSheet?.capitalItems?.length || 0
        });
        logger.info(`Updated BalanceSheet ${balanceSheet._id} for tax filing ${taxFilingId}`);
      } else {
        // Create new
        balanceSheet = new BalanceSheet(balanceSheetDoc);
        balanceSheet.calculateTotals(); // Calculate totals before saving
        balanceSheet = await balanceSheet.save();
        
        // Log to verify items were saved
        logger.debug('BalanceSheet: After create', {
          id: balanceSheet._id,
          fixedAssetItemsCount: balanceSheet.balanceSheet?.fixedAssetItems?.length || 0,
          currentAssetItemsCount: balanceSheet.balanceSheet?.currentAssetItems?.length || 0,
          currentLiabilityItemsCount: balanceSheet.balanceSheet?.currentLiabilityItems?.length || 0,
          capitalItemsCount: balanceSheet.balanceSheet?.capitalItems?.length || 0
        });
        logger.info(`Created BalanceSheet ${balanceSheet._id} for tax filing ${taxFilingId}`);
      }

      return {
        success: true,
        documentId: balanceSheet._id.toString(),
        model: 'BalanceSheet'
      };
    } catch (error) {
      logger.error(`Error saving to BalanceSheet for ${docType}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Extract manufacturing account items from extraction data for model schema - simple fallback
   * 
   * NOTE: This is only used as a fallback when AI doesn't return structured JSON.
   * When AI returns structured JSON (sectionData.manufacturingAccount), this is not called.
   * AI prompt now handles all extraction, so this is just a minimal safety net.
   */
  static extractManufacturingAccountItemsForModel(sectionData) {
    // Simple fallback: just extract all numeric items and categorize minimally
    const allItems = this.parseItemsFromObject(sectionData, ['Total', 'total', 'TOTAL']);
    
    // Basic categorization (minimal - AI should handle this)
    const openingStockItems = [];
    const purchaseItems = [];
    const closingStockItems = [];
    const directLabourItems = [];
    const factoryOverheadItems = [];
    
    allItems.forEach(item => {
      const descLower = item.description.toLowerCase();
      if (descLower.includes('opening') && (descLower.includes('stock') || descLower.includes('wip'))) {
        openingStockItems.push({ ...item, amount: Math.abs(item.amount) });
      } else if (descLower.includes('purchase') || descLower.includes('cost of engineering')) {
        purchaseItems.push({ ...item, amount: Math.abs(item.amount) });
      } else if (descLower.includes('closing') && (descLower.includes('stock') || descLower.includes('wip'))) {
        closingStockItems.push({ ...item, amount: Math.abs(item.amount) });
      } else if (descLower.includes('direct labour') || descLower.includes('wages') || descLower.includes('salary') || descLower.includes('bonus') || descLower.includes('epf') || descLower.includes('eis') || descLower.includes('socso')) {
        directLabourItems.push({ ...item, amount: Math.abs(item.amount) });
      } else if (descLower.includes('factory') || descLower.includes('depreciation') || descLower.includes('overhead')) {
        factoryOverheadItems.push({ ...item, amount: Math.abs(item.amount) });
      }
    });
    
    // Calculate totals
    const openingStock = openingStockItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const purchases = purchaseItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const closingStock = closingStockItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const directLabourTotal = directLabourItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const factoryOverheadsTotal = factoryOverheadItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalManufacturingCost = openingStock + purchases - closingStock + directLabourTotal + factoryOverheadsTotal;
    
    return {
      openingStockItems,
      purchaseItems,
      closingStockItems,
      openingStock,
      purchases,
      closingStock,
      directLabourItems,
      directLabour: directLabourTotal,
      factoryOverheadItems,
      factoryOverheads: factoryOverheadsTotal,
      totalManufacturingCost
    };
  }

  /**
   * Save to ManufacturingAccount model
   * Now uses structured JSON directly from AI (matching model schema)
   */
  static async saveToManufacturingAccount(docType, options) {
    const {
      sectionData,
      companyInfo,
      taxFilingId,
      fileInfo,
      extractedData
    } = options;

    try {
      // AI now returns structured JSON matching the model schema
      // Check if sectionData already has the structured format
      let manufacturingAccountData = null;
      let companyInfoFromData = null;
      
      if (sectionData?.manufacturingAccount) {
        // AI returned structured format directly
        manufacturingAccountData = sectionData.manufacturingAccount;
        companyInfoFromData = sectionData.companyInformation || sectionData.companyInfo;
        
        // Log to verify items are present
        logger.debug('ManufacturingAccount: Found structured data', {
          hasRawMaterials: !!manufacturingAccountData.rawMaterials,
          hasOpeningStockItems: !!(manufacturingAccountData.rawMaterials?.openingStockItems?.length),
          openingStockItemsCount: manufacturingAccountData.rawMaterials?.openingStockItems?.length || 0,
          hasDirectLabourItems: !!(manufacturingAccountData.directLabourItems?.length),
          directLabourItemsCount: manufacturingAccountData.directLabourItems?.length || 0,
          hasFactoryOverheadItems: !!(manufacturingAccountData.factoryOverheadItems?.length),
          factoryOverheadItemsCount: manufacturingAccountData.factoryOverheadItems?.length || 0
        });
      } else {
        // Fallback: Use dynamic extraction for backward compatibility
        const {
          openingStockItems,
          purchaseItems,
          closingStockItems,
          directLabourItems,
          factoryOverheadItems
        } = this.extractManufacturingAccountItemsForModel(sectionData);
        
        // Calculate totals from items (fallback - AI should provide totals directly)
        const openingStock = openingStockItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const purchases = purchaseItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const closingStock = closingStockItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const directLabour = directLabourItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const factoryOverheads = factoryOverheadItems.reduce((sum, item) => sum + (item.amount || 0), 0);
        const finalTotalManufacturingCost = openingStock + purchases - closingStock + directLabour + factoryOverheads;
        
        manufacturingAccountData = {
          rawMaterials: {
            openingStock,
            openingStockItems,
            purchases,
            purchaseItems,
            closingStock,
            closingStockItems
          },
          directLabour,
          directLabourItems,
          factoryOverheads,
          factoryOverheadItems,
          totalManufacturingCost: finalTotalManufacturingCost
        };
      }

      // Use company info from structured data or fallback to extracted companyInfo
      const finalCompanyInfo = companyInfoFromData || companyInfo;

      // Prepare manufacturing account data
      const manufacturingAccountDoc = {
        taxFilingId,
        companyName: finalCompanyInfo?.name || finalCompanyInfo?.companyName || finalCompanyInfo?.NAME,
        taxFileNumber: finalCompanyInfo?.taxFileNumber || finalCompanyInfo?.['TAX FILE NO.'],
        basisPeriod: finalCompanyInfo?.basisPeriod || finalCompanyInfo?.['BASIS PERIOD'],
        yearOfAssessment: finalCompanyInfo?.yearOfAssessment || finalCompanyInfo?.['YEAR OF ASSESSMENT'],
        // Store complete raw extraction data for dynamic rendering
        rawData: sectionData || {},
        // Structured fields from AI (or fallback extraction)
        manufacturingAccount: manufacturingAccountData,
        sourceFileName: fileInfo?.fileName,
        sourceFileType: fileInfo?.fileType,
        extractionMetadata: {
          extractedAt: new Date(),
          extractionJobId: extractedData?.extractionJobId,
          confidence: extractedData?.confidence
        },
        status: 'draft'
      };

      // Check if manufacturing account already exists
      const existing = await ManufacturingAccount.findOne({
        taxFilingId,
        yearOfAssessment: manufacturingAccountDoc.yearOfAssessment
      }).sort({ createdAt: -1 });

      let manufacturingAccount;
      if (existing) {
        // Update existing - use set() for nested objects to ensure proper merging
        existing.set(manufacturingAccountDoc);
        existing.calculateTotals(); // Recalculate totals
        manufacturingAccount = await existing.save();
        
        // Log to verify items were saved
        logger.debug('ManufacturingAccount: After update', {
          id: manufacturingAccount._id,
          hasRawMaterials: !!manufacturingAccount.manufacturingAccount?.rawMaterials,
          openingStockItemsCount: manufacturingAccount.manufacturingAccount?.rawMaterials?.openingStockItems?.length || 0,
          directLabourItemsCount: manufacturingAccount.manufacturingAccount?.directLabourItems?.length || 0,
          factoryOverheadItemsCount: manufacturingAccount.manufacturingAccount?.factoryOverheadItems?.length || 0
        });
        logger.info(`Updated ManufacturingAccount ${manufacturingAccount._id} for tax filing ${taxFilingId}`);
      } else {
        // Create new
        manufacturingAccount = new ManufacturingAccount(manufacturingAccountDoc);
        manufacturingAccount.calculateTotals(); // Calculate totals before saving
        manufacturingAccount = await manufacturingAccount.save();
        
        // Log to verify items were saved
        logger.debug('ManufacturingAccount: After create', {
          id: manufacturingAccount._id,
          hasRawMaterials: !!manufacturingAccount.manufacturingAccount?.rawMaterials,
          openingStockItemsCount: manufacturingAccount.manufacturingAccount?.rawMaterials?.openingStockItems?.length || 0,
          directLabourItemsCount: manufacturingAccount.manufacturingAccount?.directLabourItems?.length || 0,
          factoryOverheadItemsCount: manufacturingAccount.manufacturingAccount?.factoryOverheadItems?.length || 0
        });
        logger.info(`Created ManufacturingAccount ${manufacturingAccount._id} for tax filing ${taxFilingId}`);
      }

      return {
        success: true,
        documentId: manufacturingAccount._id.toString(),
        model: 'ManufacturingAccount'
      };
    } catch (error) {
      logger.error(`Error saving to ManufacturingAccount for ${docType}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Save to FinancialStatement model
   */
  static async saveToFinancialStatement(docType, options) {
    const {
      sectionData,
      companyInfo,
      taxFilingId,
      taxFiling
    } = options;
    
    // Get clientId from taxFiling
    if (!taxFiling || !taxFiling.clientId) {
      throw new Error(`Tax filing ${taxFilingId} not found or missing clientId`);
    }
    const clientId = taxFiling.clientId.toString();
    
    // Note: Financial items are now saved separately via extractFinancialItemsFromSection
    // This method still saves the structured FinancialStatement for reference

    try {
      // Determine statement type
      const statementTypeMap = {
        'income_statement': 'profit_loss',
        'balance_sheet': 'balance_sheet',
        'manufacturing_account': 'profit_loss' // Manufacturing account is part of P&L
      };
      const statementType = statementTypeMap[docType] || 'profit_loss';

      // Extract financial year from basis period
      const financialYear = this.extractFinancialYear(companyInfo.basisPeriod || companyInfo.yearOfAssessment);

      // Get entity ID from tax filing
      let entityId = null;
      let entityType = null;
      if (taxFiling?.entityId && taxFiling?.entityType) {
        entityId = taxFiling.entityId;
        entityType = taxFiling.entityType;
      }

      if (!entityId) {
        // If no entity found, we'll skip FinancialStatement and use DocumentExtraction instead
        logger.warn(`No entity found for tax filing ${taxFilingId}, saving to DocumentExtraction instead`);
        return await this.saveToDocumentExtraction(docType, {
          ...options,
          extractedData: {}
        });
      }

      // Prepare financial statement data
      const statementData = {
        clientId,
        entityId,
        entityType,
        statementType,
        financialYear: {
          startDate: financialYear.startDate,
          endDate: financialYear.endDate
        },
        status: 'draft',
        currency: 'MYR',
        metadata: {
          preparedBy: {
            name: 'AI Extraction System'
          },
          preparationMethod: 'fully_automated',
          dataSource: 'imported'
        }
      };

      // Map section data to FinancialStatement schema based on document type
      if (docType === 'balance_sheet') {
        statementData.balanceSheet = this.mapBalanceSheetData(sectionData);
      } else if (docType === 'income_statement') {
        statementData.profitLoss = this.mapIncomeStatementData(sectionData);
      } else if (docType === 'manufacturing_account') {
        // Manufacturing account data can be stored in profitLoss costOfSales
        statementData.profitLoss = this.mapManufacturingAccountData(sectionData);
      }

      // Check if statement already exists
      const existing = await FinancialStatement.findOne({
        clientId,
        entityId,
        entityType,
        statementType,
        'financialYear.endDate': financialYear.endDate,
        isActive: true
      }).sort({ version: -1 });

      let statement;
      if (existing) {
        // Update existing statement
        Object.assign(existing, statementData);
        statement = await existing.save();
        logger.info(`Updated FinancialStatement ${statement._id} for ${docType}`);
      } else {
        // Create new statement
        statement = await FinancialStatement.create(statementData);
        logger.info(`Created FinancialStatement ${statement._id} for ${docType}`);
      }

      return {
        success: true,
        documentId: statement._id.toString(),
        model: 'FinancialStatement'
      };
    } catch (error) {
      logger.error(`Error saving to FinancialStatement for ${docType}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Save to DocumentExtraction model
   */
  static async saveToDocumentExtraction(docType, options) {
    const {
      sectionData,
      companyInfo,
      taxFilingId,
      fileInfo
    } = options;

    try {
      // Prepare document extraction data
      const extractionData = {
        taxFilingId,
        fileName: fileInfo.fileName || 'document',
        fileType: fileInfo.fileType || 'unknown',
        fileFormat: fileInfo.fileFormat || 'unknown',
        fileSize: fileInfo.fileSize,
        mimeType: fileInfo.mimeType,
        documentType: docType,
        companyInformation: companyInfo,
        extractedData: {
          [docType]: sectionData
        },
        status: 'completed',
        completedAt: new Date()
      };

      // Check if extraction already exists
      const existing = await DocumentExtraction.findOne({
        taxFilingId,
        documentType: docType,
        fileName: fileInfo.fileName || 'document'
      });

      let documentExtraction;
      if (existing) {
        // Update existing extraction
        Object.assign(existing, extractionData);
        documentExtraction = await existing.save();
        logger.info(`Updated DocumentExtraction ${documentExtraction._id} for ${docType}`);
      } else {
        // Create new extraction
        documentExtraction = await DocumentExtraction.create(extractionData);
        
        // Update tax filing with extraction ID
        await TaxFiling.findByIdAndUpdate(taxFilingId, {
          $addToSet: { documentExtractionIds: documentExtraction._id }
        });
        
        logger.info(`Created DocumentExtraction ${documentExtraction._id} for ${docType}`);
      }

      return {
        success: true,
        documentId: documentExtraction._id.toString(),
        model: 'DocumentExtraction'
      };
    } catch (error) {
      logger.error(`Error saving to DocumentExtraction for ${docType}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Extract financial year from basis period string
   */
  static extractFinancialYear(basisPeriod) {
    const currentYear = new Date().getFullYear();
    let startDate = new Date(currentYear, 0, 1);
    let endDate = new Date(currentYear, 11, 31);

    if (basisPeriod) {
      // Try to parse "01-01-2024 - 31-12-2024" format
      const dateRangeMatch = basisPeriod.match(/(\d{2}-\d{2}-\d{4})\s*-\s*(\d{2}-\d{2}-\d{4})/);
      if (dateRangeMatch) {
        const [, startStr, endStr] = dateRangeMatch;
        startDate = new Date(startStr.split('-').reverse().join('-'));
        endDate = new Date(endStr.split('-').reverse().join('-'));
      } else {
        // Try to extract year
        const yearMatch = basisPeriod.match(/\d{4}/);
        if (yearMatch) {
          const year = parseInt(yearMatch[0]);
          startDate = new Date(year, 0, 1);
          endDate = new Date(year, 11, 31);
        }
      }
    }

    return { startDate, endDate };
  }

  /**
   * Map balance sheet data to FinancialStatement schema
   */
  static mapBalanceSheetData(sectionData) {
    const balanceSheet = {
      assets: {
        currentAssets: {},
        nonCurrentAssets: {}
      },
      liabilities: {
        currentLiabilities: {},
        nonCurrentLiabilities: {}
      },
      equity: {}
    };

    // Map from extracted data structure
    const bsData = sectionData.BALANCE_SHEET || sectionData.balanceSheet || {};

    // Map current assets
    if (bsData.CURRENT_ASSETS || bsData.currentAssets) {
      const ca = bsData.CURRENT_ASSETS || bsData.currentAssets;
      balanceSheet.assets.currentAssets = {
        cash: ca['Cash and Bank Balance'] || ca.cash || 0,
        bankBalances: ca['Cash and Bank Balance'] || ca.bankBalances || 0,
        accountsReceivable: (ca['Trade Debtors'] || 0) + (ca['Other Debtors'] || 0) + (ca['Sundry Debtors'] || 0) || ca.accountsReceivable || 0,
        inventory: (ca.Inventories || 0) + (ca['Inventories - Engineering'] || 0) || ca.inventory || 0,
        prepaidExpenses: ca['Deposit&Prepayment&Prepaid Insurance Prepaid Levy'] || ca.prepaidExpenses || 0,
        otherCurrentAssets: ca['Amount owing by Subsidiary Company'] || ca.otherCurrentAssets || 0,
        total: ca['Total CURRENT ASSETS'] || ca.total || 0
      };
    }

    // Map fixed assets (non-current)
    if (bsData.FIXED_ASSETS || bsData.fixedAssets) {
      balanceSheet.assets.nonCurrentAssets = {
        propertyPlantEquipment: bsData.FIXED_ASSETS || bsData.fixedAssets || 0,
        total: bsData.FIXED_ASSETS || bsData.fixedAssets || 0
      };
    }

    // Map investments
    if (bsData.INVESTMENT || bsData.investment) {
      balanceSheet.assets.nonCurrentAssets.longTermInvestments = bsData.INVESTMENT || bsData.investment || 0;
    }

    // Map current liabilities
    if (bsData.CURRENT_LIABILITIES || bsData.currentLiabilities) {
      const cl = bsData.CURRENT_LIABILITIES || bsData.currentLiabilities;
      
      // Calculate short-term debt from bank overdrafts and term loans in current liabilities
      let shortTermDebt = 0;
      Object.keys(cl).forEach(key => {
        if (key.toLowerCase().includes('bank overdraft') || 
            key.toLowerCase().includes('term loan') ||
            key.toLowerCase().includes('bill payable') ||
            key.toLowerCase().includes('hire purchase')) {
          const value = cl[key];
          if (typeof value === 'number') {
            shortTermDebt += Math.abs(value);
          }
        }
      });
      
      balanceSheet.liabilities.currentLiabilities = {
        accountsPayable: (cl['Trade Creditors'] || 0) + (cl['Sundry Payables'] || 0) || cl.accountsPayable || 0,
        shortTermDebt: shortTermDebt || 0,
        accruedExpenses: cl.Accruals || cl.accruedExpenses || 0,
        taxPayable: cl['Provision for Taxation'] || cl.taxPayable || 0,
        otherCurrentLiabilities: (cl['Amount Owing to Directors - Chan'] || 0) + 
                                (cl['Amount Owing to Directors - Lim'] || 0) + 
                                (cl['Amount Owing to Directors - Sim'] || 0) || cl.otherCurrentLiabilities || 0,
        total: cl['Total CURRENT LIABILITIES'] || cl.total || 0
      };
    }

    // Map long-term liabilities
    if (bsData.LONG_TERM_LIABILITIES || bsData.longTermLiabilities) {
      const ltl = bsData.LONG_TERM_LIABILITIES || bsData.longTermLiabilities;
      balanceSheet.liabilities.nonCurrentLiabilities = {
        deferredTaxLiabilities: ltl['Deferred Taxation'] || ltl.deferredTaxLiabilities || 0,
        total: ltl['Total'] || ltl.total || 0
      };
    }

    // Map equity
    if (bsData.CAPITAL || bsData.equity || bsData.capital) {
      const eq = bsData.CAPITAL || bsData.equity || bsData.capital;
      balanceSheet.equity = {
        shareCapital: eq['Share Capital'] || eq.shareCapital || 0,
        retainedEarnings: eq['Retained Earning'] || eq.retainedEarnings || 0,
        reserves: eq['Revaluation Capital Reserve'] || eq.reserves || 0,
        totalEquity: eq['Total CAPITAL'] || eq.total || 0
      };
    }

    return balanceSheet;
  }

  /**
   * Map income statement data to FinancialStatement schema
   */
  static mapIncomeStatementData(sectionData) {
    const profitLoss = {
      revenue: {},
      costOfSales: {},
      operatingExpenses: {},
      nonOperatingIncome: {},
      nonOperatingExpenses: {}
    };

    const plData = sectionData['PROFIT AND LOSS ACCOUNT'] || sectionData.profitAndLoss || {};

    // Map revenue
    if (plData.REVENUE || plData.revenue) {
      const rev = plData.REVENUE || plData.revenue;
      profitLoss.revenue = {
        salesRevenue: rev.Sales || rev.sales || 0,
        totalRevenue: rev.Sales || rev.sales || 0
      };
    }

    // Map cost of sales
    if (plData['COST OF SALES'] || plData.costOfSales) {
      const cos = plData['COST OF SALES'] || plData.costOfSales;
      profitLoss.costOfSales = {
        totalCostOfSales: cos['Total Cost of Sales After Closing Stock'] || cos.totalCostOfSales || 0
      };
    }

    // Map gross profit
    if (plData.GROSS_PROFIT || plData.grossProfit) {
      profitLoss.grossProfit = plData.GROSS_PROFIT || plData.grossProfit || 0;
    }

    // Map operating expenses (from 2024 object if exists)
    if (plData['2024'] || plData.operatingExpenses) {
      const oe = plData['2024'] || plData.operatingExpenses;
      profitLoss.operatingExpenses = {
        salariesWages: (oe['Salary & Wages - Admin'] || 0) + (oe['Director\'s Remuneration - Chan'] || 0) + 
                       (oe['Director\'s Remuneration - Lim'] || 0) + (oe['Director\'s Remuneration - Sim'] || 0) || 0,
        totalOperatingExpenses: oe['Total Expenses'] || oe.totalOperatingExpenses || 0
      };
    }

    // Map other income
    if (plData['OTHER INCOME'] || plData.otherIncome) {
      const oi = plData['OTHER INCOME'] || plData.otherIncome;
      profitLoss.nonOperatingIncome = {
        interestIncome: (oi['Interest Received'] || 0) + (oi['Fixed Deposit Interest Income'] || 0) || 0,
        dividendIncome: 0,
        otherIncome: oi['Total Other Income'] || oi.totalOtherIncome || 0,
        totalNonOperatingIncome: oi['Total Other Income'] || oi.totalOtherIncome || 0
      };
    }

    // Map net profit
    if (plData['NET PROFIT FOR THE YEAR'] || plData.netProfit) {
      profitLoss.netProfit = plData['NET PROFIT FOR THE YEAR'] || plData.netProfit || 0;
    }

    return profitLoss;
  }

  /**
   * Map manufacturing account data to FinancialStatement schema
   */
  static mapManufacturingAccountData(sectionData) {
    const profitLoss = {
      costOfSales: {}
    };

    const maData = sectionData.manufacturingAccount || sectionData.manufacturing_account || {};

    // Manufacturing account represents cost of goods manufactured
    if (maData.totalManufacturingCost) {
      profitLoss.costOfSales = {
        directMaterials: maData.rawMaterials?.FinalRawMaterials || maData.rawMaterials?.finalRawMaterials || 0,
        directLabor: maData.directLabour?.TotalDirectLabour || maData.directLabour?.totalDirectLabour || 0,
        manufacturingOverhead: maData.factoryOverheads?.TotalFactoryOverheads || maData.factoryOverheads?.totalFactoryOverheads || 0,
        totalCostOfSales: maData.totalManufacturingCost
      };
    }

    return profitLoss;
  }

  /**
   * Create notification for document save
   */
  static async createSaveNotification(options) {
    const {
      taxFilingId,
      userId: passedUserId,
      documentType,
      fileName,
      documentId,
      success
    } = options;
    
    // Use passed userId if available, otherwise get from taxFiling
    let userId = passedUserId;
    
    if (!userId && taxFilingId) {
      // Fallback: Get userId from taxFiling if not passed
      const TaxFiling = require('../models/TaxFiling');
      const taxFiling = await TaxFiling.findById(taxFilingId).select('userId').lean();
      if (taxFiling && taxFiling.userId) {
        // Ensure userId is a string - handle both ObjectId and object cases
        if (typeof taxFiling.userId === 'string') {
          userId = taxFiling.userId;
        } else if (taxFiling.userId && typeof taxFiling.userId === 'object') {
          // If it's an ObjectId, use toString(); if it's a populated object, use _id or id
          userId = taxFiling.userId.toString ? taxFiling.userId.toString() : 
                   (taxFiling.userId._id ? String(taxFiling.userId._id) : 
                    (taxFiling.userId.id ? String(taxFiling.userId.id) : String(taxFiling.userId)));
        } else {
          userId = String(taxFiling.userId);
        }
      }
    }
    
    if (!userId) {
      logger.warn(`Cannot create notification: userId is required (taxFilingId: ${taxFilingId})`);
      return;
    }
    
    // Ensure userId is a string (in case it was passed as object)
    if (typeof userId !== 'string') {
      userId = String(userId);
    }

    try {
      const docTypeName = this.getDocumentTypeName(documentType);
      const title = success 
        ? `${docTypeName} Saved Successfully`
        : `Failed to Save ${docTypeName}`;
      
      const message = success
        ? `Your ${docTypeName} has been successfully extracted and saved from "${fileName}".`
        : `Failed to save ${docTypeName} from "${fileName}". Please try again.`;

      await NotificationService.createBackgroundTaskNotification({
        userId,
        notificationType: 'document',
        category: success ? 'success' : 'error',
        priority: success ? 'medium' : 'high',
        title,
        message,
        shortMessage: success 
          ? `${docTypeName} saved: ${fileName}`
          : `${docTypeName} save failed: ${fileName}`,
        relatedEntity: taxFilingId ? {
          entityType: 'TaxFiling',
          entityId: taxFilingId
        } : undefined,
        content: success ? {
          buttons: [{
            text: 'View Document',
            action: 'view',
            url: `/documents/${documentId}`,
            style: 'primary'
          }]
        } : undefined,
        sourceId: `document-save-${documentId}`,
        customData: {
          documentType,
          documentId,
          fileName
        }
      });
    } catch (error) {
      logger.error('Error creating save notification:', error);
    }
  }

  /**
   * Create summary notification for multiple documents
   */
  static async createSummaryNotification(options) {
    const {
      taxFilingId,
      userId: passedUserId,
      savedCount,
      fileName,
      documentTypes
    } = options;
    
    // Use passed userId if available, otherwise get from taxFiling
    let userId = passedUserId;
    
    if (!userId && taxFilingId) {
      // Fallback: Get userId from taxFiling if not passed
      const TaxFiling = require('../models/TaxFiling');
      const taxFiling = await TaxFiling.findById(taxFilingId).select('userId').lean();
      if (taxFiling && taxFiling.userId) {
        // Ensure userId is a string - handle both ObjectId and object cases
        if (typeof taxFiling.userId === 'string') {
          userId = taxFiling.userId;
        } else if (taxFiling.userId && typeof taxFiling.userId === 'object') {
          // If it's an ObjectId, use toString(); if it's a populated object, use _id or id
          userId = taxFiling.userId.toString ? taxFiling.userId.toString() : 
                   (taxFiling.userId._id ? String(taxFiling.userId._id) : 
                    (taxFiling.userId.id ? String(taxFiling.userId.id) : String(taxFiling.userId)));
        } else {
          userId = String(taxFiling.userId);
        }
      }
    }
    
    if (!userId) {
      logger.warn(`Cannot create summary notification: userId is required (taxFilingId: ${taxFilingId})`);
      return;
    }
    
    // Ensure userId is a string (in case it was passed as object)
    if (typeof userId !== 'string') {
      userId = String(userId);
    }

    try {
      const docTypeNames = documentTypes.map(type => this.getDocumentTypeName(type)).join(', ');
      
      await NotificationService.createBackgroundTaskNotification({
        userId,
        notificationType: 'document',
        category: 'success',
        priority: 'medium',
        title: 'Multiple Documents Saved Successfully',
        message: `${savedCount} document type(s) have been successfully extracted and saved from "${fileName}": ${docTypeNames}`,
        shortMessage: `${savedCount} document(s) saved: ${fileName}`,
        relatedEntity: taxFilingId ? {
          entityType: 'TaxFiling',
          entityId: taxFilingId
        } : undefined,
        content: {
          buttons: [{
            text: 'View Tax Filing',
            action: 'view',
            url: `/tax-filings/${taxFilingId}`,
            style: 'primary'
          }]
        },
        sourceId: `document-save-summary-${taxFilingId}`,
        customData: {
          savedCount,
          documentTypes,
          fileName
        }
      });
    } catch (error) {
      logger.error('Error creating summary notification:', error);
    }
  }

  /**
   * Extract financial items from section data
   * Converts extracted data to FinancialItem format for tax filing
   */
  static extractFinancialItemsFromSection(docType, sectionData, options = {}) {
    const { fileName = 'document' } = options;
    const plItems = [];
    const bsItems = [];

    try {
      if (docType === 'balance_sheet') {
        const items = this.extractBalanceSheetItems(sectionData, fileName);
        bsItems.push(...items);
      } else if (docType === 'income_statement') {
        const items = this.extractIncomeStatementItems(sectionData, fileName);
        plItems.push(...items);
      } else if (docType === 'manufacturing_account') {
        const items = this.extractManufacturingAccountItems(sectionData, fileName);
        plItems.push(...items);
      }
    } catch (error) {
      logger.error(`Error extracting financial items from ${docType}:`, error);
    }

    return { plItems, bsItems };
  }

  /**
   * Extract balance sheet items from section data
   * Maps all individual line items to FinancialItem format
   */
  static extractBalanceSheetItems(sectionData, fileName) {
    const items = [];
    const bsData = sectionData.BALANCE_SHEET || sectionData.balanceSheet || {};

    // Extract FIXED ASSETS items
    if (bsData.FIXED_ASSETS || bsData.fixedAssets) {
      const fixedAssets = typeof bsData.FIXED_ASSETS === 'number' ? bsData.FIXED_ASSETS : 
                         typeof bsData.fixedAssets === 'number' ? bsData.fixedAssets : 0;
      if (fixedAssets !== 0) {
        items.push(this.createFinancialItem({
          description: 'Fixed Assets',
          amount: fixedAssets,
          type: 'non-current-asset',
          statementType: 'balance-sheet',
          sheetSource: `Extracted from ${fileName} - Balance Sheet`
        }));
      }
    }

    // Extract INVESTMENT items
    if (bsData.INVESTMENT || bsData.investment) {
      const investment = typeof bsData.INVESTMENT === 'number' ? bsData.INVESTMENT : 
                        typeof bsData.investment === 'number' ? bsData.investment : 0;
      if (investment !== 0) {
        items.push(this.createFinancialItem({
          description: 'Investment',
          amount: investment,
          type: 'non-current-asset',
          statementType: 'balance-sheet',
          sheetSource: `Extracted from ${fileName} - Balance Sheet`
        }));
      }
    }

    // Extract CURRENT ASSETS items (individual line items)
    if (bsData.CURRENT_ASSETS || bsData.currentAssets) {
      const ca = bsData.CURRENT_ASSETS || bsData.currentAssets;
      if (typeof ca === 'object' && !Array.isArray(ca)) {
        Object.keys(ca).forEach(key => {
          // Skip totals and special fields
          if (key === 'Total CURRENT ASSETS' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = ca[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: value,
              type: 'current-asset',
              statementType: 'balance-sheet',
              sheetSource: `Extracted from ${fileName} - Balance Sheet`
            }));
          }
        });
      }
    }

    // Extract CURRENT LIABILITIES items (individual line items)
    if (bsData.CURRENT_LIABILITIES || bsData.currentLiabilities) {
      const cl = bsData.CURRENT_LIABILITIES || bsData.currentLiabilities;
      if (typeof cl === 'object' && !Array.isArray(cl)) {
        Object.keys(cl).forEach(key => {
          // Skip totals
          if (key === 'Total CURRENT LIABILITIES' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = cl[key];
          if (typeof value === 'number' && value !== 0) {
            // Determine type - some liabilities might be long-term but listed in current
            let itemType = 'current-liability';
            if (key.toLowerCase().includes('term loan') && !key.toLowerCase().includes('short')) {
              itemType = 'long-term-liability';
            }
            
            items.push(this.createFinancialItem({
              description: key,
              amount: Math.abs(value), // Liabilities are typically positive
              type: itemType,
              statementType: 'balance-sheet',
              sheetSource: `Extracted from ${fileName} - Balance Sheet`
            }));
          }
        });
      }
    }

    // Extract LONG TERM LIABILITIES items
    if (bsData.LONG_TERM_LIABILITIES || bsData.longTermLiabilities) {
      const ltl = bsData.LONG_TERM_LIABILITIES || bsData.longTermLiabilities;
      if (typeof ltl === 'object' && !Array.isArray(ltl)) {
        Object.keys(ltl).forEach(key => {
          if (key === 'Total' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = ltl[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: Math.abs(value),
              type: 'long-term-liability',
              statementType: 'balance-sheet',
              sheetSource: `Extracted from ${fileName} - Balance Sheet`
            }));
          }
        });
      }
    }

    // Extract CAPITAL/EQUITY items
    if (bsData.CAPITAL || bsData.equity || bsData.capital) {
      const eq = bsData.CAPITAL || bsData.equity || bsData.capital;
      if (typeof eq === 'object' && !Array.isArray(eq)) {
        Object.keys(eq).forEach(key => {
          if (key === 'Total CAPITAL' || key === 'Total' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = eq[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: Math.abs(value),
              type: 'capital',
              statementType: 'balance-sheet',
              sheetSource: `Extracted from ${fileName} - Balance Sheet`
            }));
          }
        });
      }
    }

    return items;
  }

  /**
   * Extract income statement items from section data
   * Maps all individual line items to FinancialItem format
   */
  static extractIncomeStatementItems(sectionData, fileName) {
    const items = [];
    const plData = sectionData['PROFIT AND LOSS ACCOUNT'] || sectionData.profitAndLoss || {};

    // Extract REVENUE items
    if (plData.REVENUE || plData.revenue) {
      const rev = plData.REVENUE || plData.revenue;
      if (typeof rev === 'object' && !Array.isArray(rev)) {
        Object.keys(rev).forEach(key => {
          const value = rev[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: value,
              type: 'sales',
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Income Statement`
            }));
          }
        });
      }
    }

    // Extract COST OF SALES items
    if (plData['COST OF SALES'] || plData.costOfSales) {
      const cos = plData['COST OF SALES'] || plData.costOfSales;
      if (typeof cos === 'object' && !Array.isArray(cos)) {
        Object.keys(cos).forEach(key => {
          if (key === 'Total Cost of Sales After Closing Stock' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = cos[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: Math.abs(value),
              type: 'direct-cost',
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Income Statement`
            }));
          }
        });
      }
    }

    // Extract OPERATING EXPENSES items (from 2024 object or operatingExpenses)
    const operatingExpenses = plData['2024'] || plData.operatingExpenses || plData['OPERATING EXPENSES'] || {};
    if (typeof operatingExpenses === 'object' && !Array.isArray(operatingExpenses)) {
      Object.keys(operatingExpenses).forEach(key => {
        if (key === 'Total Expenses' || key === 'total' || key.toLowerCase().includes('total') || 
            key === 'Balance b/d' || key === 'Balance c/d') {
          return;
        }
        const value = operatingExpenses[key];
        if (typeof value === 'number' && value !== 0) {
          items.push(this.createFinancialItem({
            description: key,
            amount: Math.abs(value),
            type: 'operating-expense',
            statementType: 'profit-loss',
            sheetSource: `Extracted from ${fileName} - Income Statement`
          }));
        }
      });
    }

    // Extract FINANCE COSTS if present as separate section
    if (plData['FINANCE COSTS'] || plData.financeCosts || plData['Finance Costs']) {
      const fc = plData['FINANCE COSTS'] || plData.financeCosts || plData['Finance Costs'];
      if (typeof fc === 'object' && !Array.isArray(fc)) {
        Object.keys(fc).forEach(key => {
          if (key === 'Total' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = fc[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: Math.abs(value),
              type: 'operating-expense', // Finance costs map to operating-expense per frontend
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Income Statement`
            }));
          }
        });
      }
    }

    // Extract TAX EXPENSES if present as separate section
    if (plData['TAX EXPENSES'] || plData.taxExpenses || plData['Tax Expenses'] || plData['INCOME TAX']) {
      const te = plData['TAX EXPENSES'] || plData.taxExpenses || plData['Tax Expenses'] || plData['INCOME TAX'];
      if (typeof te === 'object' && !Array.isArray(te)) {
        Object.keys(te).forEach(key => {
          if (key === 'Total' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = te[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: Math.abs(value),
              type: 'operating-expense', // Tax expenses map to operating-expense per frontend
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Income Statement`
            }));
          }
        });
      }
    }

    // Extract OTHER INCOME items
    if (plData['OTHER INCOME'] || plData.otherIncome) {
      const oi = plData['OTHER INCOME'] || plData.otherIncome;
      if (typeof oi === 'object' && !Array.isArray(oi)) {
        Object.keys(oi).forEach(key => {
          if (key === 'Total Other Income' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = oi[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key,
              amount: value,
              type: 'other-income',
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Income Statement`
            }));
          }
        });
      }
    }

    return items;
  }

  /**
   * Extract manufacturing account items from section data
   * Maps all individual line items to FinancialItem format (as cost of sales)
   */
  static extractManufacturingAccountItems(sectionData, fileName) {
    const items = [];
    const maData = sectionData.manufacturingAccount || sectionData.manufacturing_account || {};

    // Extract raw materials items
    if (maData.rawMaterials) {
      const rm = maData.rawMaterials;
      if (typeof rm === 'object' && !Array.isArray(rm)) {
        Object.keys(rm).forEach(key => {
          if (key === 'Final Raw Materials' || key === 'Total Raw Materials' || 
              key === 'Adjusted Raw Materials' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = rm[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: `Raw Materials - ${key}`,
              amount: Math.abs(value),
              type: 'direct-cost',
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Manufacturing Account`
            }));
          }
        });
      }
    }

    // Extract direct labour items
    if (maData.directLabour) {
      const dl = maData.directLabour;
      if (typeof dl === 'object' && !Array.isArray(dl)) {
        Object.keys(dl).forEach(key => {
          if (key === 'Total Direct Labour' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = dl[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key, // Preserve exact name (e.g., "Bonus - Factory", "EPF - Factory")
              amount: Math.abs(value),
              type: 'direct-cost',
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Manufacturing Account`
            }));
          }
        });
      }
    }

    // Extract factory overheads items
    if (maData.factoryOverheads) {
      const fo = maData.factoryOverheads;
      if (typeof fo === 'object' && !Array.isArray(fo)) {
        Object.keys(fo).forEach(key => {
          if (key === 'Total Factory Overheads' || key === 'total' || key.toLowerCase().includes('total')) {
            return;
          }
          const value = fo[key];
          if (typeof value === 'number' && value !== 0) {
            items.push(this.createFinancialItem({
              description: key, // Preserve exact name
              amount: Math.abs(value),
              type: 'direct-cost',
              statementType: 'profit-loss',
              sheetSource: `Extracted from ${fileName} - Manufacturing Account`
            }));
          }
        });
      }
    }

    return items;
  }

  /**
   * Create a FinancialItem object
   */
  static createFinancialItem(itemData) {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    return {
      id,
      itemId: id,
      description: itemData.description || '',
      amount: Number(itemData.amount) || 0,
      sheetSource: itemData.sheetSource || 'Extracted from Document',
      sheet_source: itemData.sheetSource || 'Extracted from Document', // For compatibility
      type: itemData.type || '',
      statementType: itemData.statementType || 'profit-loss',
      editable: itemData.editable !== undefined ? itemData.editable : true
    };
  }

  /**
   * Get human-readable document type name
   */
  static getDocumentTypeName(docType) {
    const nameMap = {
      'income_statement': 'Income Statement',
      'balance_sheet': 'Balance Sheet',
      'manufacturing_account': 'Manufacturing Account',
      'trial_balance': 'Trial Balance',
      'dividend_warrant': 'Dividend Warrant',
      'dividend_list': 'Dividend List',
      'hp_agreement': 'HP Agreement',
      'fa_ca_hp_template': 'FA/CA/HP Template',
      'tenancy_agreement': 'Tenancy Agreement',
      'wht_forms': 'WHT Forms',
      'cp204': 'CP204',
      'secretarial_doc': 'Secretarial Document',
      'fixed_asset_listing': 'Fixed Asset Listing',
      'audit_report': 'Audit Report',
      'general_ledger': 'General Ledger',
      'general_financial_documents': 'General Financial Documents'
    };

    return nameMap[docType] || docType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
}

module.exports = DocumentTypeSaveService;

