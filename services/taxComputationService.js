const TaxFilingRepository = require('../repositories/TaxFilingRepository');
const TaxFilingDividendsRepository = require('../repositories/TaxFilingDividendsRepository');
const InterestIncomeRepository = require('../repositories/InterestIncomeRepository');
const RentalIncomeRepository = require('../repositories/RentalIncomeRepository');
const TaxFillingFinancialItemRepository = require('../repositories/TaxFillingFinancialItemRepository');
const TaxFilingAdjustmentsRepository = require('../repositories/TaxFilingAdjustmentsRepository');
const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository');
const ClientRepository = require('../repositories/ClientRepository');
const IncomeStatement = require('../models/IncomeStatement');
const BalanceSheet = require('../models/BalanceSheet');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Tax Computation Service
 * Aggregates all income and expense data for tax computation reports
 */
class TaxComputationService {
  /**
   * Get comprehensive tax computation data for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<Object>} Tax computation data
   */
  static async getTaxComputationData(taxFilingId) {
    try {
      // Get tax filing and client info
      const taxFilingRepo = new TaxFilingRepository();
      const taxFiling = await taxFilingRepo.findById(taxFilingId);
      
      if (!taxFiling) {
        throw new Error('Tax filing not found');
      }

      const clientRepo = new ClientRepository();
      const client = await clientRepo.findById(taxFiling.clientId);
      
      // Get all income and expense data
      const [
        dividends,
        interestIncome,
        rentalIncome,
        financialItems,
        adjustments,
        capitalAllowance,
        incomeStatement,
        balanceSheet,
      ] = await Promise.all([
        new TaxFilingDividendsRepository().getDividendsByTaxFilingId(taxFilingId).catch(() => null),
        new InterestIncomeRepository().getInterestIncomeByTaxFilingId(taxFilingId).catch(() => null),
        new RentalIncomeRepository().getRentalIncomeByTaxFilingId(taxFilingId).catch(() => null),
        new TaxFillingFinancialItemRepository().getFinancialItemsByTaxFilingId(taxFilingId).catch(() => null),
        new TaxFilingAdjustmentsRepository().getAdjustmentsByTaxFilingId(taxFilingId).catch(() => null),
        new CapitalAllowanceRepository().getCapitalAllowanceByTaxFilingId(taxFilingId).catch(() => null),
        IncomeStatement.getLatestByTaxFiling(taxFilingId).catch(() => null),
        BalanceSheet.getLatestByTaxFiling(taxFilingId).catch(() => null),
      ]);

      // Calculate business income from IncomeStatement (preferred) or financial items (fallback)
      const businessIncome = this.calculateBusinessIncome(incomeStatement, financialItems);
      
      // Calculate dividend income
      const dividendData = this.calculateDividendIncome(dividends);
      
      // Calculate interest income
      const interestData = this.calculateInterestIncome(interestIncome);
      
      // Calculate rental income
      const rentalData = this.calculateRentalIncome(rentalIncome);
      
      // Calculate other income
      const otherIncome = this.calculateOtherIncome(financialItems);
      
      // Calculate expenses and deductions
      const expenses = this.calculateExpenses(financialItems, adjustments);
      
      // Calculate capital allowances
      const capitalAllowanceData = this.calculateCapitalAllowance(capitalAllowance);
      
      // Calculate aggregate income
      const aggregateIncome = businessIncome.statutoryIncome 
        + dividendData.net 
        + interestData.net 
        + rentalData.net 
        + otherIncome;
      
      // Calculate total income after expenses
      const totalIncome = aggregateIncome - expenses.total;
      
      // Calculate tax payable
      const taxPayable = this.calculateTaxPayable(totalIncome);
      
      // Get basic particulars from client or income statement
      const basicParticulars = client?.basicParticulars || {};
      const companyName = incomeStatement?.companyName || 
                         basicParticulars.companyName || 
                         client?.name || 
                         client?.company || 
                         'N/A';
      const taxFileNumber = incomeStatement?.taxFileNumber || 
                           basicParticulars.taxIdentificationNumber || 
                           client?.taxIdentificationNumber || 
                           '';
      const registrationNumber = basicParticulars.companyRegistrationNumber || 
                                client?.companyRegistrationNumber || 
                                '';
      const businessCode = basicParticulars.businessCode || 
                          basicParticulars.msicCode || 
                          '';
      
      // Get year of assessment and basis period from tax filing or income statement
      const yearOfAssessment = incomeStatement?.yearOfAssessment || 
                              taxFiling.year || 
                              taxFiling.taxYear || 
                              new Date().getFullYear();
      const basisPeriod = incomeStatement?.basisPeriod || 
                         this.getBasisPeriod(taxFiling);
      
      return {
        // Company information
        companyName,
        taxFileNumber,
        registrationNumber,
        businessCode,
        yearOfAssessment,
        basisPeriod,
        
        // Business income
        businessIncome: {
          aggregateStatutoryIncome: businessIncome.statutoryIncome,
          unabsorbedLosses: {
            balanceBroughtForward: businessIncome.unabsorbedLossesBf || 0,
            amountAbsorbed: businessIncome.unabsorbedLossesAbsorbed || 0,
            balanceCarriedForward: businessIncome.unabsorbedLossesCf || 0,
          },
        },
        
        // Other statutory income
        dividendIncome: dividendData,
        interestIncome: interestData,
        rentalIncome: rentalData,
        otherIncome,
        
        // Expenses
        expenses,
        
        // Capital allowances
        capitalAllowance: capitalAllowanceData,
        
        // Totals
        aggregateIncome,
        totalIncome,
        chargeableIncome: totalIncome,
        taxPayable,
        
        // Additional data for detailed schedules
        dividendItems: dividends?.items || [],
        interestItems: interestIncome?.items || [],
        rentalItems: rentalIncome?.items || [],
        financialItems: financialItems?.items || [],
      };
    } catch (error) {
      logger.error('Error getting tax computation data:', error);
      throw error;
    }
  }

