/**
 * Due Date Calculator Utility
 * 
 * Calculates tax filing due dates based on Financial Year End (FYE)
 * Reference: CP204_FormC_Due_Dates.md
 * 
 * Due dates are FIXED by LHDN regulations and cannot be edited.
 */

/**
 * Due Date Lookup Table
 * Key: FYE Month (1-12)
 * Values: { day, month } for each due date type
 * 
 * Note: Month values may exceed 12, indicating next year
 * e.g., month: 13 means January of next year
 */
const DUE_DATE_TABLE = {
  // January (31 Jan)
  1: {
    formC: { day: 31, month: 8 },           // 31-Aug (same year as FYE)
    cp204Original: { day: 1, month: 1 },    // 1-Jan (same year as FYE)
    cp204Revision6: { day: 31, month: 7 },  // 31-Jul (same year as FYE)
    cp204Revision9: { day: 31, month: 10 }, // 31-Oct (same year as FYE)
    cp204Revision11: { day: 31, month: 12 } // 31-Dec (same year as FYE)
  },
  // February (28/29 Feb)
  2: {
    formC: { day: 30, month: 9 },           // 30-Sep
    cp204Original: { day: 30, month: 1 },   // 29/30-Jan (use 30, will adjust for leap year)
    cp204Revision6: { day: 31, month: 8 },  // 31-Aug
    cp204Revision9: { day: 30, month: 11 }, // 30-Nov
    cp204Revision11: { day: 31, month: 13 } // 31-Jan (next year)
  },
  // March (31 Mar)
  3: {
    formC: { day: 31, month: 10 },          // 31-Oct
    cp204Original: { day: 1, month: 3 },    // 1-Mar
    cp204Revision6: { day: 30, month: 9 },  // 30-Sep
    cp204Revision9: { day: 31, month: 12 }, // 31-Dec
    cp204Revision11: { day: 28, month: 14 } // 28-Feb (next year, will adjust for leap year)
  },
  // April (30 Apr)
  4: {
    formC: { day: 30, month: 11 },          // 30-Nov
    cp204Original: { day: 31, month: 3 },   // 31-Mar
    cp204Revision6: { day: 31, month: 10 }, // 31-Oct
    cp204Revision9: { day: 31, month: 13 }, // 31-Jan (next year)
    cp204Revision11: { day: 31, month: 15 } // 31-Mar (next year)
  },
  // May (31 May)
  5: {
    formC: { day: 31, month: 12 },          // 31-Dec
    cp204Original: { day: 1, month: 5 },    // 1-May
    cp204Revision6: { day: 30, month: 11 }, // 30-Nov
    cp204Revision9: { day: 28, month: 14 }, // 28-Feb (next year)
    cp204Revision11: { day: 30, month: 16 } // 30-Apr (next year)
  },
  // June (30 Jun)
  6: {
    formC: { day: 31, month: 13 },          // 31-Jan (next year)
    cp204Original: { day: 31, month: 5 },   // 31-May
    cp204Revision6: { day: 31, month: 12 }, // 31-Dec
    cp204Revision9: { day: 31, month: 15 }, // 31-Mar (next year)
    cp204Revision11: { day: 31, month: 17 } // 31-May (next year)
  },
  // July (31 Jul)
  7: {
    formC: { day: 28, month: 14 },          // 28-Feb (next year, will adjust for leap year)
    cp204Original: { day: 1, month: 7 },    // 1-Jul
    cp204Revision6: { day: 31, month: 13 }, // 31-Jan (next year)
    cp204Revision9: { day: 30, month: 16 }, // 30-Apr (next year)
    cp204Revision11: { day: 30, month: 18 } // 30-Jun (next year)
  },
  // August (31 Aug)
  8: {
    formC: { day: 31, month: 15 },          // 31-Mar (next year)
    cp204Original: { day: 1, month: 8 },    // 1-Aug
    cp204Revision6: { day: 28, month: 14 }, // 28-Feb (next year)
    cp204Revision9: { day: 31, month: 17 }, // 31-May (next year)
    cp204Revision11: { day: 31, month: 19 } // 31-Jul (next year)
  },
  // September (30 Sep)
  9: {
    formC: { day: 30, month: 16 },          // 30-Apr (next year)
    cp204Original: { day: 31, month: 8 },   // 31-Aug
    cp204Revision6: { day: 31, month: 15 }, // 31-Mar (next year)
    cp204Revision9: { day: 30, month: 18 }, // 30-Jun (next year)
    cp204Revision11: { day: 31, month: 20 } // 31-Aug (next year)
  },
  // October (31 Oct)
  10: {
    formC: { day: 31, month: 17 },          // 31-May (next year)
    cp204Original: { day: 1, month: 10 },   // 1-Oct
    cp204Revision6: { day: 30, month: 16 }, // 30-Apr (next year)
    cp204Revision9: { day: 31, month: 19 }, // 31-Jul (next year)
    cp204Revision11: { day: 30, month: 21 } // 30-Sep (next year)
  },
  // November (30 Nov)
  11: {
    formC: { day: 30, month: 18 },          // 30-Jun (next year)
    cp204Original: { day: 31, month: 10 },  // 31-Oct
    cp204Revision6: { day: 31, month: 17 }, // 31-May (next year)
    cp204Revision9: { day: 31, month: 20 }, // 31-Aug (next year)
    cp204Revision11: { day: 31, month: 22 } // 31-Oct (next year)
  },
  // December (31 Dec)
  12: {
    formC: { day: 31, month: 19 },          // 31-Jul (next year)
    cp204Original: { day: 1, month: 12 },   // 1-Dec
    cp204Revision6: { day: 30, month: 18 }, // 30-Jun (next year)
    cp204Revision9: { day: 30, month: 21 }, // 30-Sep (next year)
    cp204Revision11: { day: 30, month: 23 } // 30-Nov (next year)
  }
};

