const express = require('express');
const router = express.Router();
const { TaxFilingRepository, TaxFilingWorkflowRepository, ClientRepository } = require('../repositories');
const { calculateAllDueDates, getDueDateLabel, getUrgencyLevel } = require('../utils/dueDateCalculator');
const ApiResponse = require('../utils/apiResponse');

/**
 * Helper to get financial period - tries multiple sources:
 * 1. TaxFilingWorkflow.selectedAccountingPeriod.accountingPeriod (from tax filing creation)
 * 2. Client.financialPeriod (from client record)
 * @param {string} taxFilingId - Tax filing ID
 * @param {string} clientId - Client ID (optional, for fallback)
 * @returns {Promise<string|null>} Financial period string or null
 */
async function getFinancialPeriod(taxFilingId, clientId = null) {
  // Try 1: Get from TaxFilingWorkflow (most reliable - user selected during creation)
  const workflowRepo = new TaxFilingWorkflowRepository();
  const workflow = await workflowRepo.getWorkflowByTaxFilingId(taxFilingId);
  
  if (workflow?.selectedAccountingPeriod?.accountingPeriod) {
    const { startDate, endDate } = workflow.selectedAccountingPeriod.accountingPeriod;
    if (startDate && endDate) {
      return `${startDate} - ${endDate}`;
    }
  }
  
  // Try 2: Get from Client record (fallback)
  if (clientId) {
    const clientRepo = new ClientRepository();
    const client = await clientRepo.findById(clientId);
    if (client?.financialPeriod) {
      return client.financialPeriod; // Already in "YYYY-MM-DD to YYYY-MM-DD" format
    }
  }
  
  return null;
}

/**
 * @route   GET /api/due-dates/upcoming
 * @desc    Get upcoming due dates (next N due dates sorted by date)
 * @access  Private
 */
router.get('/upcoming', ApiResponse.asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit) || 10;
  
  const taxFilingRepo = new TaxFilingRepository();
  const upcomingDueDates = await taxFilingRepo.getUpcomingDueDates(limit);
  
  // Add urgency level to each item
  const enrichedData = upcomingDueDates.map(item => ({
    ...item,
    urgency: getUrgencyLevel(item.daysRemaining)
  }));
  
  return ApiResponse.success(res, enrichedData, 'Upcoming due dates retrieved successfully');
}));

/**
 * @route   GET /api/due-dates/due-soon
 * @desc    Get due dates within specified days (default 30)
 * @access  Private
 */
router.get('/due-soon', ApiResponse.asyncHandler(async (req, res) => {
  const daysAhead = parseInt(req.query.days) || 30;
  
  const taxFilingRepo = new TaxFilingRepository();
  const dueSoonItems = await taxFilingRepo.getDueSoon(daysAhead);
  
  // Add urgency level to each item
  const enrichedData = dueSoonItems.map(item => ({
    ...item,
    urgency: getUrgencyLevel(item.daysRemaining)
  }));
  
  return ApiResponse.success(res, enrichedData, 'Due soon items retrieved successfully');
}));

/**
 * @route   GET /api/due-dates/calendar/:year/:month
 * @desc    Get due dates for a specific calendar month
 * @access  Private
 */
router.get('/calendar/:year/:month', ApiResponse.asyncHandler(async (req, res) => {
  const year = parseInt(req.params.year);
  const month = parseInt(req.params.month);
  
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return ApiResponse.error(res, 'INVALID_DATE', 'Invalid year or month');
  }
  
  const taxFilingRepo = new TaxFilingRepository();
  const calendarDueDates = await taxFilingRepo.getDueDatesByMonth(year, month);
  
  // Group by date for calendar display
  const byDate = {};
  calendarDueDates.forEach(item => {
    const dateKey = item.dateString;
    if (!byDate[dateKey]) {
      byDate[dateKey] = [];
    }
    byDate[dateKey].push({
      ...item,
      urgency: getUrgencyLevel(item.daysRemaining)
    });
  });
  
  return ApiResponse.success(res, {
    year,
    month,
    dueDates: calendarDueDates,
    byDate
  }, 'Calendar due dates retrieved successfully');
}));

/**
 * @route   POST /api/due-dates/calculate/:taxFilingId
 * @desc    Calculate and save due dates for a tax filing
 * @access  Private
 */
