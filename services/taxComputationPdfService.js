const puppeteer = require('puppeteer');
const TaxComputationService = require('./taxComputationService');
const TaxFiling = require('../models/TaxFiling');
const TaxFilingAdjustments = require('../models/TaxFilingAdjustments');
const IncomeStatement = require('../models/IncomeStatement');
const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository');
const TaxFilingDividendsRepository = require('../repositories/TaxFilingDividendsRepository');
const InterestIncomeRepository = require('../repositories/InterestIncomeRepository');
const RentalIncomeRepository = require('../repositories/RentalIncomeRepository');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Format number with commas (for display in tables)
 */
function formatNumberWithCommas(value) {
  const num = Number(value || 0);
  if (isNaN(num)) return '0';
  return new Intl.NumberFormat('en-MY', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Format number with 2 decimal places (for tax calculations)
 */
function formatNumberWithDecimals(value) {
  const num = Number(value || 0);
  if (isNaN(num)) return '0.00';
  return new Intl.NumberFormat('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return String(text).replace(/[&<>"']/g, (m) => map[m]);
}

/**
 * Format date to DD-MM-YYYY
 */
function formatDate(dateInput) {
  if (!dateInput) return '';

  // If already in DD-MM-YYYY format, return as is
  if (typeof dateInput === 'string' && dateInput.match(/^\d{2}-\d{2}-\d{4}$/)) {
    return dateInput;
  }

  // Handle Date object
  let date;
  if (dateInput instanceof Date) {
    date = dateInput;
  } else if (typeof dateInput === 'string') {
    // Try to parse date string
    const ddmmyyyy = dateInput.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (ddmmyyyy) {
      const [, day, month, year] = ddmmyyyy;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    } else {
      date = new Date(dateInput);
    }
  } else {
    return '';
  }

  if (isNaN(date.getTime())) return '';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Build header HTML (reusable for all pages)
 */
function buildHeader(companyName, taxFileNo, basisPeriod, yearOfAssessment, refNo, coNo, bCode, pageNumber) {
  return `
    <!-- Header Information -->
    <div class="header-info">
      <div class="header-left">
        <div><strong>NAME</strong> : ${escapeHtml(companyName)}</div>
        <div><strong>TAX FILE NO.</strong> : ${escapeHtml(taxFileNo)}</div>
        <div><strong>BASIS PERIOD</strong> : ${escapeHtml(basisPeriod)}</div>
        <div><strong>YEAR OF ASSESSMENT</strong> : ${escapeHtml(yearOfAssessment)}</div>
      </div>
      <div class="header-right">
        <div><strong>TCOM</strong></div>
        <div><strong>REF NO.</strong> : ${escapeHtml(refNo)}</div>
        <div><strong>CO. NO.</strong> : ${escapeHtml(coNo)}</div>
        <div><strong>B/CODE</strong> : ${escapeHtml(bCode)}</div>
      </div>
    </div>
    
    <!-- Title Section -->
    <div class="title-section">
      <div class="title-row">
        <div class="page-title">TAX COMPUTATION</div>
        <div class="page-number">Page ${pageNumber}</div>
      </div>
    </div>
  `;
}

/**
 * Build footer HTML (reusable for all pages)
 */
function buildFooter() {
  return `
    <!-- Footer -->
    <div class="footer-watermark">IBIZZTAX AI AGENT IBIZZAI</div>
  `;
}

/**
 * Build HTML for Tax Computation PDF matching the exact template
 */
function buildHtml(data) {
  const {
    companyName = '',
    taxFileNo = '',
    basisPeriod = '',
    yearOfAssessment = '',
    refNo = '',
    coNo = '',
    businessIncomes = [],
    otherStatutoryIncome = {},
    aggregateIncome = 0,
    totalIncome = 0,
    chargeableIncome = 0,
    taxPayable = 0,
    estimatedTax = 0,
    penalty = 0,
    approvedDonations = {},
    taxReliefs = {},
    actualTaxPaid = 0,
    includeDirectorSignature = true,
  } = data;

  let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page {
      size: A4;
      margin: 10mm 10mm 10mm 10mm;
    }
    
    body {
      font-family: Arial, sans-serif;
      font-size: 9pt;
      color: #000;
      line-height: 1.3;
      margin: 0;
      padding: 0;
    }
    
    /* Header info */
    .header-info {
      display: flex;
      justify-content: space-between;
      font-size: 8pt;
      line-height: 1.5;
      margin-bottom: 3mm;
    }
    
    .header-left div,
    .header-right div {
      margin-bottom: 1mm;
    }
    
    .header-right {
      text-align: right;
    }
    
    /* Title section */
    .title-section {
      border-bottom: 2px solid #000;
      padding-bottom: 2mm;
      margin-bottom: 3mm;
    }
    
    .title-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    
    .page-title {
      font-size: 10pt;
      font-weight: bold;
    }
    
    .page-number {
      font-size: 8pt;
    }
    
    /* Table */
    .tax-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
      margin-bottom: 3mm;
    }
    
    .tax-table td {
      padding: 1.5mm 2mm;
      vertical-align: top;
      line-height: 1.4;
    }
    
    .tax-table td:first-child {
      width: 45%;
      text-align: left;
    }
    
    .tax-table td:nth-child(2) {
      width: 20%;
      text-align: left;
      font-size: 8pt;
      padding-left: 1mm;
    }
    
    .tax-table td:nth-child(3) {
      width: 17.5%;
      text-align: right;
      padding-right: 3mm;
    }
    
    .tax-table td:nth-child(4) {
      width: 17.5%;
      text-align: right;
      padding-right: 3mm;
    }
    
    .tax-table .label {
      padding-left: 2mm;
      font-weight: bold;
    }
    
    .tax-table .section-header {
      font-weight: bold;
      font-size: 9pt;
      padding-top: 2mm;
      padding-bottom: 1mm;
    }
    
    .tax-table .sub-label {
      padding-left: 4mm;
      font-weight: bold;
    }
    
    .tax-table .sub-item {
      padding-left: 8mm;
      font-weight: normal;
    }
    
    .tax-table .total-row {
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      font-weight: bold;
      padding-top: 1.5mm;
      padding-bottom: 1.5mm;
    }
    
    .tax-table .total-row td {
      font-weight: bold;
    }
    
    .tax-table .underline-row {
      border-top: 1px solid #000;
      padding-top: 1.5mm;
    }
    
    .tax-table .underline-row td {
      border-top: 1px solid #000;
    }
    
    /* Footer watermark */
    .footer-watermark {
      text-align: right;
      font-size: 9pt;
      color: #d0d0d0;
      font-weight: bold;
      letter-spacing: 1px;
      margin-top: 10mm;
    }
    
    /* Page break control */
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    
    .page-section {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
`;

  let pageNumber = 1;

  // Generate pages for each business income
  businessIncomes.forEach((businessIncome, index) => {
    const businessCode = businessIncome.businessCode || '';
    const businessBasisPeriod = businessIncome.basisPeriod || basisPeriod;

    // Page 1: Business Income calculation
    html += `
  <!-- Page ${pageNumber}: Business Income ${index + 1} -->
  <div class="page-section">
    ${buildHeader(companyName, taxFileNo, businessBasisPeriod, yearOfAssessment, refNo, coNo, businessCode, pageNumber)}
    
    <!-- Business Income Table -->
    <table class="tax-table">
      <tr>
        <td colspan="4" class="section-header">BUSINESS INCOME ${index + 1}</td>
      </tr>
      <tr>
        <td class="label">Net profit as per accounts</td>
        <td>A/C</td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.netProfit || 0)}</td>
      </tr>
      <tr>
        <td class="sub-label">Less: Non-business income</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
`;

    // Non-business income items
    (businessIncome.nonBusinessIncome || []).forEach((item) => {
      html += `
      <tr>
        <td class="sub-item">${escapeHtml(item.description || '')}</td>
        <td>${escapeHtml(item.schedule || '')}</td>
        <td>${formatNumberWithCommas(item.amount || 0)}</td>
        <td></td>
      </tr>
`;
    });

    // Non-taxable gains
    if (businessIncome.nonTaxableGains && businessIncome.nonTaxableGains.length > 0) {
      html += `
      <tr>
        <td class="sub-label">Less: Non-taxable gain</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
`;
      businessIncome.nonTaxableGains.forEach((item) => {
        html += `
      <tr>
        <td class="sub-item">${escapeHtml(item.description || '')}</td>
        <td></td>
        <td>${formatNumberWithCommas(item.amount || 0)}</td>
        <td></td>
      </tr>
`;
      });
    }

    // Calculate total deductions
    const totalNonBusinessIncome = (businessIncome.nonBusinessIncome || []).reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalNonTaxableGains = (businessIncome.nonTaxableGains || []).reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalDeductions = totalNonBusinessIncome + totalNonTaxableGains;

    html += `
      <tr>
        <td class="sub-item">xxxx</td>
        <td></td>
        <td>${formatNumberWithCommas(totalDeductions)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-label">Add: Non-allowable losses</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
`;

    // Non-allowable losses
    (businessIncome.nonAllowableLosses || []).forEach((item) => {
      html += `
      <tr>
        <td class="sub-item">${escapeHtml(item.description || '')}</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(item.amount || 0)}</td>
      </tr>
`;
    });

    const businessIncomeLoss = (businessIncome.netProfit || 0) - totalDeductions + (businessIncome.nonAllowableLosses || []).reduce((sum, item) => sum + (item.amount || 0), 0);

    html += `
      <tr>
        <td class="label">BUSINESS INCOME/(LOSS)</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncomeLoss)}</td>
      </tr>
      <tr>
        <td class="label">Add: Interest restriction under Sec.33(2)</td>
        <td>Sch INT</td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.interestRestriction || 0)}</td>
      </tr>
      <tr>
        <td class="sub-label">Add: Disallowable expenses under Sec.39(1)</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
