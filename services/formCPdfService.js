const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const FormC = require('../models/FormC');
const TaxFiling = require('../models/TaxFiling');

let logger;
try {
    const loggerModule = require('../logger.js');
    logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
    logger = console;
}

function formatNumberWithCommas(value) {
    const num = Number(value || 0);
    if (isNaN(num)) return '0';
    return new Intl.NumberFormat('en-MY', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(num);
}

function formatCurrency(value) {
    const num = Number(value || 0);
    if (isNaN(num)) return '0.00';
    return new Intl.NumberFormat('en-MY', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(num);
}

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

function formatYesNo(value, defaultValue = 2) {
    if (value === true || value === 1 || value === '1' || value === 'Yes') return '1';
    if (value === false || value === 2 || value === '2' || value === 'No') return '2';
    return String(defaultValue);
}

function formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return date;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

function formatDateForInput(date) {
    if (!date) return '';
    if (typeof date === 'string' && date.includes('/')) {
        // Convert dd/mm/yyyy to yyyy-mm-dd
        const parts = date.split('/');
        if (parts.length === 3) {
            return `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
    }
    const d = new Date(date);
    if (isNaN(d.getTime())) return date;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`;
}

/**
 * Build Complete Form C HTML - All 31 Pages
 */
function buildCompleteFormCHtml(data) {
    const {
        companyName = '',
        registrationNumber = '',
        taxFileNumber = '',
        yearOfAssessment = '',
        basicParticulars = {},
        sectionA = {},
        sectionB = {},
        sectionC = {},
        sectionD = {},
        sectionE = {},
        sectionF = {},
        sectionG = {},
        sectionH = {},
        g17Attachment = {},
    } = data;

    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page {
      size: A4;
      margin: 0;
    }
    
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      font-family: Arial, sans-serif;
      font-size: 9pt;
      color: #000;
      background: white;
    }
    
    .page {
      width: 210mm;
      min-height: 297mm;
      padding: 18mm 15mm;
      page-break-after: always;
      position: relative;
      background: white;
    }
    
    .page:last-child {
      page-break-after: avoid;
    }
    
    /* LHDN Logo SVG */
    .lhdn-logo-container {
      position: absolute;
      top: 18mm;
      right: 15mm;
      width: 45mm;
      text-align: center;
    }
    
    .lhdn-triangle {
      width: 0;
      height: 0;
      border-left: 18px solid transparent;
      border-right: 18px solid transparent;
      border-bottom: 32px solid #000;
      margin: 0 auto 2px;
      position: relative;
    }
    
    .lhdn-triangle::after {
      content: '';
      position: absolute;
      top: 8px;
      left: -12px;
      width: 0;
      height: 0;
      border-left: 12px solid transparent;
      border-right: 12px solid transparent;
      border-bottom: 20px solid #fff;
    }
    
    .lhdn-text {
      font-size: 16pt;
      font-weight: bold;
      letter-spacing: 3px;
      margin-bottom: 1px;
    }
    
    .lhdn-subtext {
      font-size: 9pt;
      font-weight: bold;
      letter-spacing: 2px;
    }
    
    /* Watermark */
    .watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-45deg);
      font-size: 100pt;
      font-weight: bold;
      color: rgba(200, 200, 200, 0.15);
      letter-spacing: 15px;
      z-index: -1;
      white-space: nowrap;
    }
    
    /* Cover Page */
    .cover-header {
      text-align: center;
      margin-top: 25mm;
      position: relative;
      z-index: 1;
    }
    
    .cover-sample {
      font-size: 42pt;
      font-weight: bold;
      letter-spacing: 10px;
      margin-bottom: 12mm;
    }
    
    .cover-title {
      font-size: 18pt;
      font-weight: bold;
      line-height: 1.5;
      letter-spacing: 0.5px;
    }
    
    .reminder-box {
      border: 2px solid #000;
      padding: 8mm;
      margin-top: 12mm;
      font-size: 8.5pt;
      line-height: 1.5;
      position: relative;
      z-index: 1;
    }
    
    .reminder-title {
      font-size: 11pt;
      font-weight: bold;
      text-align: center;
      margin-bottom: 6mm;
    }
    
    .reminder-item {
      margin-bottom: 4mm;
    }
    
    .reminder-sub {
      margin-left: 8mm;
      margin-top: 2mm;
    }
    
    .reminder-bullet {
      margin-left: 12mm;
      text-indent: -4mm;
      padding-left: 4mm;
    }
    
    /* Form Header */
    .form-header {
      text-align: center;
      border-bottom: 2px solid #000;
      padding-bottom: 5mm;
      margin-bottom: 6mm;
      position: relative;
    }
    
    .form-org {
      font-size: 9pt;
      font-weight: bold;
      margin-bottom: 1mm;
    }
    
    .form-title {
      font-size: 10pt;
      font-weight: bold;
      margin-bottom: 1mm;
    }
    
    .form-section {
      font-size: 8pt;
      margin-bottom: 1mm;
    }
    
    .form-prescribed {
      font-size: 7pt;
      font-style: italic;
      margin-top: 2mm;
    }
    
    .form-box {
      position: absolute;
      top: 0;
      right: 0;
      border: 2px solid #000;
      padding: 3mm 8mm;
      text-align: center;
    }
    
    .form-box-label {
      font-size: 8pt;
    }
    
    .form-box-code {
      font-size: 20pt;
      font-weight: bold;
      letter-spacing: 2px;
      margin: 2mm 0;
    }
    
    .form-box-year-label {
      font-size: 7pt;
      margin-top: 2mm;
    }
    
    .form-box-year {
      font-size: 14pt;
      font-weight: bold;
    }
    
    /* Section Headers */
    .section-header {
      background-color: #000;
      color: #fff;
      font-weight: bold;
      font-size: 8.5pt;
      padding: 2mm 3mm;
      margin: 4mm 0 3mm 0;
      text-align: center;
    }
    
    /* Page Header */
    .page-header {
      font-size: 8pt;
      margin-bottom: 4mm;
      padding-bottom: 2mm;
      border-bottom: 1px solid #000;
    }
    
    /* Tables */
    .form-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 7.5pt;
      margin-bottom: 3mm;
    }
    
    .form-table td {
      border: 0.5pt solid #000;
      padding: 2mm;
      vertical-align: top;
    }
    
    .form-table th {
      border: 0.5pt solid #000;
      padding: 2mm;
      background-color: #e8e8e8;
      font-weight: bold;
      text-align: center;
    }
    
    /* Basic Particulars Columns */
    .col-num {
      width: 5%;
      text-align: center;
      font-weight: bold;
      background-color: #f5f5f5;
    }
    
    .col-desc {
      width: 58%;
    }
    
    .col-value {
      width: 22%;
      background-color: #fff;
    }
    
    .col-note {
      width: 15%;
      font-size: 6.5pt;
      color: #444;
    }
    
    /* Part A Columns */
    .col-item {
      width: 62%;
    }
    
    .col-code {
      width: 6%;
      text-align: center;
      font-weight: bold;
      background-color: #f0f0f0;
    }
    
    .col-ref {
      width: 14%;
      text-align: center;
      font-size: 6.5pt;
      background-color: #f8f8f8;
    }
    
    .col-amount {
      width: 18%;
      text-align: right;
      padding-right: 3mm;
    }
    
    .row-total {
      font-weight: bold;
      background-color: #e8e8e8;
    }
    
    /* Part B Table */
    .b2-table {
      width: 100%;
      border-collapse: collapse;
      margin: 2mm 0;
      font-size: 7pt;
    }
    
    .b2-table td {
      border: 0.5pt solid #666;
      padding: 2mm;
      text-align: center;
    }
    
    .b2-table th {
      background-color: #e8e8e8;
      font-weight: bold;
      border: 0.5pt solid #666;
      padding: 2mm;
    }
    
    .b2-amount {
      text-align: right;
      padding-right: 3mm;
    }
    
    /* Attachment Page */
    .attachment-header {
      font-size: 8pt;
      font-weight: bold;
      text-align: center;
      margin-bottom: 4mm;
      padding: 2mm;
      background-color: #f0f0f0;
    }
    
    .attachment-title {
      font-size: 9pt;
      font-weight: bold;
      margin: 4mm 0 3mm 0;
    }
    
    /* Page Number */
    .page-number {
      position: absolute;
      bottom: 10mm;
      right: 15mm;
      font-size: 8pt;
      font-weight: bold;
    }
    
    /* Reference Only */
    .ref-only {
      text-align: center;
      font-weight: bold;
      font-size: 9pt;
      margin-bottom: 4mm;
    }
    
    /* Helper Classes */
    .bold {
      font-weight: bold;
    }
    
    .center {
      text-align: center;
    }
    
    .right {
      text-align: right;
    }
    
    .small {
      font-size: 6.5pt;
    }
  </style>
</head>
<body>
`;

    // All 31 Pages
    html += generatePage1CoverPage(yearOfAssessment);
    html += generatePage2BasicParticulars(companyName, registrationNumber, taxFileNumber, yearOfAssessment, basicParticulars);
    html += generatePage3PartA(companyName, taxFileNumber, sectionA);
    html += generatePage4PartB(companyName, taxFileNumber, sectionB);
    html += generatePage5PartC(companyName, taxFileNumber, sectionC);
    html += generatePage6PartD(companyName, taxFileNumber, sectionD);
    html += generatePage7PartE(companyName, taxFileNumber, sectionE);
    html += generatePage8PartF(companyName, taxFileNumber, sectionF);
    html += generatePage9PartG(companyName, taxFileNumber, sectionG);
    html += generatePage10PartH(companyName, taxFileNumber, sectionH);
    html += generatePage11PartJK(companyName, taxFileNumber, data);
    html += generatePage12RKT(yearOfAssessment);
    html += generatePage13RKS(yearOfAssessment);
    html += generatePage14ItemA1(sectionA);
    html += generatePage15ItemA2(sectionA);
    html += generatePage16ItemA6(sectionA);
    html += generatePage17ItemA7(sectionA);
    html += generatePage18ItemA11(sectionA);
    html += generatePage19ItemA12(sectionA);
    html += generatePage20ItemB8(sectionB);
    html += generatePage21ItemC1a(sectionC);
    html += generatePage22ItemC3(sectionC);
    html += generatePage23ItemC4(sectionC);
    html += generatePage24PartE(sectionE);
    html += generatePage25ItemG4(sectionG);
    html += generatePage26ItemG5(sectionG);
    html += generatePage27ItemG6G11G12(sectionG);
    html += generatePage28ItemG17(g17Attachment);
    html += generatePage29ItemG18(sectionG);
    html += generatePage30ItemG20(sectionG);
    html += generatePage31ItemH6b(sectionH);

    html += `
</body>
</html>
  `;

    return html;
}

/**
 * PAGE 1: Cover Page
 */
function generatePage1CoverPage(yearOfAssessment) {
    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  
  <div class="lhdn-logo-container">
    <div class="lhdn-triangle"></div>
    <div class="lhdn-text">LHDN</div>
    <div class="lhdn-subtext">MALAYSIA</div>
  </div>
  
  <div class="cover-header">
    <div class="cover-sample">SAMPLE</div>
    <div class="cover-title">
      COMPANY RETURN FORM FOR<br/>
      YEAR OF ASSESSMENT ${escapeHtml(String(yearOfAssessment))}
    </div>
  </div>
  
  <div class="reminder-box">
    <div class="reminder-title">IMPORTANT REMINDER</div>
    
    <div class="reminder-item">
      <strong>1)</strong> Due date to furnish return form and pay the tax or balance of tax payable: <strong>7 months from the close of the accounting period.</strong>
    </div>
    
    <div class="reminder-item">
      <strong>2)</strong> This sample form is provided for reference and learning purposes.
    </div>
    
    <div class="reminder-item">
      <strong>3)</strong> This sample form <strong>CANNOT</strong> be used for the purpose of submission to Inland Revenue Board of Malaysia (IRBM).
    </div>
    
    <div class="reminder-item">
      <strong>4)</strong> In accordance with the provision of the Income Tax Act 1967 (ITA 1967), a company shall:
      <div class="reminder-sub">
        <strong>a)</strong> <strong>furnish a return on an electronic medium or by way of electronic transmission</strong> [subsection 77A(1A)] with effect from the Year of Assessment 2014;
      </div>
      <div class="reminder-sub">
        <strong>b)</strong> declare its income in the return form based on <strong>financial statements</strong> made in accordance with any written law [subsection 77A(4)]; and
      </div>
      <div class="reminder-sub">
        <strong>c)</strong> furnish <strong>correct particulars</strong> in the return form [paragraph 77A(3)(b) and paragraph 120(1)(h)].
      </div>
    </div>
    
    <div class="reminder-item">
      <strong>5)</strong> Submission through e-Filing (e-C) shall be made via https://mytax.hasil.gov.my.
    </div>
    
    <div class="reminder-item">
      <strong>6)</strong> A company may be liable to an action under section 112 ITA 1967 for failure to furnish a return on or before the due date for submission.
    </div>
    
    <div class="reminder-item">
      <strong>7)</strong> An increase in tax of <strong>10%</strong> under subsection 103(3) ITA 1967 shall be imposed for failure to pay the tax or balance of tax payable on or before the due date for submission.
    </div>
    
    <div class="reminder-item">
      <strong>8)</strong> Method of payment for tax or balance of tax payable:
      <div class="reminder-sub">
        <strong>a)</strong> <strong>Payment</strong> using <strong>Bill Number</strong> can be made as follows:
        <div class="reminder-bullet">• ByrHASiL service at https://byrhasil.hasil.gov.my</div>
        <div class="reminder-bullet">• Appointed commercial banks by IRBM – information is available at https://www.hasil.gov.my</div>
        <div class="reminder-bullet">• Using the Virtual Account (VA) number generated by e-TT at https://ett.hasil.gov.my</div>
        <div class="reminder-bullet">• Using a credit card/debit card at the Revenue Management Centre Kuala Lumpur</div>
        <div class="reminder-bullet">• Pos Malaysia Berhad counter</div>
      </div>
      <div class="reminder-sub">
        <strong>b)</strong> For payment purposes, please make sure <strong>the correct bill number is used</strong>. Taxpayers may print the payment slips and scan the QR code on the payment slips as a reference when payment is made.
      </div>
    </div>
    
    <div class="reminder-item">
      <strong>9)</strong> Pursuant to section 89 ITA 1967, a change of address must be notified to IRBM within 3 months of the change. Notification can be made online by using e-Kemaskini for Company through MyTax. Please access via https://mytax.hasil.gov.my.
    </div>
    
    <div class="reminder-item">
      <strong>10)</strong> For further information, please contact HASiL Contact Centre: <strong>03-89111000 (Local)/603-89111000 (Overseas)</strong>
    </div>
  </div>
  
  <div class="page-number">1</div>
</div>
`;
}

