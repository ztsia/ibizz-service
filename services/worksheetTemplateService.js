const fs = require('fs');
const path = require('path');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Worksheet Template Service
 * Loads and processes HTML templates for PDF generation
 */
class WorksheetTemplateService {
  static templatesPath = path.join(__dirname, '../templates/forms');

  /**
   * Get template file path for a worksheet code
   * @param {string} worksheetCode - Worksheet code (e.g., 'HK-PC1', 'HK-E')
   * @returns {string} Template file path
   */
  static getTemplatePath(worksheetCode) {
    // Convert worksheet code to filename (e.g., 'HK-PC1' -> 'hk-pc1.html', 'HK-C16/SCH RI' -> 'hk-c16-sch-ri.html')
    const filename = worksheetCode.toLowerCase().replace(/[\s\/]+/g, '-') + '.html';
    return path.join(this.templatesPath, filename);
  }

  /**
   * Load template from file
   * @param {string} worksheetCode - Worksheet code
   * @returns {Promise<string>} Template HTML content
   */
  static async loadTemplate(worksheetCode) {
    const templatePath = this.getTemplatePath(worksheetCode);
    
    try {
      if (!fs.existsSync(templatePath)) {
        throw new Error(`Template not found for worksheet: ${worksheetCode}`);
      }
      
      const template = fs.readFileSync(templatePath, 'utf8');
      logger.info(`✅ Template loaded for ${worksheetCode}`);
      return template;
    } catch (error) {
      logger.error(`❌ Error loading template for ${worksheetCode}:`, error);
      throw new Error(`Failed to load template: ${error.message}`);
    }
  }

  /**
   * Render template with data
   * @param {string} template - Template HTML string
   * @param {Object} data - Data to fill in template
   * @returns {string} Rendered HTML
   */
  static renderTemplate(template, data = {}) {
    let rendered = template;
    
    // Special handling for HK-C14 - process character boxes
    if (rendered.includes('{{nameBoxes}}') || rendered.includes('{{tinBoxes}}')) {
      rendered = this.processHkC14Template(rendered, data);
    }
    
    // Special handling for SCH RI - process rental income data
    // Check if template contains SCH RI placeholders or if data has rental items
    if (rendered.includes('{{propertyColumns}}') || 
        (data.rentalItems && data.rentalItems.length > 0) ||
        (data.rentalIncomeItems && data.rentalIncomeItems.length > 0)) {
      rendered = this.processSchRiTemplate(rendered, data);
    }
    
    // Enhanced template replacement: {{variableName}} or {{object.property}} -> value
    // Supports nested object paths like {{businessIncome.aggregateStatutoryIncome}}
    const regex = /\{\{([\w.]+)\}\}/g;
    
    rendered = rendered.replace(regex, (match, path) => {
      // Skip if already processed by special handler
      if (path === 'propertyColumns' || path === 'tableRows' || 
          path === 'nameBoxes' || path === 'tinBoxes' || 
          path === 'regNoBoxes' || path === 'yearBoxes') {
        return match; // Keep original placeholder if not processed
      }
      
      const value = this.getNestedValue(data, path);
      if (value === undefined || value === null) {
        return '0'; // Replace with '0' for numeric fields if value not provided
      }
      return String(value);
    });
    
    // Add generated date if not provided
    if (!data.generatedDate) {
      rendered = rendered.replace(/\{\{generatedDate\}\}/g, new Date().toLocaleDateString('en-MY'));
    }
    
    return rendered;
  }

  /**
   * Process HK-C14 template with character boxes
   * @param {string} template - Template HTML string
   * @param {Object} data - Data containing company details and dividend data
   * @returns {string} Processed HTML
   */
  static processHkC14Template(template, data = {}) {
    // Helper to create character boxes HTML
    const createCharBoxes = (str, length, boxClass = 'char-box') => {
      const padded = (str || '').padEnd(length, ' ').slice(0, length);
      return padded.split('').map((char, i) => 
        `<div class="${boxClass}">${char === ' ' ? '&nbsp;' : char}</div>`
      ).join('');
    };

    // Generate character boxes for each field
    const companyName = data.companyName || '';
    const taxFileNo = data.taxFileNo || '';
    const registrationNo = data.registrationNo || data.coNo || '';
    const yearOfAssessment = data.yearOfAssessment || '';

    // Replace placeholders with character box HTML
    let rendered = template;
    rendered = rendered.replace('{{nameBoxes}}', createCharBoxes(companyName, 30));
    rendered = rendered.replace('{{tinBoxes}}', createCharBoxes(taxFileNo, 14));
    rendered = rendered.replace('{{regNoBoxes}}', createCharBoxes(registrationNo, 14));
    rendered = rendered.replace('{{yearBoxes}}', createCharBoxes(yearOfAssessment, 4, 'year-box'));

    return rendered;
  }