`;

    // Disallowable expenses
    (businessIncome.disallowableExpenses || []).forEach((item) => {
      html += `
      <tr>
        <td class="sub-item">${escapeHtml(item.description || '')}</td>
        <td>${escapeHtml(item.source || 'P & L')}</td>
        <td></td>
        <td>${formatNumberWithCommas(item.amount || 0)}</td>
      </tr>
`;
    });

    const totalDisallowableExpenses = (businessIncome.disallowableExpenses || []).reduce((sum, item) => sum + (item.amount || 0), 0);
    const adjustedIncome = businessIncomeLoss + (businessIncome.interestRestriction || 0) + totalDisallowableExpenses;

    html += `
      <tr>
        <td></td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(totalDisallowableExpenses)}</td>
      </tr>
    </table>
    
    ${buildFooter()}
  </div>
  <div class="page-break"></div>
`;

    pageNumber++;

    // Page 2: Allowances & Deductions
    html += `
  <!-- Page ${pageNumber}: Allowances & Deductions -->
  <div class="page-section">
    ${buildHeader(companyName, taxFileNo, businessBasisPeriod, yearOfAssessment, refNo, coNo, businessCode, pageNumber)}
    
    <!-- Allowances & Deductions Table -->
    <table class="tax-table">
      <tr>
        <td colspan="4" class="section-header">BUSINESS INCOME ${index + 1}</td>
      </tr>
      <tr>
        <td class="sub-label">Less: Allowance &amp; deductions</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