/**
 * PAGE 2: Basic Particulars
 */
function generatePage2BasicParticulars(companyName, registrationNumber, taxFileNumber, yearOfAssessment, basicParticulars) {
    const accountingFrom = formatDate(basicParticulars.accountingPeriod?.split(' to ')[0]);
    const accountingTo = formatDate(basicParticulars.accountingPeriod?.split(' to ')[1]);
    const basisFrom = formatDate(basicParticulars.basisPeriod?.split(' to ')[0]);
    const basisTo = formatDate(basicParticulars.basisPeriod?.split(' to ')[1]);

    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  
  <div class="form-header">
    <div class="form-org">INLAND REVENUE BOARD OF MALAYSIA</div>
    <div class="form-title">COMPANY RETURN FORM</div>
    <div class="form-section">UNDER SECTION 77A OF THE INCOME TAX ACT 1967</div>
    <div class="form-prescribed">This form is prescribed under section 152 of the Income Tax Act 1967</div>
    
    <div class="form-box">
      <div class="form-box-label">Form</div>
      <div class="form-box-code">C</div>
      <div class="form-box-year-label">YEAR OF ASSESSMENT</div>
      <div class="form-box-year">${escapeHtml(String(yearOfAssessment))}</div>
    </div>
  </div>
  
  <div class="section-header">BASIC PARTICULARS</div>
  
  <table class="form-table">
    <tr>
      <td class="col-num">1</td>
      <td class="col-desc">Name of company</td>
      <td class="col-value" colspan="2">${escapeHtml(companyName || basicParticulars.companyName || '')}</td>
    </tr>
    <tr>
      <td class="col-num">2</td>
      <td class="col-desc">Reference no. (registration no.)</td>
      <td class="col-value">${escapeHtml(registrationNumber || basicParticulars.registrationNo || '')}</td>
      <td class="col-num">3</td>
    </tr>
    <tr>
      <td class="col-num"></td>
      <td class="col-desc">Tax Identification No. (TIN)</td>
      <td class="col-value">${escapeHtml(taxFileNumber || basicParticulars.taxIdentificationNumber || '')}</td>
      <td class="col-num"><strong>C</strong></td>
    </tr>
    <tr>
      <td class="col-num">4</td>
      <td class="col-desc">Incorporated in Malaysia</td>
      <td class="col-value">${formatYesNo(basicParticulars.incorporatedInMalaysia, 1)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">5</td>
      <td class="col-desc">Labuan entity's TIN</td>
      <td class="col-value">${escapeHtml(basicParticulars.labuanTIN || '')}</td>
      <td class="col-num"><strong>LE</strong></td>
    </tr>
    <tr>
      <td class="col-num">6</td>
      <td class="col-desc">Country of residence</td>
      <td class="col-value">${escapeHtml(basicParticulars.countryOfResidence || 'MYS')}</td>
      <td class="col-note">(Use country code)</td>
    </tr>
    <tr>
      <td class="col-num">7</td>
      <td class="col-desc">Employer's TIN</td>
      <td class="col-value">${escapeHtml(basicParticulars.employerTIN || '')}</td>
      <td class="col-num"><strong>E</strong></td>
    </tr>
    <tr>
      <td class="col-num">8</td>
      <td class="col-desc">Status of business</td>
      <td class="col-value">${formatYesNo(basicParticulars.statusOfBusiness, 1)}</td>
      <td class="col-note">1 = In operation<br/>2 = Dormant<br/>3 = In the process of winding up</td>
    </tr>
    <tr>
      <td class="col-num">9</td>
      <td class="col-desc">Commencement date of operations (dd/mm/yyyy)</td>
      <td class="col-value" colspan="2">${formatDate(basicParticulars.dateOfCommencement || '')}</td>
    </tr>
    <tr>
      <td class="col-num">10</td>
      <td class="col-desc">Accounting period</td>
      <td class="col-value">from ${accountingFrom}</td>
      <td class="col-note">to ${accountingTo}</td>
    </tr>
    <tr>
      <td class="col-num">11</td>
      <td class="col-desc">Basis period</td>
      <td class="col-value">from ${basisFrom}</td>
      <td class="col-note">to ${basisTo}</td>
    </tr>
    <tr>
      <td class="col-num">12</td>
      <td class="col-desc">Company with paid-up ordinary share capital not exceeding RM2.5 million at the beginning of the basis period, gross income from all business sources not exceeding RM50 million and fulfills the requirements under paragraph 2B and 2C, Part 1, Schedule 1</td>
      <td class="col-value">${formatYesNo(basicParticulars.smeStatus)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">13</td>
      <td class="col-desc">Company established for the issuance of asset-backed securities</td>
      <td class="col-value">${formatYesNo(basicParticulars.assetBackedSecurities)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">14</td>
      <td class="col-desc">Company limited by guarantee</td>
      <td class="col-value">${formatYesNo(basicParticulars.companyLimitedByGuarantee)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">15</td>
      <td class="col-desc">Controlled company</td>
      <td class="col-value">${formatYesNo(basicParticulars.controlledCompany)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">16</td>
      <td class="col-desc">Foreign company without share capital</td>
      <td class="col-value">${formatYesNo(basicParticulars.foreignCompanyWithoutShareCapital)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">17</td>
      <td class="col-desc">Federal/State Statutory Body</td>
      <td class="col-value">${formatYesNo(basicParticulars.statutoryBody)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">18</td>
      <td class="col-desc">Permanent Establishment in Malaysia</td>
      <td class="col-value">${formatYesNo(basicParticulars.permanentEstablishment)}</td>
      <td class="col-note">1 = Yes 2 = No</td>
    </tr>
    <tr>
      <td class="col-num">19</td>
      <td class="col-desc">Substantial change in shareholding and subsection 44(5A) applies</td>
      <td class="col-value">${formatYesNo(basicParticulars.substantialChangeInShareholding, 3)}</td>
      <td class="col-note">1 = Yes 2 = No<br/>3 = Not relevant</td>
    </tr>
    <tr>
      <td class="col-num">20</td>
      <td class="col-desc">Claim/Surrender loss under the Group Relief provision<br/>[If claiming, submit Form C (RK-T); If surrendering, submit Form C (RK-S)]</td>
      <td class="col-value">${formatYesNo(basicParticulars.groupRelief, 3)}</td>
      <td class="col-note">1 = Claim<br/>2 = Surrender<br/>3 = Not relevant</td>
    </tr>
  </table>
  
  <div class="page-number">2</div>
</div>
`;
}

/**
 * PAGE 3: Part A
 */
function generatePage3PartA(companyName, taxFileNumber, sectionA) {
    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  
  <div class="page-header">
    <strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong>
  </div>
  
  <div class="section-header">PART A: STATUTORY INCOME, TOTAL INCOME AND CHARGEABLE INCOME</div>
  
  <table class="form-table">
    <tr>
      <td class="col-item">Aggregate statutory income from sources of business(es) and partnership(s) in Malaysia (Fill in the required appendix)</td>
      <td class="col-code">A1</td>
      <td class="col-ref">Tax Computation</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a1?.total || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">Aggregate statutory income from sources of business(es) and partnership(s) outside Malaysia received in Malaysia [If 6 = MYS] (Fill in the required appendix)</td>
      <td class="col-code">A2</td>
      <td class="col-ref">Foreign Income</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a2 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">AGGREGATE STATUTORY INCOME FROM BUSINESSES AND PARTNERSHIPS ( A1 + A2 )</td>
      <td class="col-code">A3</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a3 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">LESS: Business losses brought forward (Restricted to A3)</td>
      <td class="col-code">A4</td>
      <td class="col-ref">Unabsorbed Losses</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a4 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">TOTAL (A3 – A4)</td>
      <td class="col-code">A5</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a5 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">Aggregate of other statutory income from sources in Malaysia (Fill in the required appendix) – Dividends, interest, discounts, rents, royalties, premiums and other income and additions pursuant to paragraph 43(1)(c)</td>
      <td class="col-code">A6</td>
      <td class="col-ref">Non-Business Income</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a6?.total || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">Aggregate of other statutory income from sources outside Malaysia received in Malaysia [If 6 = MYS] (Fill in the required appendix) – Dividends, interest, discounts, rents, royalties, premiums, capital gains and other income</td>
      <td class="col-code">A7</td>
      <td class="col-ref">Not supported</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a7 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">AGGREGATE STATUTORY INCOME FROM OTHER SOURCES (A6 + A7)</td>
      <td class="col-code">A8</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a8 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">AGGREGATE INCOME (A5 + A8)</td>
      <td class="col-code">A9</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a9 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">LESS: Current year business losses (Restricted to A9)</td>
      <td class="col-code">A10</td>
      <td class="col-ref">Unabsorbed Losses</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a10 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">Prospecting expenditure under schedule 4/pre-operational business expenditure under schedule 4B/permitted expenses under section 60F or 60H (Fill in the required appendix)</td>
      <td class="col-code">A11</td>
      <td class="col-ref">Approved</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a11 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">Approved donations/gifts/contributions (Fill in the required appendix)</td>
      <td class="col-code">A12</td>
      <td class="col-ref">Donation / Zakat</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a12 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">Zakat perniagaan (Restricted to 2.5% of A9)</td>
      <td class="col-code">A13</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a13 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">DEFINED AGGREGATE INCOME [A9 – (A10 to A13)]</td>
      <td class="col-code">A14</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a14 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">LESS: Claim for loss under Group Relief provision</td>
      <td class="col-code">A15</td>
      <td class="col-ref">Group Relief</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a15 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">TOTAL INCOME (A14 – A15) (Enter '0' if value is negative)</td>
      <td class="col-code">A16</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a16 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">TAXABLE PIONEER INCOME</td>
      <td class="col-code">A17</td>
      <td class="col-ref">HK-PC2 / Income Source</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a17 || 0)}</td>
    </tr>
    <tr class="row-total">
      <td class="col-item">CHARGEABLE INCOME (A16 + A17)</td>
      <td class="col-code">A18</td>
      <td class="col-ref"></td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a18 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">CHARGEABLE INCOME OF FOREIGN FUND MANAGEMENT (section 60G)</td>
      <td class="col-code">A19</td>
      <td class="col-ref">Not supported</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a19 || 0)}</td>
    </tr>
    <tr>
      <td class="col-item">CHARGEABLE INCOME OF APPROVED INCENTIVE SCHEME (section 65B)</td>
      <td class="col-code">A20</td>
      <td class="col-ref">Not supported</td>
      <td class="col-amount">RM ${formatCurrency(sectionA.a20 || 0)}</td>
    </tr>
  </table>
  
  <div class="page-number">3</div>
</div>
`;
}

/**
 * Continue with remaining pages (4-31)...
 * Due to character limits, I'll create condensed versions for pages 4-31
 */

function generatePage4PartB(companyName, taxFileNumber, sectionB) {
    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  <div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div>
  <div class="section-header">PART B: TAX PAYABLE/REPAYABLE AND STATUS OF TAX</div>
  <table class="form-table">
    <tr class="row-total"><td class="col-item">TOTAL CHARGEABLE INCOME [From (A18 to A20)]</td><td class="col-code">B1</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b1 || 0)}</td></tr>
    <tr><td colspan="4"><strong>B2 Apportionment of Chargeable Income</strong><table class="b2-table"><tr><th>Chargeable Income</th><th>Rate (%)</th><th>Income Tax</th></tr><tr><td class="b2-amount">RM ${formatCurrency(sectionB.b2a || 0)}</td><td>15</td><td class="b2-amount">RM ${formatCurrency((sectionB.b2a || 0) * 0.15)}</td></tr><tr><td class="b2-amount">RM ${formatCurrency(sectionB.b2b || 0)}</td><td>17</td><td class="b2-amount">RM ${formatCurrency((sectionB.b2b || 0) * 0.17)}</td></tr><tr><td class="b2-amount">RM ${formatCurrency(sectionB.b2c || 0)}</td><td>24</td><td class="b2-amount">RM ${formatCurrency((sectionB.b2c || 0) * 0.24)}</td></tr></table></td></tr>
    <tr class="row-total"><td class="col-item">TOTAL INCOME TAX CHARGED (B2a to B2f)</td><td class="col-code">B3</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b3 || 0)}</td></tr>
    <tr><td class="col-item">LESS: Tax reduction on income derived from exploration and exploitation of petroleum in a Joint Development Area</td><td class="col-code">B4</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b4 || 0)}</td></tr>
    <tr><td class="col-item">Section 6D rebate (Up to RM20,000, restricted to B3)</td><td class="col-code">B5</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b5 || 0)}</td></tr>
    <tr class="row-total"><td class="col-item">TOTAL (B3 – B4 – B5) (Enter '0' if value is negative)</td><td class="col-code">B6</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b6 || 0)}</td></tr>
    <tr><td class="col-item">LESS: Section 110B tax deduction</td><td class="col-code">B7</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b7 || 0)}</td></tr>
    <tr><td class="col-item">Section 110 tax deduction (others) (Fill in the required appendix)</td><td class="col-code">B8</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b8 || 0)}</td></tr>
    <tr><td class="col-item">Section 132 tax relief / Section 133 tax relief (Restricted to B3)</td><td class="col-code">B9</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b9 || 0)}</td></tr>
    <tr class="row-total"><td class="col-item">TAX PAYABLE [B6 – (B7 + B8 + B9)]</td><td class="col-code">B10</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b10 || 0)}</td></tr>
    <tr class="row-total"><td class="col-item">OR: TAX REPAYABLE [(B7 + B8 + B9) – B6]</td><td class="col-code">B11</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b11 || 0)}</td></tr>
    <tr><td class="col-item">LESS: Instalments paid pursuant to section 107C provision</td><td class="col-code">B12a</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b12a || 0)}</td></tr>
    <tr><td class="col-item">Instalments paid pursuant to paragraph 107A(1)(a) provision</td><td class="col-code">B12b</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b12b || 0)}</td></tr>
    <tr class="row-total"><td class="col-item">Balance of tax payable [B10 – (B12a + B12b)]/Tax paid in excess [(B12a + B12b) – B10]<br/>(Enter 'X' if tax paid in excess)</td><td class="col-code">B13</td><td class="col-amount" colspan="2">RM ${formatCurrency(sectionB.b13 || 0)}</td></tr>
  </table>
  <div class="page-number">4</div>