/**
 * Check if a year is a leap year
 * @param {number} year - The year to check
 * @returns {boolean} True if leap year
 */
function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * Get the last day of a month
 * @param {number} year - The year
 * @param {number} month - The month (1-12)
 * @returns {number} Last day of the month
 */
function getLastDayOfMonth(year, month) {
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 2 && isLeapYear(year)) {
    return 29;
  }
  return daysInMonth[month - 1];
}

/**
 * Create a valid date, adjusting day if it exceeds month's last day
 * @param {number} year - The year
 * @param {number} month - The month (1-12)
 * @param {number} day - The day
 * @returns {Date} Valid date object
 */
function createValidDate(year, month, day) {
  const lastDay = getLastDayOfMonth(year, month);
  const actualDay = Math.min(day, lastDay);
  return new Date(year, month - 1, actualDay);
}

/**
 * Convert extended month (may be > 12) to actual year and month
 * @param {number} baseYear - The base year (FYE year)
 * @param {number} extendedMonth - Month value (may exceed 12)
 * @returns {{ year: number, month: number }} Actual year and month
 */
function normalizeMonth(baseYear, extendedMonth) {
  let year = baseYear;
  let month = extendedMonth;
  
  while (month > 12) {
    month -= 12;
    year += 1;
  }
  
  return { year, month };
}

/**
 * Parse financialPeriod string to extract FYE date
 * Supports multiple formats:
 * - "YYYY-MM-DD - YYYY-MM-DD" (from TaxFilingWorkflow)
 * - "YYYY-MM-DD to YYYY-MM-DD" (from Client record)
 * @param {string} financialPeriod - Financial period string
 * @returns {{ fyeMonth: number, fyeDay: number, fyeYear: number, basisStart: Date, basisEnd: Date } | null}
 */
function parseFinancialPeriod(financialPeriod) {
  if (!financialPeriod || typeof financialPeriod !== 'string') {
    return null;
  }
  
  // Try different separators: " - " or " to "
  let parts;
  if (financialPeriod.includes(' - ')) {
    parts = financialPeriod.split(' - ');
  } else if (financialPeriod.includes(' to ')) {
    parts = financialPeriod.split(' to ');
  } else {
    return null;
  }
  
  if (parts.length !== 2) {
    return null;
  }
  
  const [startStr, endStr] = parts;
  const basisStart = new Date(startStr.trim());
  const basisEnd = new Date(endStr.trim());
  
  if (isNaN(basisStart.getTime()) || isNaN(basisEnd.getTime())) {
    return null;
  }
  
  return {
    fyeMonth: basisEnd.getMonth() + 1, // 1-12
    fyeDay: basisEnd.getDate(),
    fyeYear: basisEnd.getFullYear(),
    basisStart,
    basisEnd
  };
}

