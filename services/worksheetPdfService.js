const puppeteer = require('puppeteer');
const WorksheetTemplateService = require('./worksheetTemplateService');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Worksheet PDF Generation Service
 * Generates PDFs from HTML content using Puppeteer for 100% UI matching
 */
class WorksheetPdfService {
  /**
   * Generate PDF from HTML content
   * @param {Object} options - PDF generation options
   * @param {string} options.html - HTML content to convert to PDF
   * @param {string} options.worksheetCode - Worksheet code (e.g., 'HK-E', 'HK-PC1')
   * @param {Object} options.pdfOptions - Puppeteer PDF options
   * @returns {Promise<Buffer>} PDF buffer
   */
  static async generatePdfFromHtml(options = {}) {
    const {
      html,
      worksheetCode = 'worksheet',
      pdfOptions = {}
    } = options;

    if (!html) {
      throw new Error('HTML content is required');
    }

    let browser;
    try {
      // Launch Puppeteer browser
      browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--disable-web-security',
          '--disable-features=IsolateOrigins,site-per-process',
        ],
      });

      const page = await browser.newPage();

      // Set viewport to match typical desktop size
      await page.setViewport({
        width: 1200,
        height: 1600,
        deviceScaleFactor: 2, // Higher DPI for better quality
      });

      // Set content with HTML
      await page.setContent(html, {
        waitUntil: ['load', 'networkidle0'], // Wait for both load and network idle to ensure stylesheets are loaded
        timeout: 60000, // Increased timeout to 60 seconds for complex HTML
      });

      // Wait for any dynamic content or fonts to load
      await page.evaluateHandle(() => document.fonts.ready);

      // Wait for all stylesheets to load
      await page.evaluate(() => {
        return Promise.all(
          Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((link) => {
            if (link.sheet) {
              return Promise.resolve();
            }
            return new Promise((resolve) => {
              link.addEventListener('load', resolve);
              link.addEventListener('error', resolve); // Resolve even on error to not block
              // Timeout after 5 seconds
              setTimeout(resolve, 5000);
            });
          })
        );
      });

      // Wait for CSS/styling to render (replacement for deprecated waitForTimeout)
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Generate PDF with options
      const defaultPdfOptions = {
        format: 'A4',
        printBackground: true, // Important: include background colors/images
        margin: {
          top: '10mm',
          right: '10mm',
          bottom: '10mm',
          left: '10mm',
        },
        preferCSSPageSize: false,
        displayHeaderFooter: false,
      };

      const finalPdfOptions = {
        ...defaultPdfOptions,
        ...pdfOptions,
      };

      console.log('[PDF Service] Final PDF options:', finalPdfOptions);

      // Generate PDF - wrap in try-catch to catch PDF-specific errors
      let pdfBuffer;
      try {
        pdfBuffer = await page.pdf(finalPdfOptions);
      } catch (pdfError) {
        logger.error(`Puppeteer PDF generation error for ${worksheetCode}:`, pdfError);
        throw new Error(`Puppeteer failed to generate PDF: ${pdfError.message}`);
      }

      // Ensure it's a Buffer (Puppeteer should return Buffer, but be safe)
      if (!Buffer.isBuffer(pdfBuffer)) {
        if (pdfBuffer instanceof Uint8Array) {
          pdfBuffer = Buffer.from(pdfBuffer);
        } else if (typeof pdfBuffer === 'string') {
          // If it's a string, it might be an error message
          throw new Error(`PDF generation returned string instead of buffer: ${pdfBuffer.substring(0, 200)}`);
        } else {
          pdfBuffer = Buffer.from(pdfBuffer);
        }
      }

      // Validate PDF buffer
      if (!pdfBuffer || pdfBuffer.length === 0) {
        throw new Error('Generated PDF buffer is empty');
      }

      // Verify it's a valid PDF (starts with %PDF)
      // Check raw bytes: 0x25 = '%', 0x50 = 'P', 0x44 = 'D', 0x46 = 'F'
      if (pdfBuffer.length < 4) {
        throw new Error(`Generated PDF buffer is too small to be valid (${pdfBuffer.length} bytes)`);
      }

      const firstByte = pdfBuffer[0];
      const secondByte = pdfBuffer[1];
      const thirdByte = pdfBuffer[2];
      const fourthByte = pdfBuffer[3];

      // Check for PDF magic bytes: %PDF
      if (firstByte !== 0x25 || secondByte !== 0x50 || thirdByte !== 0x44 || fourthByte !== 0x46) {
        // Log first few bytes for debugging
        const headerBytes = Array.from(pdfBuffer.slice(0, 50))
          .map(b => '0x' + b.toString(16).padStart(2, '0'))
          .join(' ');
        logger.error(`Invalid PDF header for ${worksheetCode}. First 50 bytes: ${headerBytes}`);

        // Try to read as string to see if it's an error message
        try {
          const errorText = pdfBuffer.toString('utf8', 0, Math.min(1000, pdfBuffer.length));
          logger.error(`PDF buffer content as text: ${errorText.substring(0, 500)}`);
          if (errorText.includes('error') || errorText.includes('Error') || errorText.includes('failed')) {
            throw new Error(`PDF generation failed: ${errorText.substring(0, 300)}`);
          }
        } catch (e) {
          // If parsing fails, continue with generic error
        }

        throw new Error(`Generated buffer does not appear to be a valid PDF (missing %PDF header). First bytes: ${firstByte.toString(16)} ${secondByte.toString(16)} ${thirdByte.toString(16)} ${fourthByte.toString(16)}`);
      }

      logger.info(`✅ PDF generated successfully for worksheet: ${worksheetCode} (${pdfBuffer.length} bytes)`);
      return pdfBuffer;
    } catch (error) {
      logger.error(`❌ Error generating PDF for worksheet ${worksheetCode}:`, error);
      throw new Error(`Failed to generate PDF: ${error.message}`);
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  /**
   * Generate PDF from URL (alternative method)
   * Useful when you want to render a live page
   * @param {Object} options - PDF generation options
   * @param {string} options.url - URL to render
   * @param {string} options.worksheetCode - Worksheet code
   * @param {Object} options.pdfOptions - Puppeteer PDF options
   * @param {Object} options.waitForSelector - Optional selector to wait for before generating PDF
   * @returns {Promise<Buffer>} PDF buffer
   */
  static async generatePdfFromUrl(options = {}) {
    const {
      url,
      worksheetCode = 'worksheet',
      pdfOptions = {},
      waitForSelector = null,
    } = options;

    if (!url) {
      throw new Error('URL is required');
    }

    let browser;
    try {
      // Launch Puppeteer browser
      browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--disable-web-security',
          '--disable-features=IsolateOrigins,site-per-process',
          '--disable-extensions',
          '--disable-background-networking',
        ],
        timeout: 60000, // Browser launch timeout
      });

      const page = await browser.newPage();

      // Set viewport
      await page.setViewport({
        width: 1200,
        height: 1600,
        deviceScaleFactor: 2,
      });

      // Navigate to URL
      await page.goto(url, {
        waitUntil: 'load', // Use 'load' instead of networkidle0 for better reliability
        timeout: 60000, // Increased timeout to 60 seconds
      });

      // Wait for specific selector if provided
      if (waitForSelector) {
        await page.waitForSelector(waitForSelector, { timeout: 10000 });
      }

      // Wait for fonts and dynamic content
      await page.evaluateHandle(() => document.fonts.ready);
      // Wait for CSS/styling to render (replacement for deprecated waitForTimeout)
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Generate PDF
      const defaultPdfOptions = {
        format: 'A4',
        printBackground: true,
        margin: {
          top: '10mm',
          right: '10mm',
          bottom: '10mm',
          left: '10mm',
        },
        preferCSSPageSize: false,
        displayHeaderFooter: false,
      };

      const finalPdfOptions = {
        ...defaultPdfOptions,
        ...pdfOptions,
      };

      // Generate PDF - wrap in try-catch to catch PDF-specific errors
      let pdfBuffer;
      try {
        pdfBuffer = await page.pdf(finalPdfOptions);
      } catch (pdfError) {
        logger.error(`Puppeteer PDF generation error from URL for ${worksheetCode}:`, pdfError);
        throw new Error(`Puppeteer failed to generate PDF: ${pdfError.message}`);
      }

      // Ensure it's a Buffer (Puppeteer should return Buffer, but be safe)
      if (!Buffer.isBuffer(pdfBuffer)) {
        if (pdfBuffer instanceof Uint8Array) {
          pdfBuffer = Buffer.from(pdfBuffer);
        } else if (typeof pdfBuffer === 'string') {
          // If it's a string, it might be an error message
          throw new Error(`PDF generation returned string instead of buffer: ${pdfBuffer.substring(0, 200)}`);
        } else {
          pdfBuffer = Buffer.from(pdfBuffer);
        }
      }

      // Validate PDF buffer
      if (!pdfBuffer || pdfBuffer.length === 0) {
        throw new Error('Generated PDF buffer is empty');
      }

      // Verify it's a valid PDF (starts with %PDF)
      // Check raw bytes: 0x25 = '%', 0x50 = 'P', 0x44 = 'D', 0x46 = 'F'
      if (pdfBuffer.length < 4) {
        throw new Error(`Generated PDF buffer is too small to be valid (${pdfBuffer.length} bytes)`);
      }

      const firstByte = pdfBuffer[0];
      const secondByte = pdfBuffer[1];
      const thirdByte = pdfBuffer[2];
      const fourthByte = pdfBuffer[3];

      // Check for PDF magic bytes: %PDF
      if (firstByte !== 0x25 || secondByte !== 0x50 || thirdByte !== 0x44 || fourthByte !== 0x46) {
        // Log first few bytes for debugging
        const headerBytes = Array.from(pdfBuffer.slice(0, 50))
          .map(b => '0x' + b.toString(16).padStart(2, '0'))
          .join(' ');
        logger.error(`Invalid PDF header from URL for ${worksheetCode}. First 50 bytes: ${headerBytes}`);

        // Try to read as string to see if it's an error message
        try {
          const errorText = pdfBuffer.toString('utf8', 0, Math.min(1000, pdfBuffer.length));
          logger.error(`PDF buffer content as text: ${errorText.substring(0, 500)}`);
          if (errorText.includes('error') || errorText.includes('Error') || errorText.includes('failed')) {
            throw new Error(`PDF generation failed: ${errorText.substring(0, 300)}`);
          }
        } catch (e) {
          // If parsing fails, continue with generic error
        }

        throw new Error(`Generated buffer does not appear to be a valid PDF (missing %PDF header). First bytes: ${firstByte.toString(16)} ${secondByte.toString(16)} ${thirdByte.toString(16)} ${fourthByte.toString(16)}`);
      }

      logger.info(`✅ PDF generated successfully from URL for worksheet: ${worksheetCode} (${pdfBuffer.length} bytes)`);
      return pdfBuffer;
    } catch (error) {
      logger.error(`❌ Error generating PDF from URL for worksheet ${worksheetCode}:`, error);
      throw new Error(`Failed to generate PDF from URL: ${error.message}`);
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  /**
   * Generate PDF from template file
   * @param {Object} options - PDF generation options
   * @param {string} options.worksheetCode - Worksheet code (e.g., 'HK-PC1')
   * @param {Object} options.data - Data to fill in template
   * @param {Object} options.pdfOptions - Puppeteer PDF options
   * @returns {Promise<Buffer>} PDF buffer
   */
  static async generatePdfFromTemplate(options = {}) {
    const {
      worksheetCode,
      data = {},
      pdfOptions = {},
    } = options;

    if (!worksheetCode) {
      throw new Error('Worksheet code is required');
    }

    // Check if template exists
    if (!WorksheetTemplateService.templateExists(worksheetCode)) {
      throw new Error(`Template not found for worksheet: ${worksheetCode}`);
    }

    // Load template
    const template = await WorksheetTemplateService.loadTemplate(worksheetCode);

    // Render template with data
    const html = WorksheetTemplateService.renderTemplate(template, data);

    // Generate PDF
    return await this.generatePdfFromHtml({
      html,
      worksheetCode,
      pdfOptions,
    });
  }

  /**
   * Generate PDF with enhanced styling for worksheet forms
   * Adds custom CSS to ensure perfect rendering
   * @param {Object} options - PDF generation options
   * @param {string} options.html - HTML content (optional if using template)
   * @param {string} options.worksheetCode - Worksheet code
   * @param {Object} options.data - Data for template (if using template)
   * @param {Object} options.pdfOptions - Puppeteer PDF options
   * @returns {Promise<Buffer>} PDF buffer
   */
  static async generateWorksheetPdf(options = {}) {
    const {
      html,
      worksheetCode = 'worksheet',
      data = {},
      pdfOptions = {},
    } = options;

    // If no HTML provided, try to use template
    if (!html && worksheetCode) {
      logger.info(`🔍 Checking for template: ${worksheetCode}`);

      // Get template path first so it's available for both success and error logging
      const templatePath = WorksheetTemplateService.getTemplatePath(worksheetCode);
      const exists = WorksheetTemplateService.templateExists(worksheetCode);

      logger.info(`🔍 Template path: ${templatePath}`);
      logger.info(`🔍 Template exists: ${exists}`);

      if (exists) {
        logger.info(`📄 Using template for ${worksheetCode}`);
        return await this.generatePdfFromTemplate({
          worksheetCode,
          data,
          pdfOptions,
        });
      } else {
        logger.warn(`⚠️ Template not found for ${worksheetCode} at ${templatePath}`);
      }
    }

    if (!html) {
      throw new Error('HTML content is required or provide a valid worksheet code with template');
    }

    // If HTML is a complete document (has <!DOCTYPE html>), skip enhancement
    // Frontend-rendered PDFs already have all styles included
    const isCompleteDocument = html.trim().startsWith('<!DOCTYPE html>');
    const enhancedHtml = isCompleteDocument ? html : this.enhanceHtmlForPdf(html);

    return await this.generatePdfFromHtml({
      html: enhancedHtml,
      worksheetCode,
      pdfOptions,
    });
  }

  /**
   * Enhance HTML with PDF-optimized CSS
   * @param {string} html - Original HTML
   * @returns {string} Enhanced HTML
   */
  static enhanceHtmlForPdf(html) {
    const pdfStyles = `
      <style>
        /* PDF Print Optimization */
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }

        /* Ensure all colors are preserved */
        body {
          -webkit-print-color-adjust: exact !important;
          color-adjust: exact !important;
          print-color-adjust: exact !important;
          background: white !important;
        }

        /* Table styling preservation */
        table {
          border-collapse: collapse !important;
          width: 100% !important;
        }

        td, th {
          border: 1px solid #9ca3af !important;
          padding: 4px 8px !important;
        }

        /* Input field styling */
        input, textarea, select {
          border: 1px solid #9ca3af !important;
          padding: 4px 8px !important;
          font-size: 12px !important;
          font-family: Arial, sans-serif !important;
        }

        /* Ensure background colors are printed */
        .bg-gray-200, .bg-gray-300, .bg-gray-400, .bg-gray-500, .bg-gray-600 {
          -webkit-print-color-adjust: exact !important;
          color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        /* Prevent page breaks inside important sections */
        .statement-section, .form-section {
          page-break-inside: avoid;
        }

        /* Font rendering */
        * {
          font-family: 'Arial', 'Segoe UI', sans-serif !important;
        }

        /* Remove interactive elements */
        button, .ant-btn {
          display: none !important;
        }

        /* Ensure proper text rendering */
        span, div, p, td, th {
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
      </style>
    `;

    // Insert styles before closing </head> or at the beginning of <body>
    if (html.includes('</head>')) {
      return html.replace('</head>', `${pdfStyles}</head>`);
    } else if (html.includes('<body>')) {
      return html.replace('<body>', `<body>${pdfStyles}`);
    } else {
      return `${pdfStyles}${html}`;
    }
  }

  /**
   * Validate worksheet code
   * @param {string} worksheetCode - Worksheet code to validate
   * @returns {boolean} True if valid
   */
  static isValidWorksheetCode(worksheetCode) {
    const validCodes = [
      'HK-E', 'HK-E1', 'HK-E2', 'HK-C14', 'HK-C15', 'HK-C16', 'HK-C16A',
      'HK-PC1', 'HK-PC1A', 'HK-PC2', 'HK-PC3', 'HK-PC4', 'HK-PC5', 'HK-PC6',
      'HK-PC7', 'HK-PC8', 'HK-PC9', 'HK-PC9A', 'HK-PC10', 'HK-PC10A',
      'HK-PC10B', 'HK-PC10D', 'HK-PC11', 'HK-PC13', 'HK-PC14', 'HK-PC15',
      'HK-PC16', 'RK-T', 'RK-S', 'HK-F', 'HK-F1', 'HK-F2', 'HK-FIC',
      'HK-J', 'HK-M', 'HK-O', 'HK-P', 'HK', 'SCH DI', 'HK-C15/SCH INT',
      'SCH DEEMED INT', 'HK-C16/SCH RI'
    ];
    return validCodes.includes(worksheetCode);
  }
}

module.exports = WorksheetPdfService;