`;

    // Allowances and deductions
    (businessIncome.allowancesAndDeductions || []).forEach((item) => {
      html += `
      <tr>
        <td class="sub-item">${escapeHtml(item.description || '')}</td>
        <td>${escapeHtml(item.section || '')}</td>
        <td></td>
        <td>${formatNumberWithCommas(item.amount || 0)}</td>
      </tr>
`;
    });

    const totalAllowances = (businessIncome.allowancesAndDeductions || []).reduce((sum, item) => sum + (item.amount || 0), 0);
    const finalAdjustedIncome = adjustedIncome - totalAllowances;

    html += `
      <tr>
        <td class="label">ADJUSTED INCOME</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(finalAdjustedIncome)}</td>
      </tr>
    </table>
    
    ${buildFooter()}
  </div>
  <div class="page-break"></div>
`;

    pageNumber++;

    // Page 3: Capital Allowances and Statutory Income
    html += `
  <!-- Page ${pageNumber}: Capital Allowances -->
  <div class="page-section">
    ${buildHeader(companyName, taxFileNo, businessBasisPeriod, yearOfAssessment, refNo, coNo, businessCode, pageNumber)}
    
    <!-- Capital Allowances Table -->
    <table class="tax-table">
      <tr>
        <td colspan="4" class="section-header">BUSINESS INCOME ${index + 1}</td>
      </tr>
      <tr>
        <td class="label">ADJUSTED INCOME</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(finalAdjustedIncome)}</td>
      </tr>
      <tr>
        <td class="label">Balancing charge</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.balancingCharge || 0)}</td>
      </tr>
      <tr>
        <td></td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(finalAdjustedIncome + (businessIncome.balancingCharge || 0))}</td>
      </tr>
      <tr>
        <td class="sub-label">Less: Capital Allowance</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Balance brought forward</td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.capitalAllowance?.unabsorbedBf || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Current year</td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.capitalAllowance?.currentYear || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas((businessIncome.capitalAllowance?.unabsorbedBf || 0) + (businessIncome.capitalAllowance?.currentYear || 0))}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Amount absorbed this year</td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.capitalAllowance?.absorbed || 0)}</td>
        <td class="total-row">${formatNumberWithCommas(businessIncome.capitalAllowance?.absorbed || 0)}</td>
      </tr>
      <tr>
        <td class="sub-item">Balance carried forward</td>
        <td></td>
        <td>${formatNumberWithCommas(businessIncome.capitalAllowance?.unabsorbedCf || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="label">STATUTORY INCOME</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas((finalAdjustedIncome + (businessIncome.balancingCharge || 0)) - (businessIncome.capitalAllowance?.absorbed || 0))}</td>
      </tr>
    </table>
    
    ${buildFooter()}
  </div>
  <div class="page-break"></div>
`;

    pageNumber++;
  });

  // Page: Aggregate Income and Tax Payable
  html += `
  <!-- Page ${pageNumber}: Aggregate Income and Tax Payable -->
  <div class="page-section">
    ${buildHeader(companyName, taxFileNo, basisPeriod, yearOfAssessment, refNo, coNo, businessIncomes[0]?.businessCode || '', pageNumber)}
    
    <!-- Aggregate Income Table -->
    <table class="tax-table">
      <tr>
        <td colspan="4" class="section-header">BUSINESS INCOME</td>
      </tr>
`;

  // Statutory incomes from each business
  businessIncomes.forEach((businessIncome, index) => {
    const businessCode = businessIncome.businessCode || '';
    const statutoryIncome = (businessIncome.adjustedIncome || 0) + (businessIncome.balancingCharge || 0) - (businessIncome.capitalAllowance?.absorbed || 0);
    html += `
      <tr>
        <td class="label">Statutory Income ${index + 1} (Business code ${businessCode})</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(statutoryIncome)}</td>
      </tr>