/**
 * Calculate all due dates based on Financial Year End
 * @param {string} financialPeriod - Client's financial period string
 * @param {number} [taxYear] - Optional tax year override (defaults to FYE year)
 * @returns {Object | null} Object with all due dates, or null if invalid input
 */
function calculateAllDueDates(financialPeriod, taxYear = null) {
  const parsed = parseFinancialPeriod(financialPeriod);
  if (!parsed) {
    return null;
  }
  
  const { fyeMonth, fyeYear, basisStart, basisEnd } = parsed;
  const baseYear = taxYear || fyeYear;
  
  const dueDateConfig = DUE_DATE_TABLE[fyeMonth];
  if (!dueDateConfig) {
    return null;
  }
  
  // Calculate each due date
  const dueDates = {};
  
  for (const [key, config] of Object.entries(dueDateConfig)) {
    const { year, month } = normalizeMonth(baseYear, config.month);
    dueDates[key] = createValidDate(year, month, config.day);
  }
  
  return {
    ...dueDates,
    basisPeriod: {
      start: basisStart,
      end: basisEnd
    },
    fyeMonth,
    fyeYear: baseYear
  };
}

/**
 * Calculate due dates for a specific filing type
 * @param {string} financialPeriod - Client's financial period
 * @param {string} filingType - 'Form C' or 'CP204'
 * @param {number} [taxYear] - Optional tax year override
 * @returns {Object | null} Relevant due dates for the filing type
 */
function calculateDueDatesForFilingType(financialPeriod, filingType, taxYear = null) {
  const allDueDates = calculateAllDueDates(financialPeriod, taxYear);
  if (!allDueDates) {
    return null;
  }
  
  if (filingType === 'Form C') {
    return {
      formC: allDueDates.formC,
      basisPeriod: allDueDates.basisPeriod,
      fyeMonth: allDueDates.fyeMonth,
      fyeYear: allDueDates.fyeYear
    };
  }
  
  if (filingType === 'CP204') {
    return {
      cp204Original: allDueDates.cp204Original,
      cp204Revision6: allDueDates.cp204Revision6,
      cp204Revision9: allDueDates.cp204Revision9,
      cp204Revision11: allDueDates.cp204Revision11,
      basisPeriod: allDueDates.basisPeriod,
      fyeMonth: allDueDates.fyeMonth,
      fyeYear: allDueDates.fyeYear
    };
  }
  
  // For other filing types, return all due dates
  return allDueDates;
}

/**
 * Get due date type label for display
 * @param {string} dueType - Due date type key
 * @returns {string} Human-readable label
 */
function getDueDateLabel(dueType) {
  const labels = {
    formC: 'Form C',
    cp204Original: 'CP204 Original Estimate',
    cp204Revision6: 'CP204 6th Month Revision',
    cp204Revision9: 'CP204 9th Month Revision',
    cp204Revision11: 'CP204 11th Month Revision'
  };
  return labels[dueType] || dueType;
}

/**
 * Get all due date types
 * @returns {string[]} Array of due date type keys
 */
function getAllDueDateTypes() {
  return ['formC', 'cp204Original', 'cp204Revision6', 'cp204Revision9', 'cp204Revision11'];
}

/**
 * Calculate days remaining until a due date
 * @param {Date} dueDate - The due date
 * @param {Date} [fromDate] - Reference date (defaults to today)
 * @returns {number} Days remaining (negative if overdue)
 */
function calculateDaysRemaining(dueDate, fromDate = new Date()) {
  const due = new Date(dueDate);
  const from = new Date(fromDate);
  
  // Reset time to midnight for accurate day calculation
  due.setHours(0, 0, 0, 0);
  from.setHours(0, 0, 0, 0);
  
  const diffTime = due.getTime() - from.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays;
}

/**
 * Determine urgency level based on days remaining
 * @param {number} daysRemaining - Days until due date
 * @returns {'critical' | 'urgent' | 'warning' | 'normal' | 'overdue'}
 */
function getUrgencyLevel(daysRemaining) {
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining <= 7) return 'critical';
  if (daysRemaining <= 14) return 'urgent';
  if (daysRemaining <= 30) return 'warning';
  return 'normal';
}

module.exports = {
  calculateAllDueDates,
  calculateDueDatesForFilingType,
  parseFinancialPeriod,
  getDueDateLabel,
  getAllDueDateTypes,
  calculateDaysRemaining,
  getUrgencyLevel,
  isLeapYear,
  getLastDayOfMonth,
  DUE_DATE_TABLE
};

