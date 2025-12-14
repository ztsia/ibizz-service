const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const WorksheetPdfService = require('../services/worksheetPdfService');
const TaxComputationService = require('../services/taxComputationService');
const { auth } = require('../middleware/auth');
const ApiResponse = require('../utils/apiResponse');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

const router = express.Router();

// All routes require authentication
router.use(auth);

/**
 * @route POST /api/worksheets/pdf/generate
 * @desc Generate PDF from HTML content for a worksheet
 * @body {string} html - HTML content to convert to PDF
 * @body {string} worksheetCode - Worksheet code (e.g., 'HK-E', 'HK-PC1')
 * @body {Object} pdfOptions - Optional Puppeteer PDF options
 * @returns {Buffer} PDF file buffer
 */
router.post(
  '/generate',
  [
    body('html')
      .optional()
      .isString()
      .withMessage('HTML content must be a string'),
    body('worksheetCode')
      .notEmpty()
      .withMessage('Worksheet code is required')
      .isString()
      .withMessage('Worksheet code must be a string'),
    body('data')
      .optional()
      .isObject()
      .withMessage('Data must be an object'),
    body('pdfOptions')
      .optional()
      .isObject()
      .withMessage('PDF options must be an object'),
  ],
  async (req, res) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, errors.array(), 'Validation failed');
      }

      const { html, worksheetCode, pdfOptions = {}, data = {} } = req.body;

      if (!worksheetCode) {
        return ApiResponse.validationError(res, [{ msg: 'Worksheet code is required' }], 'Validation failed');
      }

      logger.info(`📄 Generating PDF for worksheet: ${worksheetCode}${html ? ' (with HTML)' : ' (using template)'}`);

      // Generate PDF - will use template if no HTML provided
      const pdfBuffer = await WorksheetPdfService.generateWorksheetPdf({
        html,
        worksheetCode,
        data,
        pdfOptions,
      });

      // Set response headers
      const filename = `${worksheetCode}_${new Date().toISOString().split('T')[0]}.pdf`;
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);

      // Send PDF buffer
      res.send(pdfBuffer);
    } catch (error) {
      logger.error('❌ Error generating worksheet PDF:', error);
      return ApiResponse.internalError(
        res,
        error.message || 'Failed to generate PDF',
        process.env.NODE_ENV === 'production' ? null : error.stack
      );
    }
  }
);

/**
 * @route POST /api/worksheets/pdf/generate-from-url
 * @desc Generate PDF from URL (alternative method)
 * @body {string} url - URL to render and convert to PDF
 * @body {string} worksheetCode - Worksheet code
 * @body {Object} pdfOptions - Optional Puppeteer PDF options
 * @body {string} waitForSelector - Optional CSS selector to wait for before generating PDF
 * @returns {Buffer} PDF file buffer
 */
router.post(
  '/generate-from-url',
  [
    body('url')
      .notEmpty()
      .withMessage('URL is required')
      .isURL()
      .withMessage('URL must be a valid URL'),
    body('worksheetCode')
      .optional()
      .isString()
      .withMessage('Worksheet code must be a string'),
    body('pdfOptions')
      .optional()
      .isObject()
      .withMessage('PDF options must be an object'),
    body('waitForSelector')
      .optional()
      .isString()
      .withMessage('Wait for selector must be a string'),
  ],
  async (req, res) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, errors.array(), 'Validation failed');
      }

      const {
        url,
        worksheetCode = 'worksheet',
        pdfOptions = {},
        waitForSelector = null,
      } = req.body;

      logger.info(`📄 Generating PDF from URL for worksheet: ${worksheetCode}`);

      // Generate PDF from URL
      const pdfBuffer = await WorksheetPdfService.generatePdfFromUrl({
        url,
        worksheetCode,
        pdfOptions,
        waitForSelector,
      });

      // Set response headers
      const filename = `${worksheetCode}_${new Date().toISOString().split('T')[0]}.pdf`;
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);

      // Send PDF buffer
      res.send(pdfBuffer);
    } catch (error) {
      logger.error('❌ Error generating worksheet PDF from URL:', error);
      return ApiResponse.internalError(
        res,
        error.message || 'Failed to generate PDF from URL',
        process.env.NODE_ENV === 'production' ? null : error.stack
      );
    }
  }
);

/**
 * @route POST /api/worksheets/pdf/tax-computation
 * @desc Generate tax computation PDF
 * @body {string} taxFilingId - Tax filing ID
 * @body {string} templateType - Template type ('investment-holding' or 'abc')
 * @body {Object} pdfOptions - Optional Puppeteer PDF options
 * @returns {Buffer} PDF file buffer
 */