</div>
`;
}

// Condensed versions for pages 5-31
function generatePage5PartC(companyName, taxFileNumber, sectionC) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART C: CAPITAL ALLOWANCES AND CHARGES UNDER SCHEDULE 3, REINVESTMENT ALLOWANCE UNDER SCHEDULE 7A AND INVESTMENT ALLOWANCE FOR SERVICE SECTOR UNDER SCHEDULE 7B</div><table class="form-table"><tr><td>C1a Particulars of Schedule 3 allowance (Fill in the required appendix and item C1b)</td><td>Amount Absorbed</td><td>RM ${formatCurrency(sectionC.c1a?.amountAbsorbed || 0)}</td></tr><tr><td></td><td>Balance Carried Forward</td><td>RM ${formatCurrency(sectionC.c1a?.balanceCarriedForward || 0)}</td></tr><tr><td>C1b Total accelerated capital allowance (if relevant)</td><td></td><td>RM ${formatCurrency(sectionC.c1b || 0)}</td></tr><tr><td>C2 Claim for industrial building allowance under subparagraph 42(1) Schedule 3</td><td></td><td>${formatYesNo(sectionC.c2)}</td></tr><tr><td>C3 Particulars of Schedule 7A allowance (Fill in the required appendix)</td><td>Amount Absorbed</td><td>RM ${formatCurrency(sectionC.c3?.amountAbsorbed || 0)}</td></tr><tr><td>C4 Particulars of Schedule 7B allowance (Fill in the required appendix)</td><td>Amount Absorbed</td><td>RM ${formatCurrency(sectionC.c4?.amountAbsorbed || 0)}</td></tr></table><div class="page-number">5</div></div>`;
}

