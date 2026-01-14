const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const controller = require('../controllers/notesToAccountController');

// Apply authentication to all routes
router.use(protect);

// Create a new note
router.post('/', authorize('admin', 'tax_preparer'), controller.create);

// List notes with pagination and search
router.get('/', controller.list);

// Get notes grouped by itemIdOrKey
router.get('/grouped', controller.listGrouped);

// Get all parent NotesToAccount records (without details)
router.get('/parents', controller.listParents);

// Get notes by itemIdOrKey
router.get('/by-item', controller.listByItem);

// Export Notes to Account as PDF
router.get('/export-pdf', controller.exportPdf);

// Reorder notes
router.post('/reorder', authorize('admin', 'tax_preparer'), controller.reorder);

// Reorder parent notes
router.post('/reorder-parents', authorize('admin', 'tax_preparer'), controller.reorderParents);

// Bulk delete notes
router.delete('/bulk', authorize('admin', 'tax_preparer'), controller.bulkDelete);

// Update note by id
router.put('/:id', authorize('admin', 'tax_preparer'), controller.update);

// Delete note by id
router.delete('/:id', authorize('admin', 'tax_preparer'), controller.remove);

module.exports = router;