  /**
   * Calculate business income from IncomeStatement (preferred) or financial items (fallback)
   */
  static calculateBusinessIncome(incomeStatement, financialItems) {
    let netProfit = 0;
    let revenue = 0;
    let expenses = 0;

    // Prefer IncomeStatement data if available
    if (incomeStatement && incomeStatement.profitAndLoss) {
      const pl = incomeStatement.profitAndLoss;
      
      // Calculate revenue from items or use total
      if (pl.revenueItems && Array.isArray(pl.revenueItems) && pl.revenueItems.length > 0) {
        revenue = pl.revenueItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      } else {
        revenue = Number(pl.revenue) || 0;
      }
      
      // Calculate cost of sales
      let costOfSales = 0;
      if (pl.costOfSalesItems && Array.isArray(pl.costOfSalesItems) && pl.costOfSalesItems.length > 0) {
        costOfSales = pl.costOfSalesItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      } else {
        costOfSales = Number(pl.costOfSales) || 0;
      }
      
      // Calculate other income
      let otherIncome = 0;
      if (pl.otherIncomeItems && Array.isArray(pl.otherIncomeItems) && pl.otherIncomeItems.length > 0) {
        otherIncome = pl.otherIncomeItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      } else {
        otherIncome = Number(pl.otherIncome) || 0;
      }
      
      // Calculate operating expenses
      let operatingExpenses = 0;
      if (pl.operatingExpenseItems && Array.isArray(pl.operatingExpenseItems) && pl.operatingExpenseItems.length > 0) {
        operatingExpenses = pl.operatingExpenseItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      } else {
        operatingExpenses = Number(pl.operatingExpenses) || 0;
      }
      
      // Calculate net profit: (Revenue - Cost of Sales) + Other Income - Operating Expenses
      const grossProfit = revenue - costOfSales;
      netProfit = grossProfit + otherIncome - operatingExpenses;
      
      // Use calculated net profit if available, otherwise use stored value
      if (pl.netProfit !== undefined && pl.netProfit !== null) {
        netProfit = Number(pl.netProfit) || netProfit;
      }
      
      expenses = costOfSales + operatingExpenses;
    } else if (financialItems && financialItems.items) {
      // Fallback to financial items
      // Sum revenue items
      revenue = financialItems.items
        .filter(item => 
          item.type === 'sales' || 
          item.type === 'revenue' || 
          item.section === 'revenue' ||
          item.section === 'sales'
        )
        .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      
      // Sum expense items (cost of sales + operating expenses)
      expenses = financialItems.items
        .filter(item => 
          item.type === 'expense' || 
          item.type === 'direct-cost' ||
          item.type === 'operating-expense' ||
          item.section === 'expense' ||
          item.section === 'direct-cost' ||
          item.section === 'operating-expense'
        )
        .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      
      netProfit = revenue - expenses;
    }
    
    return {
      statutoryIncome: Math.max(0, netProfit),
      unabsorbedLossesBf: 0, // Would come from previous year tax filing
      unabsorbedLossesAbsorbed: netProfit < 0 ? Math.abs(netProfit) : 0,
      unabsorbedLossesCf: netProfit < 0 ? Math.abs(netProfit) : 0,
    };
  }

  /**
   * Calculate dividend income
   */
  static calculateDividendIncome(dividends) {
    if (!dividends || !dividends.items) {
      return {
        gross: 0,
        taxAtSource: 0,
        net: 0,
        directExpenses: 0,
      };
    }

    const items = dividends.items;
    const gross = items.reduce((sum, item) => sum + (Number(item.gross) || 0), 0);
    const taxAtSource = items.reduce((sum, item) => sum + (Number(item.taxAtSource) || 0), 0);
    const net = gross - taxAtSource;
    
    return {
      gross,
      taxAtSource,
      net,
      directExpenses: 0, // Would be calculated from related expenses
    };
  }

  /**
   * Calculate interest income
   */
  static calculateInterestIncome(interestIncome) {
    if (!interestIncome || !interestIncome.items) {
      return {
        gross: 0,
        interestAllowable: 0,
        net: 0,
        deemedInterest: 0,
      };
    }

    const items = interestIncome.items;
    const gross = items
      .filter(item => !item.taxExempt)
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    
    const deemedInterest = items
      .filter(item => item.deemedInterest)
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    
    return {
      gross: gross + deemedInterest,
      interestAllowable: 0, // Would be calculated from Section 33(2)
      net: gross + deemedInterest,
      deemedInterest,
    };
  }

