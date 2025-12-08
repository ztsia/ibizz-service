const express = require('express');
const multer = require('multer');
const {
  analyzeTax,
  analyzeBalanceSheet,
  checkSection39,
  queryRAG,
  performBatchAnalysis,
  getAnalysisHistory,
  getAnalysisById,
  deleteAnalysis,
  exportAnalysisResults,
  getAnalysisStats,
} = require('../controllers/aiAnalysisController');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Configure multer for memory storage (if needed for any file uploads in analysis)
const storage = multer.memoryStorage();
const upload = multer({ storage });

/**
 * @route   POST /api/ai/analysis/tax
 * @desc    Analyze tax items for allowability and compliance
 * @access  Private
 */
router.post('/tax', auth, analyzeTax);

/**
 * @route   POST /api/ai/analysis/balance-sheet
 * @desc    Analyze balance sheet for discrepancies and compliance
 * @access  Private
 */
router.post('/balance-sheet', auth, analyzeBalanceSheet);

/**
 * @route   POST /api/ai/analysis/section39
 * @desc    Check Section 39 eligibility for expenses
 * @access  Private
 */
router.post('/section39', auth, checkSection39);

/**
 * @route   POST /api/ai/analysis/rag
 * @desc    Query RAG engine for tax analysis
 * @access  Private
 */
router.post('/rag', auth, queryRAG);

/**
 * @route   POST /api/ai/analysis/batch
 * @desc    Perform batch analysis on multiple tax items
 * @access  Private
 */
router.post('/batch', auth, performBatchAnalysis);

/**
 * @route   GET /api/ai/analysis/history
 * @desc    Get analysis history for the authenticated user
 * @access  Private
 */
router.get('/history', auth, getAnalysisHistory);

/**
 * @route   GET /api/ai/analysis/stats/summary
 * @desc    Get analysis statistics summary
 * @access  Private
 */
router.get('/stats/summary', auth, getAnalysisStats);

/**
 * @route   GET /api/ai/analysis/:analysisId
 * @desc    Get specific analysis result by ID
 * @access  Private
 */
router.get('/:analysisId', auth, getAnalysisById);

/**
 * @route   DELETE /api/ai/analysis/:analysisId
 * @desc    Delete specific analysis result
 * @access  Private
 */
router.delete('/:analysisId', auth, deleteAnalysis);

/**
 * @route   POST /api/ai/analysis/:analysisId/export
 * @desc    Export analysis results in various formats
 * @access  Private
 */
router.post('/:analysisId/export', auth, exportAnalysisResults);

module.exports = router;

