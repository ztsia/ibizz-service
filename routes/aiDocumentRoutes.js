const express = require('express');
const multer = require('multer');
const {
  classifyDocument,
  classifyBatchDocuments,
  extractText,
  getSupportedTypes,
  getDocumentHistory,
  getDocumentById,
  deleteDocument,
  reprocessDocument,
  analyzeDocument,
  compareDocuments,
  getDocumentStats,
  validateDocument,
  classifyExcelSheets,
  extractExcelData,
  extractExcelDataStream,
  extractDividendIncome,
  extractInterestIncome,
  extractRentalIncome,
  getExtractionJob,
  getExtractionJobs,
  cancelExtractionJob,
  getActiveJobByTaxFilingId,
  cancelJobByTaxFilingId,
  streamJobProgress,
} = require('../controllers/aiDocumentController');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5, // Maximum 5 files
  },
});

/**
 * @route   POST /api/ai/documents/classify
 * @desc    Classify a single uploaded document
 * @access  Private
 */
router.post('/classify', auth, upload.single('document'), classifyDocument);

/**
 * @route   POST /api/ai/documents/classify/batch
 * @desc    Classify multiple uploaded documents
 * @access  Private
 */
router.post('/classify/batch', auth, upload.array('documents', 5), classifyBatchDocuments);

/**
 * @route   POST /api/ai/documents/extract
 * @desc    Extract text and data from uploaded document
 * @access  Private
 */
router.post('/extract', auth, upload.single('document'), extractText);

/**
 * @route   GET /api/ai/documents/types
 * @desc    Get list of supported document types
 * @access  Private
 */
router.get('/types', auth, getSupportedTypes);

/**
 * @route   GET /api/ai/documents/history
 * @desc    Get document processing history for the authenticated user
 * @access  Private
 */
router.get('/history', auth, getDocumentHistory);

/**
 * @route   POST /api/ai/documents/analyze
 * @desc    Analyze document content for tax-related information
 * @access  Private
 */
router.post('/analyze', auth, upload.single('document'), analyzeDocument);

/**
 * @route   POST /api/ai/documents/compare
 * @desc    Compare two documents for similarities and differences
 * @access  Private
 */
router.post('/compare', auth, upload.array('documents', 2), compareDocuments);

/**
 * @route   GET /api/ai/documents/stats/summary
 * @desc    Get document processing statistics summary
 * @access  Private
 */
router.get('/stats/summary', auth, getDocumentStats);

/**
 * @route   POST /api/ai/documents/validate
 * @desc    Validate document format and content before processing
 * @access  Private
 */
router.post('/validate', auth, upload.single('document'), validateDocument);

/**
 * @route   POST /api/ai/documents/classify-excel-sheets
 * @desc    Classify all sheets in an uploaded Excel file
 * @access  Private
 */
router.post('/classify-excel-sheets', auth, upload.single('document'), classifyExcelSheets);

/**
 * @route   POST /api/ai/documents/extract-excel-data
 * @desc    Extract financial data from Excel file
 * @access  Private
 */
router.post('/extract-excel-data', auth, upload.single('document'), extractExcelData);

/**
 * @route   POST /api/ai/documents/extract-excel-data-stream
 * @desc    Extract financial data from Excel file with SSE progress streaming
 * @access  Private
 */
router.post('/extract-excel-data-stream', auth, upload.single('document'), extractExcelDataStream);

/**
 * @route   POST /api/ai/documents/extract-dividend-income
 * @desc    Extract dividend income data from Excel file
 * @access  Private
 */
router.post('/extract-dividend-income', auth, upload.single('document'), extractDividendIncome);

/**
 * @route   POST /api/ai/documents/extract-interest-income
 * @desc    Extract interest income data from Excel file
 * @access  Private
 */
router.post('/extract-interest-income', auth, upload.single('document'), extractInterestIncome);

/**
 * @route   POST /api/ai/documents/extract-rental-income
 * @desc    Extract rental income data from Excel file
 * @access  Private
 */
router.post('/extract-rental-income', auth, upload.single('document'), extractRentalIncome);

/**
 * @route   GET /api/ai/documents/extraction-jobs
 * @desc    Get user's extraction jobs
 * @access  Private
 */
router.get('/extraction-jobs', auth, getExtractionJobs);

/**
 * @route   GET /api/ai/documents/extraction-jobs/tax-filing/:taxFilingId/active
 * @desc    Get active extraction job by tax filing ID
 * @access  Private
 */
router.get('/extraction-jobs/tax-filing/:taxFilingId/active', auth, getActiveJobByTaxFilingId);

/**
 * @route   POST /api/ai/documents/extraction-jobs/tax-filing/:taxFilingId/cancel
 * @desc    Cancel active extraction job by tax filing ID
 * @access  Private
 */
router.post('/extraction-jobs/tax-filing/:taxFilingId/cancel', auth, cancelJobByTaxFilingId);

/**
 * @route   GET /api/ai/documents/extraction-jobs/:jobId/stream
 * @desc    Stream extraction job progress via SSE
 * @access  Private
 */
router.get('/extraction-jobs/:jobId/stream', auth, streamJobProgress);

/**
 * @route   POST /api/ai/documents/extraction-jobs/:jobId/cancel
 * @desc    Cancel an extraction job
 * @access  Private
 */
router.post('/extraction-jobs/:jobId/cancel', auth, cancelExtractionJob);

/**
 * @route   GET /api/ai/documents/extraction-jobs/:jobId
 * @desc    Get extraction job by ID
 * @access  Private
 */
router.get('/extraction-jobs/:jobId', auth, getExtractionJob);

/**
 * @route   GET /api/ai/documents/:documentId
 * @desc    Get specific document processing result by ID
 * @access  Private
 */
router.get('/:documentId', auth, getDocumentById);

/**
 * @route   DELETE /api/ai/documents/:documentId
 * @desc    Delete specific document and its processing results
 * @access  Private
 */
router.delete('/:documentId', auth, deleteDocument);

/**
 * @route   POST /api/ai/documents/:documentId/reprocess
 * @desc    Reprocess a previously uploaded document
 * @access  Private
 */
router.post('/:documentId/reprocess', auth, reprocessDocument);

module.exports = router;