`;
  });

  const aggregateStatutoryIncome = businessIncomes.reduce((sum, bi) => {
    return sum + ((bi.adjustedIncome || 0) + (bi.balancingCharge || 0) - (bi.capitalAllowance?.absorbed || 0));
  }, 0);

  html += `
      <tr>
        <td class="label">AGGREGATE STATUTORY BUSINESS INCOME</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(aggregateStatutoryIncome)}</td>
      </tr>
      <tr>
        <td class="sub-label">Add: OTHER STATUTORY INCOME</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
`;

  // Other statutory income
  if (otherStatutoryIncome.dividend) {
    html += `
      <tr>
        <td class="sub-item">Dividend Income</td>
        <td>HK-C14/SCH DI</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.dividend.gross || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Less: Direct Expenses Interest allowable</td>
        <td>HK-C14/SCH DI</td>
        <td>(${formatNumberWithCommas(Math.abs(otherStatutoryIncome.dividend.directExpenses || 0))})</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.dividend.net || 0)}</td>
      </tr>
`;
  }

  if (otherStatutoryIncome.interest) {
    html += `
      <tr>
        <td class="sub-item">Interest Income</td>
        <td>HK-C15</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.interest.gross || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Less: Interest allowable related to S33(2)</td>
        <td>HK-C15/SCH INT</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.interest.interestAllowable || 0)}</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.interest.net || 0)}</td>
      </tr>
`;
    if (otherStatutoryIncome.interest.deemedInterest > 0) {
      html += `
      <tr>
        <td class="sub-item">Deemed Interest Income</td>
        <td>HK-C15</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.interest.deemedInterest || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Less: Interest allowable related to S33(2)</td>
        <td>HK-C15/SCH INT</td>
        <td>${formatNumberWithCommas(0)}</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.interest.deemedInterest || 0)}</td>
      </tr>
`;
    }
    if (otherStatutoryIncome.interest.otherInterest > 0) {
      html += `
      <tr>
        <td class="sub-item">Other Interest Income</td>
        <td>HK-C15</td>
        <td></td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.interest.otherInterest || 0)}</td>
      </tr>
`;
    }
  }

  if (otherStatutoryIncome.rental) {
    html += `
      <tr>
        <td class="sub-item">Rental Income</td>
        <td>HK-C16/SCH RI</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.rental.gross || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Less: Direct Expenses</td>
        <td>HK-C16/SCH RI</td>
        <td>(${formatNumberWithCommas(Math.abs(otherStatutoryIncome.rental.expenses || 0))})</td>
        <td>${formatNumberWithCommas(otherStatutoryIncome.rental.net || 0)}</td>
      </tr>
      <tr>
        <td class="sub-label">Less: Rental Income claim IBA</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Unabsorbed CA b/f</td>
        <td></td>
        <td>${formatNumberWithCommas(0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Current year CA</td>
        <td></td>
        <td>${formatNumberWithCommas(0)}</td>
        <td></td>
      </tr>
      <tr>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Less: Amount absorbed this year</td>
        <td></td>
        <td>${formatNumberWithCommas(0)}</td>
        <td class="total-row">${formatNumberWithCommas(0)}</td>
      </tr>
      <tr>
        <td class="sub-item">Unabsorbed CA b/f</td>
        <td></td>
        <td>${formatNumberWithCommas(0)}</td>
        <td></td>
      </tr>
`;
  }

  html += `
      <tr>
        <td class="label">AGGREGATE INCOME</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(aggregateIncome)}</td>
      </tr>
      <tr>
        <td class="sub-label">Less: Approved Donations</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Group relief</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(approvedDonations?.groupRelief || 0)}</td>
      </tr>
      <tr>
        <td></td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(approvedDonations?.total || approvedDonations?.groupRelief || 0)}</td>
      </tr>
      <tr>
        <td class="label">TOTAL INCOME</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(totalIncome)}</td>
      </tr>
      <tr>
        <td class="label">CHARGEABLE INCOME</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas(chargeableIncome)}</td>
      </tr>
      <tr>
        <td colspan="4" class="section-header">TAX PAYABLE</td>
      </tr>
