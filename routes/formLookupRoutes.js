const express = require('express');
const router = express.Router();
const {
    listItems,
    getItem,
    createItem,
    updateItem,
    deleteItem,
    deleteItems,
    getTableColumns
} = require('../controllers/formLookupController');
const { auth } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(auth);

// Get table schema/columns
router.get('/schema/:slug', getTableColumns);

// List items with pagination and search
router.get('/data/:slug', listItems);

// Get single item
router.get('/data/:slug/:id', getItem);

// Create new item
router.post('/data/:slug', createItem);

// Update item
router.put('/data/:slug/row/:id', updateItem);

// Delete single item
router.delete('/data/:slug/:id', deleteItem);

// Batch delete items
router.post('/data/:slug/batch-delete', deleteItems);

module.exports = router;
