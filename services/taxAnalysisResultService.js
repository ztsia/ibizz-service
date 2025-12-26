const IncomeStatement = require('../models/IncomeStatement');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Tax Analysis Result Service
 * Saves tax analysis results to IncomeStatement items
 */
class TaxAnalysisResultService {
  /**
   * Save tax analysis results to IncomeStatement items
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} analysisJob - Tax analysis job with results
   * @returns {Promise<Object>} Save result
   */
  static async saveAnalysisResultsToIncomeStatement(taxFilingId, analysisJob) {
    try {
      if (!taxFilingId || !analysisJob) {
        throw new Error('taxFilingId and analysisJob are required');
      }

      // Get the latest IncomeStatement for this tax filing
      const incomeStatement = await IncomeStatement.findOne({ taxFilingId })
        .sort({ createdAt: -1 });

      if (!incomeStatement) {
        logger.warn('No IncomeStatement found for taxFilingId:', taxFilingId);
        return {
          success: false,
          message: 'No IncomeStatement found for this tax filing',
          updatedItems: 0
        };
      }

      // Get analysis results from job
      const jobItems = analysisJob.items || [];
      const analysisDetails = analysisJob.result?.analysisDetails || [];
      const jobId = analysisJob.jobId || null;

      let updatedCount = 0;

      // Helper function to normalize item names for matching
      const normalizeName = (name) => {
        return (name || '').toLowerCase().trim().replace(/\s+/g, ' ');
      };

      // Helper function to match item type
      const matchItemType = (analysisType, targetType) => {
        if (!analysisType || !targetType) return false;
        const normalizedAnalysis = analysisType.toLowerCase().replace(/-/g, '').replace(/_/g, '');
        const normalizedTarget = targetType.toLowerCase().replace(/-/g, '').replace(/_/g, '');
        
        // Handle common type mappings
        if ((normalizedAnalysis.includes('operating') || normalizedAnalysis.includes('expense')) && 
            (normalizedTarget.includes('operating') || normalizedTarget.includes('expense'))) return true;
        if ((normalizedAnalysis.includes('cost') || normalizedAnalysis.includes('sales')) && 
            (normalizedTarget.includes('cost') || normalizedTarget.includes('sales'))) return true;
        if (normalizedAnalysis.includes('sales') && normalizedTarget.includes('sales')) return true;
        if ((normalizedAnalysis.includes('income') || normalizedAnalysis.includes('revenue')) && 
            (normalizedTarget.includes('income') || normalizedTarget.includes('revenue'))) return true;
        
        return normalizedAnalysis === normalizedTarget;
      };

      // Helper function to find and update item in array
      const updateItemInArray = (itemsArray, itemDescription, analysisResult) => {
        if (!itemsArray || !Array.isArray(itemsArray)) return false;
        
        const normalizedTarget = normalizeName(itemDescription);
        
        for (let i = 0; i < itemsArray.length; i++) {
          const item = itemsArray[i];
          const normalizedItem = normalizeName(item.description);
          
          // Match by description (fuzzy matching)
          if (normalizedItem === normalizedTarget || 
              normalizedItem.includes(normalizedTarget) || 
              normalizedTarget.includes(normalizedItem)) {
            
            // Update analysis result
            itemsArray[i].analysisResult = {
              isDeductible: analysisResult.isDeductible,
              section39Compliant: analysisResult.section39Compliant,
              confidence: analysisResult.confidence,
              ragAnswer: analysisResult.ragAnswer || '',
              legalBasis: typeof analysisResult.legalBasis === 'string' 
                ? analysisResult.legalBasis 
                : (Array.isArray(analysisResult.legalBasis) 
                  ? analysisResult.legalBasis.join(', ') 
                  : ''),
              recommendations: analysisResult.recommendations || [],
              analyzedAt: new Date(),
              analysisJobId: jobId
            };
            
            return true;
          }
        }
        
        return false;
      };

      // Process each analysis result
      // First, try to match from job.items (most accurate)
      for (const jobItem of jobItems) {
        if (!jobItem.analysisResult || jobItem.status !== 'completed') {
          continue;
        }

        const itemName = jobItem.itemName || jobItem.description;
        const itemType = jobItem.itemType || jobItem.type;
        
        if (!itemName) continue;

        let found = false;

        // Match based on item type
        if (matchItemType(itemType, 'operating-expense')) {
          found = updateItemInArray(
            incomeStatement.profitAndLoss?.operatingExpenseItems,
            itemName,
            jobItem.analysisResult
          );
        } else if (matchItemType(itemType, 'cost-of-sales') || matchItemType(itemType, 'cost-of-sales')) {
          found = updateItemInArray(
            incomeStatement.profitAndLoss?.costOfSalesItems,
            itemName,
            jobItem.analysisResult
          );
        } else if (matchItemType(itemType, 'revenue') || matchItemType(itemType, 'sales')) {
          found = updateItemInArray(
            incomeStatement.profitAndLoss?.revenueItems,
            itemName,
            jobItem.analysisResult
          );
        } else if (matchItemType(itemType, 'other-income') || matchItemType(itemType, 'income')) {
          found = updateItemInArray(
            incomeStatement.profitAndLoss?.otherIncomeItems,
            itemName,
            jobItem.analysisResult
          );
        }

        if (found) {
          updatedCount++;
        }
      }

      // Fallback: Try to match from analysisDetails if items weren't found
      if (updatedCount === 0 && analysisDetails.length > 0) {
        for (const detail of analysisDetails) {
          const itemName = detail.itemName || detail.description;
          const itemType = detail.itemType || detail.type;
          
          if (!itemName || !detail.isDeductible) continue;

          let found = false;

          // Match based on item type
          if (matchItemType(itemType, 'operating-expense')) {
            found = updateItemInArray(
              incomeStatement.profitAndLoss?.operatingExpenseItems,
              itemName,
              detail
            );
          } else if (matchItemType(itemType, 'cost-of-sales')) {
            found = updateItemInArray(
              incomeStatement.profitAndLoss?.costOfSalesItems,
              itemName,
              detail
            );
          } else if (matchItemType(itemType, 'revenue') || matchItemType(itemType, 'sales')) {
            found = updateItemInArray(
              incomeStatement.profitAndLoss?.revenueItems,
              itemName,
              detail
            );
          } else if (matchItemType(itemType, 'other-income') || matchItemType(itemType, 'income')) {
            found = updateItemInArray(
              incomeStatement.profitAndLoss?.otherIncomeItems,
              itemName,
              detail
            );
          }

          if (found) {
            updatedCount++;
          }
        }
      }

      // Save the updated IncomeStatement
      if (updatedCount > 0) {
        await incomeStatement.save();
        logger.info(`Saved ${updatedCount} tax analysis results to IncomeStatement`, {
          taxFilingId,
          incomeStatementId: incomeStatement._id,
          jobId
        });
      }

      return {
        success: true,
        message: `Updated ${updatedCount} items with tax analysis results`,
        updatedItems: updatedCount,
        incomeStatementId: incomeStatement._id.toString()
      };
    } catch (error) {
      logger.error('Error saving tax analysis results to IncomeStatement:', {
        taxFilingId,
        error: error.message,
        stack: error.stack
      });
      return {
        success: false,
        message: error.message,
        updatedItems: 0
      };
    }
  }
}

module.exports = TaxAnalysisResultService;