  /**
   * Process SCH RI template with rental income data
   * @param {string} template - Template HTML string
   * @param {Object} data - Data containing rental income items
   * @returns {string} Processed HTML
   */
  static processSchRiTemplate(template, data = {}) {
    const rentalItems = data.rentalItems || data.rentalIncomeItems || [];
    
    if (rentalItems.length === 0) {
      // Return empty table if no data
      return template
        .replace('{{propertyColumns}}', '')
        .replace('{{tableRows}}', '<tr><td colspan="2" class="row-label" style="text-align: center; padding: 20px;">No rental income data available</td></tr>');
    }

    // Format currency helper
    const formatCurrency = (n) => {
      if (!n || isNaN(n)) return '0';
      return new Intl.NumberFormat('en-MY', { 
        minimumFractionDigits: 0, 
        maximumFractionDigits: 0 
      }).format(Math.round(Number(n)));
    };

    // Format date helper - format as "01Mar 2024" (no space between day and month)
    const formatDate = (dateStr) => {
      if (!dateStr) return '';
      try {
        const d = new Date(dateStr);
        const day = String(d.getDate()).padStart(2, '0');
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const month = monthNames[d.getMonth()];
        const year = d.getFullYear();
        return `${day}${month} ${year}`;
      } catch {
        return dateStr;
      }
    };

    // Generate property columns HTML
    let propertyColumnsHtml = '';
    rentalItems.forEach((item) => {
      const type = item.type || item.descriptionOfProperty || '';
      const address1 = item.address1 || '';
      const address2 = item.address2 || '';
      const townCity = item.townCity || '';
      const postcode = item.postcode || '';
      const state = item.state || '';
      
      propertyColumnsHtml += `<th class="property-header">
        <div class="property-info">
          <div class="property-type">${type}</div>
          <div class="property-address">${address1}</div>
          <div class="property-address">${address2}</div>
          <div class="property-address">${townCity}</div>
          <div class="property-address">${postcode} ${state}</div>
        </div>
      </th>`;
    });

    // Calculate totals
    const totals = {
      grossRent: rentalItems.reduce((sum, item) => sum + (Number(item.grossRent) || 0), 0),
      interestExpended: rentalItems.reduce((sum, item) => sum + (Number(item.interestIncurred) || 0), 0),
      assessment: rentalItems.reduce((sum, item) => sum + (Number(item.assessment) || 0), 0),
      quitRent: rentalItems.reduce((sum, item) => sum + (Number(item.quitRent) || 0), 0),
      insurance: rentalItems.reduce((sum, item) => sum + (Number(item.insurance) || 0), 0),
      bankInterest: rentalItems.reduce((sum, item) => sum + (Number(item.bankInterest) || 0), 0),
      repairs: rentalItems.reduce((sum, item) => sum + (Number(item.repairs) || 0), 0),
      managementFees: rentalItems.reduce((sum, item) => sum + (Number(item.managementFees) || 0), 0),
      misc: rentalItems.reduce((sum, item) => sum + (Number(item.misc) || 0), 0),
      renewalOfTenancy: rentalItems.reduce((sum, item) => sum + (Number(item.renewalOfTenancy) || 0), 0),
      advanceRentalReceived: rentalItems.reduce((sum, item) => sum + (Number(item.advanceRentalReceived) || 0), 0),
      rentalDeductionIncentive: rentalItems.reduce((sum, item) => sum + (Number(item.rentalDeductionIncentive) || 0), 0),
    };

    // Calculate other amounts totals (up to 10)
    const otherAmounts = [];
    for (let i = 0; i < 10; i++) {
      const total = rentalItems.reduce((sum, item) => {
        const otherFields = item.otherFields || [];
        return sum + (Number(otherFields[i]?.amount) || 0);
      }, 0);
      otherAmounts.push(total);
    }

    // Calculate total expenses for each property
    const propertyTotals = rentalItems.map((item) => {
      const otherTotal = (item.otherFields || []).reduce((sum, field) => sum + (Number(field.amount) || 0), 0);
      return {
        totalExpenses: (Number(item.assessment) || 0) + 
                       (Number(item.quitRent) || 0) + 
                       (Number(item.insurance) || 0) + 
                       (Number(item.bankInterest) || 0) + 
                       (Number(item.repairs) || 0) + 
                       (Number(item.managementFees) || 0) + 
                       (Number(item.misc) || 0) + 
                       (Number(item.renewalOfTenancy) || 0) + 
                       otherTotal,
        adjustedIncome: (Number(item.grossRent) || 0) - 
                        ((Number(item.assessment) || 0) + 
                         (Number(item.quitRent) || 0) + 
                         (Number(item.insurance) || 0) + 
                         (Number(item.bankInterest) || 0) + 
                         (Number(item.repairs) || 0) + 
                         (Number(item.managementFees) || 0) + 
                         (Number(item.misc) || 0) + 
                         (Number(item.renewalOfTenancy) || 0) + 
                         otherTotal) +
                        (Number(item.advanceRentalReceived) || 0) - 
                        (Number(item.rentalDeductionIncentive) || 0),
      };
    });

    const totalAllExpenses = totals.assessment + totals.quitRent + totals.insurance + 
                             totals.bankInterest + totals.repairs + totals.managementFees + 
                             totals.misc + totals.renewalOfTenancy + otherAmounts.reduce((sum, amt) => sum + amt, 0);
    const totalOtherAmounts = otherAmounts.reduce((sum, amt) => sum + amt, 0);
    const totalAdjustedIncome = totals.grossRent - totalAllExpenses + totals.advanceRentalReceived - totals.rentalDeductionIncentive;

    // Generate table rows HTML
    let tableRowsHtml = '';

    // Property Details Row
    tableRowsHtml += '<tr><td class="row-label">Type and address of the property/asset</td>';
    rentalItems.forEach((item) => {
      const type = item.type || item.descriptionOfProperty || '';
      const address1 = item.address1 || '';
      const address2 = item.address2 || '';
      const townCity = item.townCity || '';
      const postcode = item.postcode || '';
      const state = item.state || '';
      tableRowsHtml += `<td class="property-info">
        <div class="property-type">${type}</div>
        <div class="property-address">${address1}</div>
        <div class="property-address">${address2}</div>
        <div class="property-address">${townCity}</div>
        <div class="property-address">${postcode} ${state}</div>
      </td>`;
    });
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Date of Commencement Row
    tableRowsHtml += '<tr><td class="row-label">Date of commencement of rental/lease</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="date-cell">${formatDate(item.date)}</td>`;
    });
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Rental income under 4(a) Row
    tableRowsHtml += '<tr><td class="row-label">Rental income under business source 4(a)</td>';
    rentalItems.forEach((item) => {
      const value = item.under4a ? 'Y' : '';
      tableRowsHtml += `<td class="checkbox-cell">${value}</td>`;
    });
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Claim IBA Row
    tableRowsHtml += '<tr><td class="row-label">Claim Industrial Building Allowance (IBA)</td>';
    rentalItems.forEach((item) => {
      const value = item.iba ? 'Y' : '';
      tableRowsHtml += `<td class="checkbox-cell">${value}</td>`;
    });
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Gross Rental Income Section
    tableRowsHtml += '<tr class="section-header"><td class="row-label">Gross Rental Income:</td>';
    rentalItems.forEach(() => tableRowsHtml += '<td class="amount-cell"></td>');
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    tableRowsHtml += '<tr><td class="row-label">Gross rental income received <span class="note-ref">(Note 1)</span></td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.grossRent)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.grossRent)}</td></tr>`;

    // Less: Allowable Expenses Section
    tableRowsHtml += '<tr class="section-header"><td class="row-label">Less: Allowable Expenses:</td>';
    rentalItems.forEach(() => tableRowsHtml += '<td class="amount-cell"></td>');
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Interest expended
    tableRowsHtml += '<tr><td class="row-label">Interest expended on loan employed exclusively in the production of the above rental income <span class="note-ref">(Note 5)</span></td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.interestIncurred || 0)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.interestExpended)}</td></tr>`;

    // Assessment
    tableRowsHtml += '<tr><td class="row-label">Assessment <span class="note-ref">(Note 6)</span></td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.assessment)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.assessment)}</td></tr>`;

    // Quit rent
    tableRowsHtml += '<tr><td class="row-label">Quit rent <span class="note-ref">(Note 6)</span></td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.quitRent)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.quitRent)}</td></tr>`;

    // Insurance
    tableRowsHtml += '<tr><td class="row-label">Insurance <span class="note-ref">(Note 7)</span></td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.insurance)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.insurance)}</td></tr>`;

    // Bank interest
    tableRowsHtml += '<tr><td class="row-label">Bank interest</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.bankInterest)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.bankInterest)}</td></tr>`;

    // Maintenance and repairs
    tableRowsHtml += '<tr><td class="row-label">Maintenance and repairs</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.repairs)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.repairs)}</td></tr>`;

    // Management Fee
    tableRowsHtml += '<tr><td class="row-label">Management Fee</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.managementFees)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.managementFees)}</td></tr>`;

    // Misc
    tableRowsHtml += '<tr><td class="row-label">Misc</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.misc || 0)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.misc)}</td></tr>`;

    // Renewal of tenancy agreement
    tableRowsHtml += '<tr><td class="row-label">Renewal of tenancy agreement</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.renewalOfTenancy)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.renewalOfTenancy)}</td></tr>`;

    // Others 1-10
    for (let i = 0; i < 10; i++) {
      tableRowsHtml += `<tr><td class="row-label">Others ${i + 1}</td>`;
      rentalItems.forEach((item) => {
        const otherFields = item.otherFields || [];
        const amount = otherFields[i]?.amount || 0;
        tableRowsHtml += `<td class="amount-cell">${formatCurrency(amount)}</td>`;
      });
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(otherAmounts[i])}</td></tr>`;
    }

    // Total Expenses Row
    tableRowsHtml += '<tr class="total-row"><td class="row-label">Total Expenses</td>';
    propertyTotals.forEach((propTotal) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(propTotal.totalExpenses)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totalAllExpenses)}</td></tr>`;

    // Adjustments Section
    tableRowsHtml += '<tr class="section-header"><td class="row-label">Adjustments:</td>';
    rentalItems.forEach(() => tableRowsHtml += '<td class="amount-cell"></td>');
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Add: Advance rental received
    tableRowsHtml += '<tr><td class="row-label">Add: Advance rental received (RM)</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.advanceRentalReceived)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.advanceRentalReceived)}</td></tr>`;

    // Can hide as no longer applicable
    tableRowsHtml += '<tr><td class="row-label" style="font-size: 9px; color: #666;">Can hide as no longer applicable</td>';
    rentalItems.forEach(() => tableRowsHtml += '<td class="amount-cell"></td>');
    tableRowsHtml += '<td class="amount-cell"></td></tr>';

    // Less: Rental reduction incentive (highlighted)
    tableRowsHtml += '<tr class="highlight-row"><td class="row-label">Less: Rental reduction incentive (RM)</td>';
    rentalItems.forEach((item) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(item.rentalDeductionIncentive)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totals.rentalDeductionIncentive)}</td></tr>`;

    // Final Calculation - Adjusted income from rental
    tableRowsHtml += '<tr class="total-row"><td class="row-label">Adjusted income from rental (RM)</td>';
    propertyTotals.forEach((propTotal) => {
      tableRowsHtml += `<td class="amount-cell">${formatCurrency(propTotal.adjustedIncome)}</td>`;
    });
    tableRowsHtml += `<td class="amount-cell">${formatCurrency(totalAdjustedIncome)}</td></tr>`;

    // Replace placeholders
    return template
      .replace('{{propertyColumns}}', propertyColumnsHtml)
      .replace('{{tableRows}}', tableRowsHtml);
  }

  /**
   * Get nested value from object using dot notation path
   * @param {Object} obj - Object to get value from
   * @param {string} path - Dot notation path (e.g., 'businessIncome.aggregateStatutoryIncome')
   * @returns {*} Value at path or undefined
   */
  static getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  /**
   * Get available templates
   * @returns {Array<string>} List of available worksheet codes
   */
  static getAvailableTemplates() {
    try {
      if (!fs.existsSync(this.templatesPath)) {
        return [];
      }
      
      const files = fs.readdirSync(this.templatesPath);
      return files
        .filter(file => file.endsWith('.html'))
        .map(file => {
          // Convert filename back to worksheet code (e.g., 'hk-pc1.html' -> 'HK-PC1')
          const baseName = path.basename(file, '.html');
          return baseName.split('-').map(part => 
            part.charAt(0).toUpperCase() + part.slice(1).toUpperCase()
          ).join('-');
        });
    } catch (error) {
      logger.error('Error getting available templates:', error);
      return [];
    }
  }

  /**
   * Check if template exists for worksheet code
   * @param {string} worksheetCode - Worksheet code
   * @returns {boolean} True if template exists
   */
  static templateExists(worksheetCode) {
    const templatePath = this.getTemplatePath(worksheetCode);
    return fs.existsSync(templatePath);
  }
}

module.exports = WorksheetTemplateService;