`;

  // Calculate tax brackets (simplified - should match actual tax calculation)
  const taxBrackets = calculateTaxBrackets(chargeableIncome);
  taxBrackets.forEach((bracket) => {
    html += `
      <tr>
        <td class="sub-item">Income Tax @ ${bracket.rate}% X ${formatNumberWithCommas(bracket.amount)}</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(bracket.tax)}</td>
      </tr>
`;
  });

  html += `
      <tr>
        <td class="sub-item">Less: Section 110 set off</td>
        <td></td>
        <td>${formatNumberWithDecimals(taxReliefs?.section110 || 0)}</td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Section 132/133 relief</td>
        <td></td>
        <td>${formatNumberWithDecimals(taxReliefs?.section132133 || 0)}</td>
        <td class="total-row">${formatNumberWithDecimals((taxReliefs?.section110 || 0) + (taxReliefs?.section132133 || 0))}</td>
      </tr>
      <tr>
        <td></td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithDecimals(taxPayable)}</td>
      </tr>
      <tr>
        <td class="sub-item">Less: Actual tax paid via CP204 installment</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(actualTaxPaid || 0)}</td>
      </tr>
      <tr>
        <td class="label">Tax due and payable</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithDecimals(taxPayable - (actualTaxPaid || 0))}</td>
      </tr>
    </table>
    
    ${buildFooter()}
  </div>
  <div class="page-break"></div>
`;

  pageNumber++;

  // Page: Penalty (if applicable)
  if (penalty > 0 || estimatedTax > 0) {
    // Calculate penalty amount for display
    const penaltyAmount = (() => {
      const difference = Math.max(0, (taxPayable - estimatedTax) - Math.round(taxPayable * 0.3 * 100) / 100);
      return Math.round(difference * 0.1 * 100) / 100;
    })();

    html += `
  <!-- Page ${pageNumber}: Penalty -->
  <div class="page-section">
    ${buildHeader(companyName, taxFileNo, basisPeriod, yearOfAssessment, refNo, coNo, businessIncomes[0]?.businessCode || '', pageNumber)}
    
    <!-- Penalty Table -->
    <table class="tax-table">
      <tr>
        <td class="label">Estimated/Revised estimated tax via CP204/204A/CP205</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(estimatedTax)}</td>
      </tr>
      <tr>
        <td class="sub-item">Under-estimate of tax payable</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(Math.max(0, taxPayable - estimatedTax))}</td>
      </tr>
      <tr>
        <td class="sub-label">Penalty raised on under-estimate of tax payable:</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Under-estimate of tax payable</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(Math.max(0, taxPayable - estimatedTax))}</td>
      </tr>
      <tr>
        <td class="sub-item">Less: 30% X Tax payable</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(Math.round(taxPayable * 0.3 * 100) / 100)}</td>
      </tr>
      <tr>
        <td class="sub-item">Difference</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithDecimals(Math.max(0, (taxPayable - estimatedTax) - Math.round(taxPayable * 0.3 * 100) / 100))}</td>
      </tr>
      <tr>
        <td class="sub-item">10% x Difference</td>
        <td></td>
        <td></td>
        <td style="text-decoration: underline; font-weight: bold;">${formatNumberWithDecimals(penaltyAmount)}</td>
      </tr>
    </table>
`;

    // Add signature section if enabled
    if (includeDirectorSignature) {
      html += `
    
    <!-- Signature Section -->
    <div style="margin-top: 50mm; text-align: right;">
      <div style="font-weight: bold; margin-bottom: 8mm; font-size: 9pt;">DIRECTOR / PERSON IN CHARGE</div>
      <div style="border-top: 1px dashed #000; width: 60mm; margin-left: auto; padding-top: 2mm;"></div>
    </div>
`;
    }

    html += `
    
    ${buildFooter()}
  </div>
  <div class="page-break"></div>
