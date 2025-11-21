const express = require('express');
const {
  getClientHistory,
  getFieldHistory,
  getUserChangeHistory,
  getChangeStats
} = require('../controllers/clientHistoryController');
const { auth } = require('../middleware/auth');
const actionLogger = require('../middleware/actionLogger');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(auth);

// Client history routes
router.get('/clients/:clientId/history', actionLogger, getClientHistory);
router.get('/clients/:clientId/history/field/:fieldName', actionLogger, getFieldHistory);
router.get('/clients/:clientId/history/stats', actionLogger, getChangeStats);

// User change history routes
router.get('/users/:userId/client-changes', actionLogger, getUserChangeHistory);

module.exports = router;