router.post('/calculate/:taxFilingId', ApiResponse.asyncHandler(async (req, res) => {
  const { taxFilingId } = req.params;
  
  const taxFilingRepo = new TaxFilingRepository();
  
  // Get the tax filing
  const taxFiling = await taxFilingRepo.findById(taxFilingId);
  if (!taxFiling) {
    return ApiResponse.error(res, 'NOT_FOUND', 'Tax filing not found');
  }
  
  // Get financial period (tries workflow first, then client record)
  const clientId = taxFiling.clientId?._id || taxFiling.clientId;
  const financialPeriod = await getFinancialPeriod(taxFilingId, clientId);
  if (!financialPeriod) {
    return ApiResponse.error(res, 'MISSING_DATA', 'Financial period not found in workflow or client record');
  }
  
  // Calculate due dates
  const calculatedDueDates = calculateAllDueDates(financialPeriod, taxFiling.taxYear);
  if (!calculatedDueDates) {
    return ApiResponse.error(res, 'CALCULATION_ERROR', 'Failed to calculate due dates');
  }
  
  // Prepare due dates object for storage
  const dueDates = {
    formC: calculatedDueDates.formC,
    cp204Original: calculatedDueDates.cp204Original,
    cp204Revision6: calculatedDueDates.cp204Revision6,
    cp204Revision9: calculatedDueDates.cp204Revision9,
    cp204Revision11: calculatedDueDates.cp204Revision11
  };
  
  const basisPeriod = calculatedDueDates.basisPeriod;
  
  // Update the tax filing with due dates
  await taxFilingRepo.updateDueDates(taxFilingId, dueDates, basisPeriod);
  
  return ApiResponse.success(res, {
    taxFilingId,
    dueDates,
    basisPeriod,
    fyeMonth: calculatedDueDates.fyeMonth,
    fyeYear: calculatedDueDates.fyeYear
  }, 'Due dates calculated and saved successfully');
}));

/**
 * @route   POST /api/due-dates/calculate-all
 * @desc    Calculate and save due dates for all filings without due dates
 * @access  Private (Admin only)
 */
router.post('/calculate-all', ApiResponse.asyncHandler(async (req, res) => {
  const taxFilingRepo = new TaxFilingRepository();
  
  // Find all filings without due dates
  const filingsWithoutDueDates = await taxFilingRepo.find({
    $or: [
      { 'dueDates.formC': { $exists: false } },
      { 'dueDates.formC': null }
    ]
  });
  
  let successCount = 0;
  let errorCount = 0;
  const errors = [];
  
  for (const filing of filingsWithoutDueDates) {
    try {
      // Get financial period (tries workflow first, then client record)
      const clientId = filing.clientId?._id || filing.clientId;
      const financialPeriod = await getFinancialPeriod(filing._id, clientId);
      
      if (!financialPeriod) {
        errorCount++;
        errors.push({ filingId: filing._id, error: 'Financial period not found in workflow or client' });
        continue;
      }
      
      const calculatedDueDates = calculateAllDueDates(financialPeriod, filing.taxYear);
      if (!calculatedDueDates) {
        errorCount++;
        errors.push({ filingId: filing._id, error: 'Failed to calculate due dates' });
        continue;
      }
      
      const dueDates = {
        formC: calculatedDueDates.formC,
        cp204Original: calculatedDueDates.cp204Original,
        cp204Revision6: calculatedDueDates.cp204Revision6,
        cp204Revision9: calculatedDueDates.cp204Revision9,
        cp204Revision11: calculatedDueDates.cp204Revision11
      };
      
      await taxFilingRepo.updateDueDates(filing._id, dueDates, calculatedDueDates.basisPeriod);
      successCount++;
    } catch (error) {
      errorCount++;
      errors.push({ filingId: filing._id, error: error.message });
    }
  }
  
  return ApiResponse.success(res, {
    totalProcessed: filingsWithoutDueDates.length,
    successCount,
    errorCount,
    errors: errors.slice(0, 10) // Only return first 10 errors
  }, 'Due dates calculation completed');
}));

/**
 * @route   GET /api/due-dates/labels
 * @desc    Get due date type labels
 * @access  Public
 */
router.get('/labels', (req, res) => {
  const labels = {
    formC: getDueDateLabel('formC'),
    cp204Original: getDueDateLabel('cp204Original'),
    cp204Revision6: getDueDateLabel('cp204Revision6'),
    cp204Revision9: getDueDateLabel('cp204Revision9'),
    cp204Revision11: getDueDateLabel('cp204Revision11')
  };
  
  return ApiResponse.success(res, labels, 'Due date labels retrieved');
});

module.exports = router;