`;
    pageNumber++;
  }

  // Page: Exempt Account
  html += `
  <!-- Page ${pageNumber}: Exempt Account -->
  <div class="page-section">
    ${buildHeader(companyName, taxFileNo, basisPeriod, yearOfAssessment, refNo, coNo, businessIncomes[0]?.businessCode || '', pageNumber)}
    
    <!-- Exempt Account Table -->
    <table class="tax-table">
      <tr>
        <td colspan="4" class="section-header">Exempt Account</td>
      </tr>
      <tr>
        <td class="label">Exempt credit balance b/f</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(data.exemptAccount?.balanceBf || 0)}</td>
      </tr>
      <tr>
        <td class="sub-label">Add:</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Incentive claim</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(data.exemptAccount?.incentiveClaim || 0)}</td>
      </tr>
      <tr>
        <td class="sub-item">Exempt income</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(data.exemptAccount?.exemptIncome || 0)}</td>
      </tr>
      <tr>
        <td></td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas((data.exemptAccount?.incentiveClaim || 0) + (data.exemptAccount?.exemptIncome || 0))}</td>
      </tr>
      <tr>
        <td class="sub-label">Less:</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
      <tr>
        <td class="sub-item">Current year non pioneer loss</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(data.exemptAccount?.nonPioneerLoss || 0)}</td>
      </tr>
      <tr>
        <td class="sub-item">Exempt dividend paid / credited / distributed</td>
        <td></td>
        <td></td>
        <td>${formatNumberWithCommas(data.exemptAccount?.exemptDividendPaid || 0)}</td>
      </tr>
      <tr>
        <td class="label">Exempt credit balance c/f</td>
        <td></td>
        <td></td>
        <td class="total-row">${formatNumberWithCommas((data.exemptAccount?.balanceBf || 0) + (data.exemptAccount?.incentiveClaim || 0) + (data.exemptAccount?.exemptIncome || 0) - (data.exemptAccount?.nonPioneerLoss || 0) - (data.exemptAccount?.exemptDividendPaid || 0))}</td>
      </tr>
    </table>
    
    ${buildFooter()}
  </div>
`;

  html += `
