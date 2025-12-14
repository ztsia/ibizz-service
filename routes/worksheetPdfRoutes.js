const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const WorksheetPdfService = require('../services/worksheetPdfService');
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

module.exports = router;