router.post(
  '/tax-computation',
  [
    body('taxFilingId')
      .notEmpty()
      .withMessage('Tax filing ID is required')
      .isString()
      .withMessage('Tax filing ID must be a string'),
    body('templateType')
      .optional()
      .isIn(['investment-holding', 'abc'])
      .withMessage('Template type must be either "investment-holding" or "abc"'),
    body('pdfOptions')
      .optional()
      .isObject()
      .withMessage('PDF options must be an object'),
  ],
  async (req, res) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, errors.array(), 'Validation failed');
      }

      const { taxFilingId, templateType = 'investment-holding', pdfOptions = {} } = req.body;

      logger.info(`📄 Generating tax computation PDF for tax filing: ${taxFilingId} (template: ${templateType})`);

      // Get tax computation data
      const computationData = await TaxComputationService.getTaxComputationData(taxFilingId);

      // Format numbers for display
      const formatNumber = (num) => {
        if (num === null || num === undefined) return '0';
        const value = Number(num);
        if (value === 0) return '0';
        return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      };

      // Format negative numbers with parentheses (for expenses)
      const formatNegativeNumber = (num) => {
        if (num === null || num === undefined) return '0';
        const value = Number(num);
        if (value === 0) return '0';
        if (value < 0) {
          return `(${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })})`;
        }
        return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      };

      // Format nested objects
      const formattedData = {
        ...computationData,
        companyName: computationData.companyName || 'N/A',
        taxFileNumber: computationData.taxFileNumber || '',
        registrationNumber: computationData.registrationNumber || '',
        businessCode: computationData.businessCode || '',
        yearOfAssessment: computationData.yearOfAssessment || new Date().getFullYear(),
        basisPeriod: computationData.basisPeriod || '',
        businessIncome: {
          aggregateStatutoryIncome: formatNumber(computationData.businessIncome.aggregateStatutoryIncome),
          unabsorbedLosses: {
            balanceBroughtForward: formatNumber(computationData.businessIncome.unabsorbedLosses.balanceBroughtForward),
            amountAbsorbed: formatNumber(computationData.businessIncome.unabsorbedLosses.amountAbsorbed),
            balanceCarriedForward: formatNumber(computationData.businessIncome.unabsorbedLosses.balanceCarriedForward),
          },
        },
        dividendIncome: {
          gross: formatNumber(computationData.dividendIncome.gross),
          directExpenses: formatNumber(computationData.dividendIncome.directExpenses),
          net: formatNumber(computationData.dividendIncome.net),
        },
        interestIncome: {
          gross: formatNumber(computationData.interestIncome.gross),
          interestAllowable: formatNumber(computationData.interestIncome.interestAllowable),
          net: formatNumber(computationData.interestIncome.net),
          deemedInterest: formatNumber(computationData.interestIncome.deemedInterest),
        },
        rentalIncome: {
          gross: formatNumber(computationData.rentalIncome.gross),
          expenses: formatNegativeNumber(-computationData.rentalIncome.expenses),
          incentive: formatNegativeNumber(-computationData.rentalIncome.incentive),
          net: formatNumber(computationData.rentalIncome.net),
        },
        otherIncome: formatNumber(computationData.otherIncome),
        expenses: {
          qualifyingAgriculture: formatNumber(computationData.expenses.qualifyingAgriculture),
          section60F60H: formatNumber(computationData.expenses.section60F60H),
          total: formatNumber(computationData.expenses.total),
        },
        capitalAllowance: {
          unabsorbedBf: formatNumber(computationData.capitalAllowance.unabsorbedBf),
          currentYear: formatNumber(computationData.capitalAllowance.currentYear),
          absorbed: formatNumber(computationData.capitalAllowance.absorbed),
          unabsorbedCf: formatNumber(computationData.capitalAllowance.unabsorbedCf),
        },
        aggregateIncome: formatNumber(computationData.aggregateIncome),
        totalIncome: formatNumber(computationData.totalIncome),
        chargeableIncome: formatNumber(computationData.chargeableIncome),
        taxPayable: formatNumber(computationData.taxPayable),
      };

      // Determine worksheet code based on template type
      const worksheetCode = templateType === 'investment-holding' 
        ? 'tax-computation-investment-holding'
        : 'tax-computation-abc';

      // Generate PDF using template
      const pdfBuffer = await WorksheetPdfService.generateWorksheetPdf({
        worksheetCode,
        data: formattedData,
        pdfOptions: {
          format: 'A4',
          printBackground: true,
          margin: {
            top: '10mm',
            right: '10mm',
            bottom: '10mm',
            left: '10mm',
          },
          ...pdfOptions,
        },
      });

      // Set response headers
      const filename = `tax-computation-${templateType}_${new Date().toISOString().split('T')[0]}.pdf`;
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);

      // Send PDF buffer
      res.send(pdfBuffer);
    } catch (error) {
      logger.error('❌ Error generating tax computation PDF:', error);
      return ApiResponse.internalError(
        res,
        error.message || 'Failed to generate tax computation PDF',
        process.env.NODE_ENV === 'production' ? null : error.stack
      );
    }
  }
);

/**
 * @route POST /api/worksheets/pdf/tax-computation-data
 * @desc Get tax computation data as JSON (for preview)
 * @body {string} taxFilingId - Tax filing ID
 * @body {string} templateType - Template type ('investment-holding' or 'abc')
 * @returns {Object} Tax computation data as JSON
 */
router.post(
  '/tax-computation-data',
  [
    body('taxFilingId')
      .notEmpty()
      .withMessage('Tax filing ID is required')
      .isString()
      .withMessage('Tax filing ID must be a string'),
    body('templateType')
      .optional()
      .isIn(['investment-holding', 'abc'])
      .withMessage('Template type must be either "investment-holding" or "abc"'),
  ],
  async (req, res) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return ApiResponse.validationError(res, errors.array(), 'Validation failed');
      }

      const { taxFilingId, templateType = 'investment-holding' } = req.body;

      logger.info(`📊 Getting tax computation data for tax filing: ${taxFilingId} (template: ${templateType})`);

      // Get tax computation data
      const computationData = await TaxComputationService.getTaxComputationData(taxFilingId);

      // Return JSON data (not formatted for display, raw numbers)
      return res.status(200).json({
        success: true,
        data: computationData,
      });
    } catch (error) {
      logger.error('❌ Error getting tax computation data:', error);
      return ApiResponse.internalError(
        res,
        error.message || 'Failed to get tax computation data',
        process.env.NODE_ENV === 'production' ? null : error.stack
      );
    }
  }
);

module.exports = router;

