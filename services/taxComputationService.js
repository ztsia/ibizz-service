const TaxFilingRepository = require('../repositories/TaxFilingRepository');
const TaxFilingDividendsRepository = require('../repositories/TaxFilingDividendsRepository');
const InterestIncomeRepository = require('../repositories/InterestIncomeRepository');
const RentalIncomeRepository = require('../repositories/RentalIncomeRepository');
const TaxFillingFinancialItemRepository = require('../repositories/TaxFillingFinancialItemRepository');
const TaxFilingAdjustmentsRepository = require('../repositories/TaxFilingAdjustmentsRepository');
const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository');
const ClientRepository = require('../repositories/ClientRepository');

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
      ] = await Promise.all([
        new TaxFilingDividendsRepository().getDividendsByTaxFilingId(taxFilingId).catch(() => null),
        new InterestIncomeRepository().getInterestIncomeByTaxFilingId(taxFilingId).catch(() => null),
        new RentalIncomeRepository().getRentalIncomeByTaxFilingId(taxFilingId).catch(() => null),
        new TaxFillingFinancialItemRepository().getFinancialItemsByTaxFilingId(taxFilingId).catch(() => null),
        new TaxFilingAdjustmentsRepository().getAdjustmentsByTaxFilingId(taxFilingId).catch(() => null),
        new CapitalAllowanceRepository().getCapitalAllowanceByTaxFilingId(taxFilingId).catch(() => null),
      ]);

      // Calculate business income from profit & loss
      const businessIncome = this.calculateBusinessIncome(financialItems);
      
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
      
      // Get basic particulars
      const basicParticulars = client?.basicParticulars || {};
      const companyName = basicParticulars.companyName || 'N/A';
      const taxFileNumber = basicParticulars.taxIdentificationNumber || '';
      const registrationNumber = basicParticulars.companyRegistrationNumber || '';
      const businessCode = basicParticulars.businessCode || '';
      
      // Get year of assessment and basis period
      const yearOfAssessment = taxFiling.taxYear || new Date().getFullYear();
      const basisPeriod = this.getBasisPeriod(taxFiling);
      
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
   * Calculate business income from financial items
   */
  static calculateBusinessIncome(financialItems) {
    if (!financialItems || !financialItems.items) {
      return {
        statutoryIncome: 0,
        unabsorbedLossesBf: 0,
        unabsorbedLossesAbsorbed: 0,
        unabsorbedLossesCf: 0,
      };
    }

    // Sum revenue items
    const revenue = financialItems.items
      .filter(item => item.type === 'revenue' || item.section === 'revenue')
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    
    // Sum expense items
    const expenses = financialItems.items
      .filter(item => item.type === 'expense' || item.section === 'expense')
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    
    const netProfit = revenue - expenses;
    
    return {
      statutoryIncome: Math.max(0, netProfit),
      unabsorbedLossesBf: 0, // Would come from previous year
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
   * Calculate other income
   */
  static calculateOtherIncome(financialItems) {
    if (!financialItems || !financialItems.items) {
      return 0;
    }

    return financialItems.items
      .filter(item => 
        item.type === 'other_income' || 
        item.section === 'other_income' ||
        (item.type === 'income' && item.section !== 'revenue' && item.section !== 'dividend' && item.section !== 'interest' && item.section !== 'rental')
      )
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  /**
   * Calculate expenses
   */
  static calculateExpenses(financialItems, adjustments) {
    if (!financialItems || !financialItems.items) {
      return {
        qualifyingAgriculture: 0,
        section60F60H: 0,
        total: 0,
      };
    }

    // Calculate permitted expenses (Section 60F/60H)
    const section60F60H = financialItems.items
      .filter(item => item.section === '60F' || item.section === '60H')
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    
    return {
      qualifyingAgriculture: 0,
      section60F60H,
      total: section60F60H,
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
    if (taxFiling.accountingPeriod) {
      const start = new Date(taxFiling.accountingPeriod.startDate);
      const end = new Date(taxFiling.accountingPeriod.endDate);
      return `${this.formatDate(start)} - ${this.formatDate(end)}`;
    }
    
    // Default to calendar year
    const year = taxFiling.taxYear || new Date().getFullYear();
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