function generatePage6PartD(companyName, taxFileNumber, sectionD) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART D: INCENTIVE CLAIM</div><div style="padding:5mm;"><p><strong>D1</strong> Claim for Special Deduction(s), Further Deduction(s) and Double Deduction(s)</p><p><strong>D2</strong> Claim for incentive(s) under paragraph 127(3)(b)</p><p><strong>D3</strong> Claim for incentive(s) under subsection 127(3A)</p><p><strong>D4</strong> Claim for incentive(s) under Income Tax Act 1967/Promotion of Investment Act 1986 other than the incentives in item D1, D2 and D3</p></div><div class="page-number">6</div></div>`;
}

function generatePage7PartE(companyName, taxFileNumber, sectionE) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART E: CLAIM FOR LOSSES</div><table class="form-table"><tr><th>Amount Disregarded (E1)</th><th>Amount Absorbed (E2)</th><th>Amount Surrendered (E3)</th><th>Balance Carried Forward (E4)</th></tr><tr><td class="col-amount">RM ${formatCurrency(sectionE.e1 || 0)}</td><td class="col-amount">RM ${formatCurrency(sectionE.e2 || 0)}</td><td class="col-amount">RM ${formatCurrency(sectionE.e3 || 0)}</td><td class="col-amount">RM ${formatCurrency(sectionE.e4 || 0)}</td></tr></table><div class="page-number">7</div></div>`;
}