</body>
</html>
  `;

  return html;
}

/**
 * Calculate tax brackets (Malaysian corporate tax rates)
 */
function calculateTaxBrackets(chargeableIncome) {
  const brackets = [];
  
  if (chargeableIncome <= 0) {
    return brackets;
  }

  // First RM 150,000 @ 15%
  if (chargeableIncome > 0) {
    const amount1 = Math.min(chargeableIncome, 150000);
    brackets.push({
      amount: amount1,
      rate: 15,
      tax: amount1 * 0.15,
    });
  }

  // Next RM 450,000 @ 17%
  if (chargeableIncome > 150000) {
    const amount2 = Math.min(chargeableIncome - 150000, 450000);
    brackets.push({
      amount: amount2,
      rate: 17,
      tax: amount2 * 0.17,
    });
  }

  // Remaining @ 24%
  if (chargeableIncome > 600000) {
    const amount3 = chargeableIncome - 600000;
    brackets.push({
      amount: amount3,
      rate: 24,
      tax: amount3 * 0.24,
    });
  }

  return brackets;
}

/**
 * Generate Tax Computation PDF
 */
async function generateTaxComputationPdf(taxFilingId, options = {}) {
  const { includeDirectorSignature = true } = options;
  try {
    // Get tax filing information with financials
    const taxFiling = await TaxFiling.findById(taxFilingId).lean();

    if (!taxFiling) {
      throw new Error('Tax filing not found');
    }

    // Fetch client separately to ensure all fields are available (including step1)
    const Client = require('../models/Client');
    const client = await Client.findById(taxFiling.clientId).lean();

    if (!client) {
      throw new Error('Client not found');
    }

    const step1 = client.step1 || {};
    const companyName = client.companyName || client.name || step1.companyName || '';

    // Get tax file number
    const taxFileNo = taxFiling.taxFileNumber ||
      client.taxReferenceNo ||
      step1.taxReferenceNo ||
      '';

    // Format basis period
    let basisPeriod = '';
    const financials = taxFiling.financials || {};
    const selectedAccountingPeriod = financials.selectedAccountingPeriod?.accountingPeriod;
    
    if (selectedAccountingPeriod?.startDate && selectedAccountingPeriod?.endDate) {
      const startDate = new Date(selectedAccountingPeriod.startDate);
      const endDate = new Date(selectedAccountingPeriod.endDate);
      basisPeriod = `${formatDate(startDate)} - ${formatDate(endDate)}`;
    } else if (taxFiling.basisPeriod) {
      if (taxFiling.basisPeriod.start && taxFiling.basisPeriod.end) {
        const startDate = taxFiling.basisPeriod.start instanceof Date
          ? taxFiling.basisPeriod.start
          : new Date(taxFiling.basisPeriod.start);
        const endDate = taxFiling.basisPeriod.end instanceof Date
          ? taxFiling.basisPeriod.end
          : new Date(taxFiling.basisPeriod.end);
        basisPeriod = `${formatDate(startDate)} - ${formatDate(endDate)}`;
      } else if (typeof taxFiling.basisPeriod === 'string') {
        basisPeriod = taxFiling.basisPeriod;
      }
    }

    // Fallback to accounting period
    if (!basisPeriod && taxFiling.accountingPeriod) {
      if (taxFiling.accountingPeriod.start && taxFiling.accountingPeriod.end) {
        const startDate = taxFiling.accountingPeriod.start instanceof Date
          ? taxFiling.accountingPeriod.start
          : new Date(taxFiling.accountingPeriod.start);
        const endDate = taxFiling.accountingPeriod.end instanceof Date
          ? taxFiling.accountingPeriod.end
          : new Date(taxFiling.accountingPeriod.end);
        basisPeriod = `${formatDate(startDate)} - ${formatDate(endDate)}`;
      }
    }

    const yearOfAssessment = taxFiling.taxYear || taxFiling.yearOfAssessment || new Date().getFullYear();
    // Ref No = TIN No (Tax Identification Number)
    const refNo = client.taxReferenceNo || step1.taxReferenceNo || '';
    // Co No = Business Registration No. (BRN)
    const coNo = client.companyRegistrationNumber || step1.companyRegistrationNumber || '';
    // BCode = Business Code (MSIC Code) - prefer client business code, fallback to selectedAccountingPeriod or taxFiling
    const defaultBCode = client.businessCode || step1.businessCode || selectedAccountingPeriod?.businessCode || taxFiling.branchCode || taxFiling.bCode || '';

    // Get all data sources
    const [
      computationData,
      adjustments,
      incomeStatement,
      capitalAllowance,
      dividends,
      interestIncome,
      rentalIncome,
    ] = await Promise.all([
      TaxComputationService.getTaxComputationData(taxFilingId).catch(() => null),
      TaxFilingAdjustments.findOne({ taxFilingId }).lean().catch(() => null),
      IncomeStatement.getLatestByTaxFiling(taxFilingId).catch(() => null),
      new CapitalAllowanceRepository().getCapitalAllowanceByTaxFilingId(taxFilingId).catch(() => null),
      new TaxFilingDividendsRepository().getDividendsByTaxFilingId(taxFilingId).catch(() => null),
      new InterestIncomeRepository().getInterestIncomeByTaxFilingId(taxFilingId).catch(() => null),
      new RentalIncomeRepository().getRentalIncomeByTaxFilingId(taxFilingId).catch(() => null),
    ]);

    // Get interest restriction entries from financials
    const interestRestrictionEntries = financials.interestRestrictionEntries || [];
    const interestRestrictionTotal = interestRestrictionEntries.reduce((sum, entry) => {
      if (entry.entryType === 'Interest Expense') {
        return sum + (entry.amount || 0);
      }
      if (entry.entryType === 'Monthly Interest' && entry.type === 'Interest Expenses') {
        const monthlyTotal = entry.monthlyAmounts?.reduce((s, m) => s + (Number(m.amount) || 0), 0) || 0;
        return sum + monthlyTotal;
      }
      return sum;
    }, 0);

    // Get net profit from income statement
    const netProfit = incomeStatement?.profitAndLoss?.netProfit || 
                     computationData?.businessIncome?.aggregateStatutoryIncome || 0;

    // Extract disallowable expenses from adjustments
    const disallowableExpenses = [];
    if (adjustments?.disallowableExpenses) {
      adjustments.disallowableExpenses.forEach((item) => {
        disallowableExpenses.push({
          description: item.description || '',
          source: item.section || 'P & L',
          amount: item.amount || 0,
        });
      });
    }

    // Extract allowances and deductions from adjustments
    const allowancesAndDeductions = [];
    if (adjustments?.claimOnDeduction) {
      adjustments.claimOnDeduction.forEach((item) => {
        if (item.section === '132') {
          allowancesAndDeductions.push({
            description: '132 deduction of Audit expenses',
            section: '',
            amount: item.amount || 0,
          });
        } else if (item.section === '157') {
          allowancesAndDeductions.push({
            description: '157 Deduction for expenses in relation to secretarial fee and tax filing fee',
            section: '',
            amount: item.amount || 0,
          });
        } else {
          allowancesAndDeductions.push({
            description: item.description || '',
            section: item.section || '',
            amount: item.amount || 0,
          });
        }
      });
    }

    // Build non-business income
    const nonBusinessIncome = [];
    if (dividends?.items && dividends.items.length > 0) {
      const totalDividend = dividends.items.reduce((sum, item) => sum + (Number(item.gross) || 0), 0);
      if (totalDividend > 0) {
        nonBusinessIncome.push({
          description: 'Dividend income',
          schedule: 'SCH DI',
          amount: totalDividend,
        });
      }
    }
    if (rentalIncome?.items && rentalIncome.items.length > 0) {
      const totalRental = rentalIncome.items.reduce((sum, item) => sum + (Number(item.grossRent) || 0), 0);
      if (totalRental > 0) {
        nonBusinessIncome.push({
          description: 'Rental income',
          schedule: 'HK-C16/SCH RI',
          amount: totalRental,
        });
      }
    }
    if (interestIncome?.items && interestIncome.items.length > 0) {
      const totalInterest = interestIncome.items
        .filter(item => !item.taxExempt)
        .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      if (totalInterest > 0) {
        nonBusinessIncome.push({
          description: 'Interest income',
          schedule: 'HK-C15',
          amount: totalInterest,
        });
      }
    }

    // Get business code from selected accounting period or use default
    const businessCode = selectedAccountingPeriod?.businessCode || defaultBCode;
    const businessBasisPeriod = selectedAccountingPeriod?.startDate && selectedAccountingPeriod?.endDate
      ? `${formatDate(new Date(selectedAccountingPeriod.startDate))} - ${formatDate(new Date(selectedAccountingPeriod.endDate))}`
      : basisPeriod;

    // Build business income structure
    const businessIncomes = [{
      businessCode: businessCode,
      basisPeriod: businessBasisPeriod,
      netProfit: netProfit,
      nonBusinessIncome: nonBusinessIncome,
      nonTaxableGains: [], // Would come from adjustments or income statement
      nonAllowableLosses: [], // Would come from adjustments
      interestRestriction: interestRestrictionTotal,
      disallowableExpenses: disallowableExpenses,
      allowancesAndDeductions: allowancesAndDeductions,
      adjustedIncome: computationData?.businessIncome?.aggregateStatutoryIncome || 0,
      balancingCharge: 0, // Would come from capital allowance or adjustments
      capitalAllowance: capitalAllowance || computationData?.capitalAllowance || {
        unabsorbedBf: 0,
        currentYear: 0,
        absorbed: 0,
        unabsorbedCf: 0,
      },
    }];

    // Build other statutory income
    const otherStatutoryIncome = {
      dividend: computationData?.dividendIncome || { gross: 0, directExpenses: 0, net: 0 },
      interest: {
        gross: computationData?.interestIncome?.gross || 0,
        interestAllowable: computationData?.interestIncome?.interestAllowable || 0,
        net: computationData?.interestIncome?.net || 0,
        deemedInterest: computationData?.interestIncome?.deemedInterest || 0,
        otherInterest: 0, // Would need to calculate from interest items
      },
      rental: computationData?.rentalIncome || { gross: 0, expenses: 0, net: 0 },
    };

    // Calculate tax brackets
    const taxBrackets = calculateTaxBrackets(computationData?.chargeableIncome || 0);
    const calculatedTaxPayable = taxBrackets.reduce((sum, b) => sum + b.tax, 0);

    // Get approved donations from group relief items
    const groupReliefItems = financials.groupReliefItems || [];
    const approvedDonations = {
      groupRelief: groupReliefItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
      total: groupReliefItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    };

    // Get tax reliefs (would come from form data or adjustments)
    const taxReliefs = {
      section110: 0, // Would come from form data
      section132133: 0, // Would come from form data
    };

    // Get estimated tax and actual tax paid (would come from form data)
    const estimatedTax = financials.estimatedTax || 0;
    const actualTaxPaid = financials.actualTaxPaid || 0;

    // Calculate penalty amount
    const penaltyAmount = (() => {
      if (estimatedTax > 0 && calculatedTaxPayable > estimatedTax) {
        const difference = Math.max(0, (calculatedTaxPayable - estimatedTax) - Math.round(calculatedTaxPayable * 0.3 * 100) / 100);
        return Math.round(difference * 0.1 * 100) / 100;
      }
      return 0;
    })();

    const pdfData = {
      companyName,
      taxFileNo,
      basisPeriod,
      yearOfAssessment: String(yearOfAssessment),
      refNo,
      coNo,
      businessIncomes,
      otherStatutoryIncome,
      aggregateIncome: computationData?.aggregateIncome || 0,
      totalIncome: computationData?.totalIncome || 0,
      chargeableIncome: computationData?.chargeableIncome || 0,
      taxPayable: calculatedTaxPayable,
      estimatedTax: estimatedTax,
      penalty: penaltyAmount,
      approvedDonations: approvedDonations,
      taxReliefs: taxReliefs,
      actualTaxPaid: actualTaxPaid,
      includeDirectorSignature: includeDirectorSignature,
      exemptAccount: {
        balanceBf: 0,
        incentiveClaim: 0,
        exemptIncome: 0,
        nonPioneerLoss: 0,
        exemptDividendPaid: 0,
      },
    };

    // Build HTML
    const html = buildHtml(pdfData);

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
      ],
    });

    try {
      const page = await browser.newPage();

      await page.setContent(html, {
        waitUntil: ['load', 'networkidle0'],
        timeout: 60000,
      });

      // Wait for fonts to load
      // eslint-disable-next-line no-undef
      await page.evaluateHandle(() => document.fonts.ready);
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Generate PDF
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '10mm',
          right: '10mm',
          bottom: '10mm',
          left: '10mm',
        },
        preferCSSPageSize: false,
      });

      return Buffer.isBuffer(pdfBuffer) ? pdfBuffer : Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  } catch (error) {
    logger.error('Error generating Tax Computation PDF:', error);
    throw error;
  }
}

module.exports = {
  generateTaxComputationPdf,
  buildHtml,
};