  /**
   * Calculate rental income
   */
  static calculateRentalIncome(rentalIncome) {
    if (!rentalIncome || !rentalIncome.items) {
      return {
        gross: 0,
        expenses: 0,
        incentive: 0,
        net: 0,
      };
    }

    const items = rentalIncome.items;
    const gross = items.reduce((sum, item) => sum + (Number(item.grossRent) || 0), 0);
    const expenses = items.reduce((sum, item) => {
      return sum + 
        (Number(item.assessment) || 0) +
        (Number(item.quitRent) || 0) +
        (Number(item.insurance) || 0) +
        (Number(item.bankInterest) || 0) +
        (Number(item.repairs) || 0) +
        (Number(item.managementFees) || 0) +
        (Number(item.misc) || 0) +
        (Number(item.renewalTenancy) || 0) +
        (Number(item.others) || 0);
    }, 0);
    const incentive = items.reduce((sum, item) => sum + (Number(item.incentive) || 0), 0);
    const net = gross - expenses - incentive;
    
    return {
      gross,
      expenses,
      incentive,
      net,
    };
  }

  /**
   * Calculate other income from financial items
   * Note: This excludes dividend, interest, and rental income which are handled separately
   */
  static calculateOtherIncome(financialItems) {
    if (!financialItems || !financialItems.items) {
      return 0;
    }

    return financialItems.items
      .filter(item => 
        item.type === 'other-income' ||
        item.type === 'other_income' || 
        item.section === 'other-income' ||
        item.section === 'other_income' ||
        (item.type === 'income' && 
         item.section !== 'revenue' && 
         item.section !== 'sales' &&
         item.section !== 'dividend' && 
         item.section !== 'interest' && 
         item.section !== 'rental')
      )
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  /**
   * Calculate expenses from adjustments and financial items
   */
  static calculateExpenses(financialItems, adjustments) {
    let qualifyingAgriculture = 0;
    let section60F60H = 0;

    // Get expenses from adjustments if available
    if (adjustments && adjustments.claimOnDeduction && Array.isArray(adjustments.claimOnDeduction)) {
      adjustments.claimOnDeduction.forEach(item => {
        if (item.section === '60F' || item.section === '60H') {
          section60F60H += Number(item.amount) || 0;
        }
        // Add other qualifying expenses here if needed
      });
    }

    // Also check financial items for Section 60F/60H expenses
    if (financialItems && financialItems.items) {
      const section60F60HFromItems = financialItems.items
        .filter(item => item.section === '60F' || item.section === '60H')
        .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      section60F60H += section60F60HFromItems;
    }
    
    return {
      qualifyingAgriculture,
      section60F60H,
      total: qualifyingAgriculture + section60F60H,
    };
  }

  /**
   * Calculate capital allowance
   */
  static calculateCapitalAllowance(capitalAllowance) {
    if (!capitalAllowance) {
      return {
        unabsorbedBf: 0,
        currentYear: 0,
        absorbed: 0,
        unabsorbedCf: 0,
      };
    }

    return {
      unabsorbedBf: capitalAllowance.unabsorbedBf || 0,
      currentYear: capitalAllowance.currentYear || 0,
      absorbed: capitalAllowance.absorbed || 0,
      unabsorbedCf: capitalAllowance.unabsorbedCf || 0,
    };
  }

  /**
   * Calculate tax payable
   */
  static calculateTaxPayable(chargeableIncome) {
    if (chargeableIncome <= 0) {
      return 0;
    }

    // Malaysian corporate tax rate: 24% (simplified)
    // In practice, this would use tax brackets and rules
    return chargeableIncome * 0.24;
  }

  /**
   * Get basis period from tax filing
   */
  static getBasisPeriod(taxFiling) {
    // Try financials.selectedAccountingPeriod first (from sync store)
    if (taxFiling.financials?.selectedAccountingPeriod?.accountingPeriod) {
      const period = taxFiling.financials.selectedAccountingPeriod.accountingPeriod;
      if (period.startDate && period.endDate) {
        const start = new Date(period.startDate);
        const end = new Date(period.endDate);
        return `${this.formatDate(start)} - ${this.formatDate(end)}`;
      }
    }
    
    // Try accountingPeriod directly on tax filing
    if (taxFiling.accountingPeriod) {
      const start = new Date(taxFiling.accountingPeriod.startDate);
      const end = new Date(taxFiling.accountingPeriod.endDate);
      return `${this.formatDate(start)} - ${this.formatDate(end)}`;
    }
    
    // Default to calendar year based on tax year
    const year = taxFiling.year || taxFiling.taxYear || new Date().getFullYear();
    return `01-01-${year} - 31-12-${year}`;
  }

  /**
   * Format date to DD-MM-YYYY
   */
  static formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }
}

module.exports = TaxComputationService;