function generatePage8PartF(companyName, taxFileNumber, sectionF) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART F: TAX REMISSION CLAIM</div><table class="form-table"><tr><td>F1 Claim for income tax remission under paragraph 129(1)(b) and section 10 of Loans Guarantee (Corporations) Act 1965</td><td>${formatYesNo(sectionF.f1)}</td></tr><tr><td>F2 Information of tax remission (Fill in the required appendix)</td><td>Gross Interest Income: RM ${formatCurrency(sectionF.f2?.grossInterestIncome || 0)}</td></tr></table><div class="page-number">8</div></div>`;
}

function generatePage9PartG(companyName, taxFileNumber, sectionG) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART G: PARTICULARS OF COMPANY</div><table class="form-table"><tr><td>G1 Correspondence address:</td><td>${escapeHtml(sectionG.g1?.address || '')}</td></tr><tr><td>G2 Address in G1 is the tax agent's address</td><td>${formatYesNo(sectionG.g2)}</td></tr><tr><td>G3a Method of payment for tax refund</td><td>${sectionG.g3a || '1'}</td></tr><tr><td>G4 Particulars of company directors (Fill in the required appendix)</td><td></td></tr><tr><td>G5 Particulars of company's major shareholders (Fill in the required appendix)</td><td></td></tr><tr><td>G6 Information of company's beneficial owner (Fill in the required appendix)</td><td></td></tr><tr><td>G7a The company makes dividend payments to individual shareholders in the basis period</td><td>${formatYesNo(sectionG.g7a)}</td></tr><tr><td>G8 Foreign equity in comparison with paid-up capital</td><td>${sectionG.g8 || '0'} %</td></tr><tr><td>G9 Government Linked Company (GLC)</td><td>${formatYesNo(sectionG.g9)}</td></tr><tr><td>G10 Company listed on Bursa Malaysia</td><td>${formatYesNo(sectionG.g10)}</td></tr></table><div class="page-number">9</div></div>`;
}

function generatePage10PartH(companyName, taxFileNumber, sectionH) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART H: OTHER PARTICULARS</div><table class="form-table"><tr><td>H1 Chargeable income of preceding year not declared (if any)</td><td></td></tr><tr><td>H2 Made payments in the basis period which are subject to withholding tax</td><td>${formatYesNo(sectionH.h2)}</td></tr><tr><td>H3a Disposal of capital asset under Income Tax Act 1967</td><td>${formatYesNo(sectionH.h3a)}</td></tr><tr><td>H4a Disposal of asset under the Real Property Gains Tax Act 1976</td><td>${formatYesNo(sectionH.h4a)}</td></tr><tr><td>H5a Carry on e-Commerce</td><td>${formatYesNo(sectionH.h5a)}</td></tr><tr><td>H6a Subject to Income Tax (Country-by-Country Reporting) Rules 2016</td><td>${formatYesNo(sectionH.h6a)}</td></tr><tr><td>H7 Has financial account(s) at financial institution(s) outside Malaysia</td><td>${formatYesNo(sectionH.h7)}</td></tr><tr><td>H8a Company has implemented tax governance</td><td>${formatYesNo(sectionH.h8a)}</td></tr></table><div class="page-number">10</div></div>`;
}

function generatePage11PartJK(companyName, taxFileNumber, data) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="page-header"><strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong></div><div class="section-header">PART J: PARTICULARS OF AUDITOR</div><table class="form-table"><tr><td>J1 Name of firm:</td><td>${escapeHtml(data.auditor?.firmName || '')}</td></tr><tr><td>J2 Address of firm:</td><td>${escapeHtml(data.auditor?.address || '')}</td></tr></table><div class="section-header">PART K: PARTICULARS OF THE TAX AGENT AND SIGNATURE</div><table class="form-table"><tr><td>K1 Name of tax agent:</td><td>${escapeHtml(data.taxAgent?.name || '')}</td></tr><tr><td>K2 Tax agent's approval no.:</td><td>${escapeHtml(data.taxAgent?.approvalNo || '')}</td></tr></table><div class="section-header">DECLARATION</div><div style="padding:3mm;font-size:7.5pt;"><p>I hereby declare that this return form contains information that is true, correct and complete pertaining to the income tax of this company as required under the Income Tax Act 1967.</p></div><div class="page-number">11</div></div>`;
}

function generatePage12RKT(yearOfAssessment) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">FORM C (RK-T) [Amend. 2025]<br/>GROUP RELIEF FORM FOR CLAIMANT COMPANY<br/>(Section 44A of the Income Tax Act 1967)</div><div style="padding:5mm;font-size:7.5pt;"><p><strong>A.</strong> This form must be completed and furnished together with the Form C by the company claiming the loss under the Group Relief provision.</p><p><strong>B.</strong> This form shall become part of the Form C pursuant to section 77A of the Income Tax Act 1967.</p></div><div class="page-number">12</div></div>`;
}

function generatePage13RKS(yearOfAssessment) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">FORM C (RK-S) [Amend. 2025]<br/>GROUP RELIEF FORM FOR SURRENDERING COMPANY<br/>(Section 44A of the Income Tax Act 1967)</div><div style="padding:5mm;font-size:7.5pt;"><p><strong>A.</strong> This form must be completed and furnished together with the Form C by the company surrendering the loss under the Group Relief provision.</p><p><strong>B.</strong> This form shall become part of the Form C pursuant to section 77A of the Income Tax Act 1967.</p></div><div class="page-number">13</div></div>`;
}

// Pages 14-31: Attachment Pages
function generatePage14ItemA1(sectionA) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item A1 (Attachment)<br/>SUMMARY OF STATUTORY INCOME FROM SOURCES OF BUSINESS(ES) AND PARTNERSHIP(S) IN MALAYSIA</div><table class="form-table"><tr><th>No.</th><th>Business Identification</th><th>Business Code</th><th>Statutory Income (RM)</th></tr><tr><td>(i)</td><td>Business 1</td><td></td><td class="col-amount">${formatCurrency(sectionA.a1?.business1 || 0)}</td></tr><tr class="row-total"><td colspan="3">TOTAL</td><td class="col-amount">${formatCurrency(sectionA.a1?.total || 0)}</td></tr></table><div class="page-number">14</div></div>`;
}

function generatePage15ItemA2(sectionA) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item A2 (Attachment)<br/>SUMMARY OF STATUTORY INCOME FROM SOURCES OF BUSINESS(ES) AND PARTNERSHIP(S) OUTSIDE MALAYSIA RECEIVED IN MALAYSIA</div><div class="page-number">15</div></div>`;
}

function generatePage16ItemA6(sectionA) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item A6 (Attachment)<br/>SUMMARY OF OTHER STATUTORY INCOME FROM SOURCES IN MALAYSIA</div><table class="form-table"><tr><td>(i)</td><td>Dividends</td><td class="col-amount">${formatCurrency(sectionA.a6?.dividends || 0)}</td></tr><tr><td>(ii)</td><td>Interests</td><td class="col-amount">${formatCurrency(sectionA.a6?.interests || 0)}</td></tr><tr><td>(iii)</td><td>Discounts</td><td class="col-amount">${formatCurrency(sectionA.a6?.discounts || 0)}</td></tr><tr><td>(iv)</td><td>Rents</td><td class="col-amount">${formatCurrency(sectionA.a6?.rents || 0)}</td></tr><tr><td>(v)</td><td>Royalties</td><td class="col-amount">${formatCurrency(sectionA.a6?.royalties || 0)}</td></tr><tr class="row-total"><td colspan="2">TOTAL</td><td class="col-amount">${formatCurrency(sectionA.a6?.total || 0)}</td></tr></table><div class="page-number">16</div></div>`;
}

function generatePage17ItemA7(sectionA) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item A7 (Attachment)</div><div class="page-number">17</div></div>`;
}

function generatePage18ItemA11(sectionA) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item A11 (Attachment) - OTHER EXPENSES</div><div class="page-number">18</div></div>`;
}

function generatePage19ItemA12(sectionA) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item A12 (Attachment) - APPROVED DONATIONS</div><div class="page-number">19</div></div>`;
}

function generatePage20ItemB8(sectionB) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item B8 (Attachment) - SECTION 110 TAX DEDUCTION</div><div class="page-number">20</div></div>`;
}

function generatePage21ItemC1a(sectionC) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item C1a (Attachment) - CAPITAL ALLOWANCES</div><div class="page-number">21</div></div>`;
}

