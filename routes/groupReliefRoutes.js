const express = require('express');
const router = express.Router();
const ApiResponse = require('../utils/apiResponse');
const controller = require('../controllers/groupReliefController');

// Optionally add auth middleware if present in the codebase
// const { requireAuth } = require('../middleware/auth');

router.post('/', ApiResponse.asyncHandler(controller.create));
router.get('/', ApiResponse.asyncHandler(controller.listByTaxFiling));
router.put('/:id', ApiResponse.asyncHandler(controller.update));
router.delete('/:id', ApiResponse.asyncHandler(controller.remove));

module.exports = router;