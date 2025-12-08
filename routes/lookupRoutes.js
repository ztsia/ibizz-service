const express = require('express');
const router = express.Router();
const { auth: protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/lookupController');

// Read-only endpoints: public for development/convenience
router.get('/groups', ctrl.listGroups);
router.get('/groups/:slug', ctrl.getGroup);
router.get('/data/:slug', ctrl.listItems);
router.get('/data/:slug/row/:rowId', ctrl.getItem);
router.get('/columns/:slug', ctrl.getColumns);
router.get('/schema/:slug', ctrl.getSchema);

// Write endpoints: require authentication & admin
router.use(protect);
router.post('/groups', authorize('admin'), ctrl.createGroup);
router.put('/groups/:slug', authorize('admin'), ctrl.updateGroup);
router.delete('/groups/:slug', authorize('admin'), ctrl.deleteGroup);
router.post('/data/:slug', authorize('admin'), ctrl.createItem);
router.put('/data/:slug/row/:rowId', authorize('admin'), ctrl.updateItem);
router.delete('/data/:slug/row/:rowId', authorize('admin'), ctrl.deleteItem);

module.exports = router;