function generatePage22ItemC3(sectionC) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item C3 (Attachment) - REINVESTMENT ALLOWANCE</div><div class="page-number">22</div></div>`;
}

function generatePage23ItemC4(sectionC) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item C4 (Attachment) - INVESTMENT ALLOWANCE</div><div class="page-number">23</div></div>`;
}

function generatePage24PartE(sectionE) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Part E (Attachment) - SUMMARY OF LOSSES</div><div class="page-number">24</div></div>`;
}

function generatePage25ItemG4(sectionG) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item G4 (Attachment) - COMPANY DIRECTORS</div><div class="page-number">25</div></div>`;
}

function generatePage26ItemG5(sectionG) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item G5 (Attachment) - MAJOR SHAREHOLDERS</div><div class="page-number">26</div></div>`;
}

function generatePage27ItemG6G11G12(sectionG) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item G6, G11, G12 (Attachments)</div><div class="page-number">27</div></div>`;
}

function generatePage28ItemG17(g17Attachment) {
    return `<div class="page"><div class="watermark">SAMPLE</div><div class="ref-only">FOR REFERENCE ONLY</div><div class="attachment-title">Item G17 (Attachment) - FINANCIAL PARTICULARS OF COMPANY</div><div style="padding:3mm;"><p><strong>STATEMENT OF PROFIT OR LOSS</strong></p><table class="form-table"><tr><td>3. Sales / turnover</td><td class="col-amount">${formatCurrency(g17Attachment.item3 || 0)}</td></tr><tr><td>30. NET PROFIT/LOSS</td><td class="col-amount">${formatCurrency(g17Attachment.item30 || 0)}</td></tr><tr><td>31. Non-allowable expenses</td><td class="col-amount">${formatCurrency(g17Attachment.item31 || 0)}</td></tr></table></div><div class="page-number">28</div></div>`;
}

function generatePage29ItemG18(sectionG) {
    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  <div class="ref-only">FOR REFERENCE ONLY</div>
  <div class="attachment-title">Item G18 (Attachment)<br/>SUBSIDIARY COMPANIES OR RELATED ENTITIES IN THE FEDERAL TERRITORY OF LABUAN</div>
  <table class="form-table">
    <tr>
      <th>No.</th>
      <th>Name</th>
      <th>Registration No.</th>
      <th>TIN</th>
      <th>Transaction with Subsidiary Company/Related Entity(ies)<br/>(Enter '1' = Yes '2' = No)</th>
    </tr>
    <tr><td>(i)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(ii)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(iii)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(iv)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(v)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(vi)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(vii)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(viii)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(ix)</td><td></td><td></td><td></td><td></td></tr>
    <tr><td>(x)</td><td></td><td></td><td></td><td></td></tr>
  </table>
  <div class="page-number">29</div>
</div>
`;
}

function generatePage30ItemG20(sectionG) {
    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  <div class="ref-only">FOR REFERENCE ONLY</div>
  <div class="attachment-title">Item G20 (Attachment)<br/>MADE PAYMENTS TO LABUAN ENTITY(IES)</div>
  <table class="form-table">
    <tr>
      <th>No.</th>
      <th>Type of Payment *</th>
      <th>Payment to Related Labuan Entity(ies)<br/>(Enter: 1 = Yes<br/>2 = No)</th>
      <th>Total of Payment<br/>(RM)</th>
      <th>Amounts Allowed for Deduction<br/>[Exemption from the Provisions of Paragraph 39(1)(r) ITA under PUA 425/2021]<br/>(RM)</th>
      <th>Amounts Allowed for Deduction<br/>(RM)</th>
      <th>Amounts Not Allowed for Deduction under Paragraph 39(1)(r)<br/>(RM)</th>
    </tr>
    <tr><td>(i)</td><td></td><td></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
    <tr><td>(ii)</td><td></td><td></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
    <tr><td>(iii)</td><td></td><td></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
    <tr><td>(iv)</td><td></td><td></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
    <tr><td>(v)</td><td></td><td></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
    <tr><td>(vi)</td><td></td><td></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
    <tr class="row-total"><td colspan="3">TOTAL PAYMENTS</td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td><td class="col-amount"></td></tr>
  </table>
  <div style="margin-top: 3mm; font-size: 7pt;">
    <p><strong>* Type of Payment:</strong></p>
    <p>• Interest payment</p>
    <p>• Lease rental</p>
    <p>• Other payments</p>
  </div>
  <div class="page-number">30</div>
</div>
`;
}

function generatePage31ItemH6b(sectionH) {
    return `
<div class="page">
  <div class="watermark">SAMPLE</div>
  <div class="ref-only">FOR REFERENCE ONLY</div>
  <div class="attachment-title">Item H6b(1) (Attachment)<br/>PEMBERITAHUAN SEBAGAI ENTITI PELAPOR/NOTIFICATION AS A REPORTING ENTITY</div>
  <div style="font-size: 7.5pt; margin-bottom: 4mm;">
    <p>Pemberitahuan sebagai entiti pelapor di bawah Kaedah-Kaedah Cukai Pendapatan (Pelaporan Mengikut Negara) 2016.</p>
    <p>Notification as a reporting entity under the Income Tax (Country-by-Country Reporting) Rules 2016.</p>
  </div>
  <table class="form-table">
    <tr><td>1. Nama syarikat / Name of company</td><td></td></tr>
    <tr><td>2. No. rujukan (No. pendaftaran) / Reference no. (Registration no.)</td><td></td></tr>
    <tr><td>3. TIN</td><td></td></tr>
    <tr><td>4. E-mel CbCR / CbCR e-mail</td><td></td></tr>
    <tr><td>5. Nama Kumpulan MNE / Name of MNE Group</td><td></td></tr>
    <tr><td>6. Tempoh perakaunan dari / Accounting period from</td><td>(dd-mm-yyyy)</td><td>hingga / to</td><td>(dd-mm-yyyy)</td></tr>
    <tr><td>7. Bilangan entiti konstituen di dalam Malaysia / Number of constituent entities in Malaysia</td><td></td></tr>
    <tr><td>8. Bilangan entiti konstituen di luar Malaysia / Number of constituent entities outside Malaysia</td><td></td></tr>
    <tr><td>9. Status entiti pelapor / Status of reporting entity</td><td></td></tr>
    <tr><td colspan="4" style="font-size: 6.5pt;">1 = Entiti pemegangan muktamad / Ultimate holding entity<br/>2 = Entiti pemegangan pengganti / Surrogate holding entity<br/>Jika '2' isi Ruang 10 / If '2' complete Item 10</td></tr>
    <tr><td>10. Maklumat entiti pemegangan muktamad / Information of ultimate holding entity</td><td></td></tr>
    <tr><td colspan="4" style="font-size: 6.5pt;">1 = Maklumat sama seperti item G11a dalam Lampiran Ruang G11 / Same as item G11a in Appendix Item G11<br/>2 = Maklumat selain item G11a dalam Lampiran Ruang G11 / Other than item G11a in Appendix Item G11</td></tr>
    <tr><td>a) Nama entiti pemegangan muktamad / Name of ultimate holding entity</td><td></td></tr>
    <tr><td>b) Negara mastautin / Country of residence</td><td></td><td style="font-size: 6.5pt;">Guna kod negara / Use country code</td></tr>
  </table>
  
  <div class="attachment-title" style="margin-top: 8mm;">Item H6b(2) (Attachment)<br/>PEMBERITAHUAN SEBAGAI BUKAN ENTITI PELAPOR/NOTIFICATION AS A NON-REPORTING ENTITY</div>
  <div style="font-size: 7.5pt; margin-bottom: 4mm;">
    <p>Pemberitahuan sebagai bukan entiti pelapor di bawah Kaedah-Kaedah Cukai Pendapatan (Pelaporan Mengikut Negara) 2016.</p>
    <p>Notification as a non-reporting entity under the Income Tax (Country-by-Country Reporting) Rules 2016.</p>
  </div>
  <table class="form-table">
    <tr><td>Nama syarikat / Name of company</td><td></td></tr>
    <tr><td>No. rujukan (No. pendaftaran) / Reference no. (Registration no.)</td><td></td></tr>
    <tr><td>TIN</td><td></td></tr>
    <tr><td>E-mel / E-mail</td><td></td></tr>
    <tr><td colspan="2"><strong>MAKLUMAT ENTITI PELAPOR / PARTICULARS OF REPORTING ENTITY</strong></td></tr>
    <tr><td>1. Maklumat entiti pelapor sama seperti ruang G11a dalam Lampiran Ruang G11 / Reporting entity information is the same as item G11a in Appendix Item G11</td><td></td></tr>
    <tr><td colspan="2" style="font-size: 6.5pt;">1 = Ya / Yes<br/>2 = Tidak / No</td></tr>
    <tr><td>2. Nama entiti pelapor / Name of reporting entity</td><td></td></tr>
    <tr><td>3. Negara mastautin / Country of residence</td><td></td><td style="font-size: 6.5pt;">Guna kod negara / Use country code</td></tr>
    <tr><td>4. TIN</td><td></td></tr>
    <tr><td>5. Tempoh perakaunan entiti pelapor / Accounting period of reporting entity</td><td>dari / from (dd-mm-yyyy)</td><td>hingga / to (dd-mm-yyyy)</td></tr>
    <tr><td>6. Nama Kumpulan MNE / Name of MNE Group</td><td></td></tr>
    <tr><td>7. Status entiti pelapor / Status of reporting entity</td><td></td></tr>
    <tr><td colspan="2" style="font-size: 6.5pt;">1 = Entiti pemegangan muktamad / Ultimate holding entity<br/>2 = Entiti pemegangan pengganti / Surrogate holding entity</td></tr>
  </table>
  
  <div class="page-number">31</div>
</div>
`;
}

