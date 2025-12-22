const express = require('express');
const router = express.Router();
const ApiResponse = require('../utils/apiResponse');
const controller = require('../controllers/unabsorbedLossController');

/**
 * Unabsorbed Loss Routes
 * Base path: /api/unabsorbed-loss
 */

// Create or update unabsorbed loss record
// POST /api/unabsorbed-loss
router.post('/', ApiResponse.asyncHandler(controller.createOrUpdate));

// Get unabsorbed loss record by tax filing ID
// GET /api/unabsorbed-loss?taxFilingId=xxx
router.get('/', ApiResponse.asyncHandler(controller.getByTaxFiling));

// Get unabsorbed loss records by client ID
// GET /api/unabsorbed-loss/client/:clientId
router.get('/client/:clientId', ApiResponse.asyncHandler(controller.getByClient));

// Get carry forward amounts from previous year
// GET /api/unabsorbed-loss/carry-forward?clientId=xxx&currentTaxYear=2024
router.get('/carry-forward', ApiResponse.asyncHandler(controller.getCarryForward));

// Initialize unabsorbed loss record with carry forward
// POST /api/unabsorbed-loss/initialize
router.post('/initialize', ApiResponse.asyncHandler(controller.initialize));

// Update a specific entry within the record
// PUT /api/unabsorbed-loss/entry
router.put('/entry', ApiResponse.asyncHandler(controller.updateEntry));

// Delete unabsorbed loss record
// DELETE /api/unabsorbed-loss/:id
router.delete('/:id', ApiResponse.asyncHandler(controller.remove));

module.exports = router;




