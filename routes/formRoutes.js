const express = require('express');
const router = express.Router();
const {
    getFormTemplate,
    getAllTemplates,
    createFormTemplate,
    updateFormTemplate,
    deleteFormTemplate
} = require('../controllers/formTemplateController');
const {
    saveFormSubmission,
    getFormSubmission,
    getSubmissionByYear,
    getLatestSubmission,
    getAllSubmissions,
    deleteFormSubmission
} = require('../controllers/formSubmissionController');
const { auth, authorize } = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(auth);

// Template routes
router.route('/templates')
    .get(getAllTemplates)
    .post(authorize('admin', 'tax_preparer'), createFormTemplate);

router.route('/templates/:id')
    .get(getFormTemplate)
    .put(authorize('admin', 'tax_preparer'), updateFormTemplate)
    .delete(authorize('admin'), deleteFormTemplate);

// Submission routes
router.route('/submissions')
    .get(getAllSubmissions)
    .post(saveFormSubmission);

router.get('/submissions/latest', getLatestSubmission);

router.get('/submissions/year/:year', getSubmissionByYear);

router.route('/submissions/:id')
    .get(getFormSubmission)
    .delete(deleteFormSubmission);

module.exports = router;