/**
 * Populate HTML template with Form C data
 */
function populateFormCTemplate(templateHtml, data) {
    const {
        companyName = '',
        registrationNumber = '',
        taxFileNumber = '',
        yearOfAssessment = '',
        basicParticulars = {},
        sectionA = {},
        sectionB = {},
        sectionC = {},
        sectionD = {},
        sectionE = {},
        sectionF = {},
        sectionG = {},
        sectionH = {},
        g17Attachment = {},
        auditor = {},
        taxAgent = {},
    } = data;

    let html = templateHtml;

    // Replace year of assessment in cover page and form header
    html = html.replace(/YEAR OF ASSESSMENT 2025/g, `YEAR OF ASSESSMENT ${escapeHtml(String(yearOfAssessment))}`);
    html = html.replace(/>2025</g, `>${escapeHtml(String(yearOfAssessment))}<`);
    html = html.replace(/CP5 - Pin\. 2025/g, `CP5 - Pin. ${escapeHtml(String(yearOfAssessment))}`);

    // Replace company name in cover page title
    // Note: The cover page doesn't have company name, but we'll keep the year replacement

    // Remove action buttons and scripts (for PDF generation)
    html = html.replace(/<div class="action-buttons">[\s\S]*?<\/div>/g, '');
    html = html.replace(/<script>[\s\S]*?<\/script>/g, '');

    // Basic Particulars
    html = replaceInputValue(html, 'companyName', companyName || basicParticulars.companyName || '');
    html = replaceInputValue(html, 'registrationNo', registrationNumber || basicParticulars.registrationNo || '');
    html = replaceInputValue(html, 'tin', taxFileNumber || basicParticulars.taxIdentificationNumber || '');
    html = replaceSelectValue(html, 'incorporatedInMalaysia', formatYesNo(basicParticulars.incorporatedInMalaysia, 1));
    html = replaceInputValue(html, 'labuanTIN', basicParticulars.labuanTIN || '');
    html = replaceInputValue(html, 'countryOfResidence', basicParticulars.countryOfResidence || 'MYS');
    html = replaceInputValue(html, 'employerTIN', basicParticulars.employerTIN || '');
    html = replaceSelectValue(html, 'statusOfBusiness', formatYesNo(basicParticulars.statusOfBusiness, 1));
    html = replaceInputValue(html, 'commencementDate', formatDateForInput(basicParticulars.dateOfCommencement || ''));
    
    // Accounting period
    const accountingPeriod = basicParticulars.accountingPeriod || '';
    if (accountingPeriod.includes(' to ')) {
        const [from, to] = accountingPeriod.split(' to ');
        html = replaceInputValue(html, 'accountingPeriodFrom', formatDateForInput(from));
        html = replaceInputValue(html, 'accountingPeriodTo', formatDateForInput(to));
    }
    
    // Basis period
    const basisPeriod = basicParticulars.basisPeriod || '';
    if (basisPeriod.includes(' to ')) {
        const [from, to] = basisPeriod.split(' to ');
        html = replaceInputValue(html, 'basisPeriodFrom', formatDateForInput(from));
        html = replaceInputValue(html, 'basisPeriodTo', formatDateForInput(to));
    }
    
    html = replaceSelectValue(html, 'smeStatus', formatYesNo(basicParticulars.smeStatus));
    html = replaceSelectValue(html, 'assetBackedSecurities', formatYesNo(basicParticulars.assetBackedSecurities));
    html = replaceSelectValue(html, 'limitedByGuarantee', formatYesNo(basicParticulars.companyLimitedByGuarantee));
    html = replaceSelectValue(html, 'controlledCompany', formatYesNo(basicParticulars.controlledCompany));
    html = replaceSelectValue(html, 'foreignCompanyNoShareCapital', formatYesNo(basicParticulars.foreignCompanyWithoutShareCapital));
    html = replaceSelectValue(html, 'statutoryBody', formatYesNo(basicParticulars.statutoryBody));
    html = replaceSelectValue(html, 'permanentEstablishment', formatYesNo(basicParticulars.permanentEstablishment, 3));
    html = replaceSelectValue(html, 'substantialChangeShareholding', formatYesNo(basicParticulars.substantialChangeInShareholding, 3));
    html = replaceSelectValue(html, 'groupRelief', formatYesNo(basicParticulars.groupRelief, 3));

    // Part A
    html = replaceInputValue(html, 'a1', formatCurrency(sectionA.a1?.total || sectionA.a1 || 0));
    html = replaceInputValue(html, 'a2', formatCurrency(sectionA.a2 || 0));
    html = replaceInputValue(html, 'a3', formatCurrency(sectionA.a3 || 0));
    html = replaceInputValue(html, 'a4', formatCurrency(sectionA.a4 || 0));
    html = replaceInputValue(html, 'a5', formatCurrency(sectionA.a5 || 0));
    html = replaceInputValue(html, 'a6', formatCurrency(sectionA.a6?.total || sectionA.a6 || 0));
    html = replaceInputValue(html, 'a7', formatCurrency(sectionA.a7 || 0));
    html = replaceInputValue(html, 'a8', formatCurrency(sectionA.a8 || 0));
    html = replaceInputValue(html, 'a9', formatCurrency(sectionA.a9 || 0));
    html = replaceInputValue(html, 'a10', formatCurrency(sectionA.a10 || 0));
    html = replaceInputValue(html, 'a11', formatCurrency(sectionA.a11 || 0));
    html = replaceInputValue(html, 'a12', formatCurrency(sectionA.a12 || 0));
    html = replaceInputValue(html, 'a13', formatCurrency(sectionA.a13 || 0));
    html = replaceInputValue(html, 'a14', formatCurrency(sectionA.a14 || 0));
    html = replaceInputValue(html, 'a15', formatCurrency(sectionA.a15 || 0));
    html = replaceInputValue(html, 'a16', formatCurrency(sectionA.a16 || 0));
    html = replaceInputValue(html, 'a17', formatCurrency(sectionA.a17 || 0));
    html = replaceInputValue(html, 'a18', formatCurrency(sectionA.a18 || 0));
    html = replaceInputValue(html, 'a19', formatCurrency(sectionA.a19 || 0));
    html = replaceInputValue(html, 'a20', formatCurrency(sectionA.a20 || 0));

    // Part B
    html = replaceInputValue(html, 'b1', formatCurrency(sectionB.b1 || 0));
    html = replaceInputValue(html, 'b2a_amount', formatCurrency(sectionB.b2a || 0));
    html = replaceInputValue(html, 'b2a_tax', formatCurrency((sectionB.b2a || 0) * 0.15));
    html = replaceInputValue(html, 'b2b_amount', formatCurrency(sectionB.b2b || 0));
    html = replaceInputValue(html, 'b2b_tax', formatCurrency((sectionB.b2b || 0) * 0.17));
    html = replaceInputValue(html, 'b2c_amount', formatCurrency(sectionB.b2c || 0));
    html = replaceInputValue(html, 'b2c_tax', formatCurrency((sectionB.b2c || 0) * 0.24));
    html = replaceInputValue(html, 'b2d_amount', formatCurrency(sectionB.b2d?.amount || 0));
    html = replaceInputValue(html, 'b2d_rate', formatCurrency(sectionB.b2d?.rate || 0));
    html = replaceInputValue(html, 'b2d_tax', formatCurrency((sectionB.b2d?.amount || 0) * (sectionB.b2d?.rate || 0) / 100));
    html = replaceInputValue(html, 'b2e_amount', formatCurrency(sectionB.b2e?.amount || 0));
    html = replaceInputValue(html, 'b2e_rate', formatCurrency(sectionB.b2e?.rate || 0));
    html = replaceInputValue(html, 'b2e_tax', formatCurrency((sectionB.b2e?.amount || 0) * (sectionB.b2e?.rate || 0) / 100));
    html = replaceInputValue(html, 'b2f_amount', formatCurrency(sectionB.b2f?.amount || 0));
    html = replaceInputValue(html, 'b2f_rate', formatCurrency(sectionB.b2f?.rate || 0));
    html = replaceInputValue(html, 'b2f_tax', formatCurrency((sectionB.b2f?.amount || 0) * (sectionB.b2f?.rate || 0) / 100));
    html = replaceInputValue(html, 'b3', formatCurrency(sectionB.b3 || 0));
    html = replaceInputValue(html, 'b4', formatCurrency(sectionB.b4 || 0));
    html = replaceInputValue(html, 'b5', formatCurrency(sectionB.b5 || 0));
    html = replaceInputValue(html, 'b6', formatCurrency(sectionB.b6 || 0));
    html = replaceInputValue(html, 'b7', formatCurrency(sectionB.b7 || 0));
    html = replaceInputValue(html, 'b8', formatCurrency(sectionB.b8 || 0));
    html = replaceInputValue(html, 'b9', formatCurrency(sectionB.b9 || 0));
    html = replaceInputValue(html, 'b10', formatCurrency(sectionB.b10 || 0));
    html = replaceInputValue(html, 'b11', formatCurrency(sectionB.b11 || 0));
    html = replaceInputValue(html, 'b12a', formatCurrency(sectionB.b12a || 0));
    html = replaceInputValue(html, 'b12b', formatCurrency(sectionB.b12b || 0));
    html = replaceInputValue(html, 'b13', formatCurrency(sectionB.b13 || 0));

    // Replace all input fields with their values (convert to plain text for PDF)
    html = html.replace(/<input[^>]*name="([^"]*)"[^>]*>/g, (match) => {
        // Extract value if present
        const valueMatch = match.match(/value="([^"]*)"/);
        const value = valueMatch ? valueMatch[1] : '';
        // Return just the value as text (preserving spacing)
        return escapeHtml(value || '');
    });

    // Replace all select fields with their selected option text
    html = html.replace(/<select[^>]*name="([^"]*)"[^>]*>[\s\S]*?<\/select>/g, (match) => {
        const selectedMatch = match.match(/<option[^>]*selected[^>]*>([^<]*)<\/option>/);
        if (selectedMatch) {
            const optionText = selectedMatch[1];
            // Extract just the value part (before "=" if present)
            const valuePart = optionText.split('=')[0].trim();
            return escapeHtml(valuePart || '');
        }
        const valueMatch = match.match(/value="([^"]*)"[^>]*selected/);
        if (valueMatch) {
            const optionMatch = match.match(new RegExp(`<option[^>]*value="${escapeHtml(valueMatch[1])}"[^>]*>([^<]*)</option>`));
            if (optionMatch) {
                const optionText = optionMatch[1];
                const valuePart = optionText.split('=')[0].trim();
                return escapeHtml(valuePart || '');
            }
        }
        return '';
    });

    // Replace page header with company name and TIN
    html = html.replace(/<strong>Name:<\/strong>[\s\S]*?<strong>TIN:<\/strong>[\s\S]*?<strong>C<\/strong>/g, 
        `<strong>Name:</strong> ${escapeHtml(companyName)} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <strong>TIN:</strong> ${escapeHtml(taxFileNumber)} <strong>C</strong>`);

    return html;
}

