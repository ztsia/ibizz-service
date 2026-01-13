const puppeteer = require('puppeteer');
const NotesToAccount = require('../models/NotesToAccount');
const NotesToAccountDetail = require('../models/NotesToAccountDetail');
const TaxFiling = require('../models/TaxFiling');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Format number with Malaysian locale (handles negative values)
 */
function formatNumber(value) {
  const num = Number(value || 0);
  if (isNaN(num)) return '0';

  // Handle negative numbers
  const absNum = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-MY', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absNum);

  // Return with minus sign if negative
  return num < 0 ? `-${formatted}` : formatted;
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
 * Build HTML for Notes to Account PDF matching the exact template
 */
function buildHtml(data) {
  const {
    companyName = '',
    taxFileNo = '',
    basisPeriod = '',
    yearOfAssessment = '',
    refNo = '',
    coNo = '',
    bCode = '',
    notes = [],
  } = data;

  let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page {
      size: A4;
      margin: 12mm 12mm 12mm 12mm;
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
    
    /* Table header */
    .table-header {
      display: grid;
      grid-template-columns: 10% 18% 47% 25%;
      border-bottom: 1px solid #000;
      padding: 2mm 0 1mm 0;
      margin-bottom: 2mm;
      font-weight: bold;
      font-size: 8pt;
    }
    
    .table-subheader {
      display: grid;
      grid-template-columns: 10% 18% 47% 12.5% 12.5%;
      border-bottom: 1px solid #000;
      padding-bottom: 2mm;
      margin-bottom: 3mm;
      font-weight: bold;
      font-size: 8pt;
    }
    
    .table-subheader div:nth-child(4),
    .table-subheader div:nth-child(5) {
      text-align: right;
      padding-right: 2mm;
    }
    
    /* Note section */
    .note-section {
      margin-bottom: 4mm;
      page-break-inside: avoid;
    }
    
    .note-header {
      font-weight: bold;
      font-size: 9pt;
      margin-bottom: 2mm;
    }
    
    /* Detail rows */
    .detail-rows {
      margin-bottom: 1mm;
    }
    
    .detail-row {
      display: grid;
      grid-template-columns: 10% 18% 47% 12.5% 12.5%;
      padding: 1mm 0;
      font-size: 8.5pt;
      line-height: 1.4;
    }
    
    .detail-row div:nth-child(4),
    .detail-row div:nth-child(5) {
      text-align: right;
      padding-right: 2mm;
    }
    
    /* Total row - with underlines */
    .total-row {
      display: grid;
      grid-template-columns: 10% 18% 47% 12.5% 12.5%;
      font-size: 8.5pt;
      margin-top: 1mm;
    }
    
    .total-row div:nth-child(4),
    .total-row div:nth-child(5) {
      text-align: right;
      padding-right: 2mm;
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      padding-top: 1mm;
      padding-bottom: 1mm;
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
    .note-section {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <!-- Header Information -->
  <div class="header-info">
    <div class="header-left">
      <div><strong>NAME</strong> : ${escapeHtml(companyName)}</div>
      <div><strong>TAX FILE NO.</strong> : ${escapeHtml(taxFileNo)}</div>
      <div><strong>BASIS PERIOD</strong> : ${escapeHtml(basisPeriod)}</div>
      <div><strong>YEAR OF ASSESSMENT</strong> : ${escapeHtml(yearOfAssessment)}</div>
    </div>
    <div class="header-right">
      <div><strong>SCH NTA</strong></div>
      <div><strong>REF NO.</strong> : ${escapeHtml(refNo)}</div>
      <div><strong>CO. NO.</strong> : ${escapeHtml(coNo)}</div>
      <div><strong>B/CODE</strong> : ${escapeHtml(bCode)}</div>
    </div>
  </div>
  
  <!-- Title Section -->
  <div class="title-section">
    <div class="title-row">
      <div class="page-title">NOTES TO ACCOUNTS</div>
      <div class="page-number">Page 1</div>
    </div>
  </div>
  
  <!-- Table Header -->
  <div class="table-header">
    <div>DATE</div>
    <div>PAYEE / PAYOR</div>
    <div>DESCRIPTION OF EXPENSES / INCOME</div>
    <div style="text-align: right; padding-right: 2mm;">AMOUNT DISALLOWED</div>
  </div>
  
  <div class="table-subheader">
    <div></div>
    <div></div>
    <div></div>
    <div>RM</div>
    <div>RM</div>
  </div>
  
  <!-- Notes Content -->
`;

  // Build notes
  let noteNumber = 1;

  notes.forEach((note) => {
    const noteDescription = escapeHtml(note.linkedItem?.description || 'Unknown');
    const details = note.details || [];

    html += `
  <div class="note-section">
    <!-- Note Header -->
    <div class="note-header">NOTE ${noteNumber} - ${noteDescription}</div>
    
    <!-- Detail Rows -->
    <div class="detail-rows">
`;

    // Detail rows
    details.forEach((detail) => {
      const date = formatDate(detail.date || '');
      const payee = escapeHtml(detail.payee || '');
      const description = escapeHtml(detail.description || '');
      const amount = formatNumber(detail.amount || 0);

      // Calculate disallowed amount
      const disallowedAmount = detail.s390
        ? formatNumber(Math.round((detail.amount || 0) * ((detail.absorb || 0) / 100)))
        : '';

      html += `
      <div class="detail-row">
        <div>${date}</div>
        <div>${payee}</div>
        <div>${description}</div>
        <div>${amount}</div>
        <div>${disallowedAmount}</div>
      </div>
`;
    });

    html += `
    </div>
`;

    // Note total row
    const totalAmount = formatNumber(note.totalAmount || 0);
    const totalDisallowed = formatNumber(Math.round(note.totalS390 || 0));

    html += `
    <!-- Total Row -->
    <div class="total-row">
      <div></div>
      <div></div>
      <div></div>
      <div>${totalAmount}</div>
      <div>${totalDisallowed}</div>
    </div>
  </div>
`;

    noteNumber++;
  });

  html += `
  
  <!-- Footer -->
  <div class="footer-watermark">IBIZZTAX AI AGENT IBIZZAI</div>
</body>
</html>
  `;

  return html;
}

/**
 * Generate Notes to Account PDF
 */
async function generateNotesToAccountPdf(taxFilingId) {
  try {
    // Get tax filing information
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
    if (taxFiling.basisPeriod) {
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
    // BCode = Business Code (MSIC Code)
    const bCode = client.businessCode || step1.businessCode || '';

    // Get all Notes to Account
    const notesToAccount = await NotesToAccount.find({ taxFilingId })
      .sort({ sequence: 1 })
      .lean();

    // Get all details for each note
    const notesWithDetails = await Promise.all(
      notesToAccount.map(async (note) => {
        const details = await NotesToAccountDetail.find({
          parentId: note._id,
        })
          .sort({ sequence: 1 })
          .lean();

        return {
          ...note,
          details,
        };
      })
    );

    const pdfData = {
      companyName,
      taxFileNo,
      basisPeriod,
      yearOfAssessment: String(yearOfAssessment),
      refNo,
      coNo,
      bCode,
      notes: notesWithDetails,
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
          top: '12mm',
          right: '12mm',
          bottom: '12mm',
          left: '12mm',
        },
        preferCSSPageSize: false,
      });

      return Buffer.isBuffer(pdfBuffer) ? pdfBuffer : Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  } catch (error) {
    logger.error('Error generating Notes to Account PDF:', error);
    throw error;
  }
}

module.exports = {
  generateNotesToAccountPdf,
  buildHtml,
};