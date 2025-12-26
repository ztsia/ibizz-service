const express = require('express');
const { createFixedAssetsRecords } = require('../controllers/fixedAssetsAIController');
const { auth } = require('../middleware/auth');

const router = express.Router();

/**
 * @route POST /api/fixed-assets-ai/create
 * @desc Create Fixed Assets, Hire Purchase, and Capital Allowance records from AI extraction
 * @body {Array} fixedAssets - Fixed Assets to create
 * @body {Array} hirePurchaseAssets - Hire Purchase assets to create
 * @body {Array} capitalAllowanceAssets - Capital Allowance assets to create
 * @body {string} taxFilingId - Tax filing ID
 * @body {string} clientId - Client ID
 */
router.post('/create', auth, createFixedAssetsRecords);

module.exports = router;