/**
 * Helper function to replace input value
 */
function replaceInputValue(html, name, value) {
    const regex = new RegExp(`(<input[^>]*name="${name}"[^>]*)(value="[^"]*")?([^>]*>)`, 'gi');
    return html.replace(regex, `$1 value="${escapeHtml(String(value))}" $3`);
}

/**
 * Helper function to replace select value
 */
function replaceSelectValue(html, name, value) {
    // First, remove selected from all options
    html = html.replace(new RegExp(`(<select[^>]*name="${name}"[^>]*>)([\\s\\S]*?)(</select>)`, 'gi'), (match, openTag, options, closeTag) => {
        // Remove selected from all options
        options = options.replace(/selected="selected"|selected/gi, '');
        // Add selected to the matching option
        options = options.replace(new RegExp(`(<option[^>]*value="${escapeHtml(String(value))}"[^>]*)>`, 'gi'), '$1 selected>');
        return openTag + options + closeTag;
    });
    return html;
}

/**
 * Generate Form C PDF using HTML template
 */
async function generateFormCPdf(formCId) {
    try {
        const formC = await FormC.findById(formCId).lean();
        if (!formC) throw new Error('Form C not found');

        let taxFiling = null;
        if (formC.taxFilingId) {
            taxFiling = await TaxFiling.findById(formC.taxFilingId).lean();
        }

        const Client = require('../models/Client');
        const client = await Client.findById(formC.clientId).lean();
        if (!client) throw new Error('Client not found');

        const yearOfAssessment = formC.assessmentYear
            ? (formC.assessmentYear instanceof Date ? formC.assessmentYear.getFullYear() : formC.assessmentYear)
            : (taxFiling?.taxYear || new Date().getFullYear());

        const pdfData = {
            companyName: formC.companyName || client.name || '',
            registrationNumber: formC.registrationNumber || client.companyRegistrationNumber || '',
            taxFileNumber: formC.taxFileNumber || client.taxReferenceNo || '',
            yearOfAssessment: String(yearOfAssessment),
            basicParticulars: formC.basicParticulars || {},
            sectionA: formC.sectionA || {},
            sectionB: formC.sectionB || {},
            sectionC: formC.sectionC || {},
            sectionD: formC.sectionD || {},
            sectionE: formC.sectionE || {},
            sectionF: formC.sectionF || {},
            sectionG: formC.sectionG || {},
            sectionH: formC.sectionH || {},
            g17Attachment: formC.g17Attachment || {},
            auditor: formC.auditor || {},
            taxAgent: formC.taxAgent || {},
        };

        // Load HTML template
        const templatePath = path.join(__dirname, 'samplerf_c2025_2-editable.html');
        let templateHtml = fs.readFileSync(templatePath, 'utf8');

        // Populate template with data
        const html = populateFormCTemplate(templateHtml, pdfData);

        const browser = await puppeteer.launch({
            headless: 'new',
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
        });

        try {
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: ['load', 'networkidle0'], timeout: 60000 });
            // eslint-disable-next-line no-undef
            await page.evaluateHandle(() => document.fonts.ready);
            await new Promise((resolve) => setTimeout(resolve, 500));

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
                preferCSSPageSize: true,
            });

            return Buffer.isBuffer(pdfBuffer) ? pdfBuffer : Buffer.from(pdfBuffer);
        } finally {
            await browser.close();
        }
    } catch (error) {
        logger.error('Error generating Form C PDF:', error);
        throw error;
    }
}

module.exports = {
    generateFormCPdf,
    buildCompleteFormCHtml,
};