const ExcelJS = require('exceljs')

function toKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/ (.)/g, (_, c) => c.toUpperCase()) }
function safeNumber(v) { if (v === null || v === undefined || v === '') return 0; const n = Number(v); return isNaN(n) ? 0 : n }

/**
 * Add record types to unified data - creates separate records for FA, HP, CA
 * Each row in the unified template can represent:
 * 1. A Fixed Asset (always created)
 * 2. A Hire Purchase asset (if isHP column is 'y' or 'yes' or HP fields have data)
 * 3. A Capital Allowance claim (always created)
 */
function addRecordTypes(rows, fileId, sheetIdx) {
  const allRecords = []
  let faCount = 0, hpCount = 0, caCount = 0

  rows.forEach((row, rowIdx) => {
    const baseId = row.id || `${fileId}_${sheetIdx}_${rowIdx + 2}`
    
    // Check if HP based on isHP column or HP-specific fields having data
    const isHPColumn = row.isHP && (String(row.isHP).toLowerCase() === 'y' || String(row.isHP).toLowerCase() === 'yes' || row.isHP === true)
    const hpHints = ['bank', 'interestMethod', 'loanPeriodMonth', 'monthlyPrincipal', 'monthlyInterest', 'principalBalanceBf', 'interestBalanceBf']
    const hasHPData = hpHints.some(k => row[k] !== undefined && row[k] !== '' && row[k] !== 0)
    const isHP = isHPColumn || hasHPData

    // Calculate cost and depreciation values
    const costBF = safeNumber(row.costBF)
    const costAddition = safeNumber(row.costAddition)
    const costDisposal = safeNumber(row.costDisposal)
    const depreciationBF = safeNumber(row.depreciationBF)
    const depreciationCharged = safeNumber(row.depreciationCharged)
    const depreciationDeleted = safeNumber(row.depreciationDeleted)
    const costCF = costBF + costAddition - costDisposal
    const depreciationCF = depreciationBF + depreciationCharged - depreciationDeleted
    const nbvCF = costCF - depreciationCF

    // Create Fixed Asset record (always)
    const faRecord = {
      ...row,
      id: `${baseId}_fa`,
      recordType: 'fixedAsset',
      costBF, costAddition, costDisposal, costCF,
      depreciationBF, depreciationCharged, depreciationDeleted, depreciationCF,
      nbvCF,
      isHP: !!isHP,
    }
    allRecords.push(faRecord)
    faCount++

    // Create Hire Purchase record if applicable
    if (isHP) {
      const hpRecord = {
        ...row,
        id: `${baseId}_hp`,
        recordType: 'hirePurchase',
        costBF, costAddition, costDisposal, costCF,
        depreciationBF, depreciationCharged, depreciationDeleted, depreciationCF,
        nbvCF,
        isHP: true,
      }
      allRecords.push(hpRecord)
      hpCount++
    }

    // Create Capital Allowance record (always)
    const caRecord = {
      ...row,
      id: `${baseId}_ca`,
      recordType: 'capitalAllowance',
      costBF, costAddition, costDisposal, costCF,
      depreciationBF, depreciationCharged, depreciationDeleted, depreciationCF,
      nbvCF,
      isHP: !!isHP,
    }
    allRecords.push(caRecord)
    caCount++
  })

  return { records: allRecords, faCount, hpCount, caCount }
}

async function processFile(fileId, buffer, progressCallback) {
  const timeoutMs = Number(process.env.FAHPCA_PROCESS_TIMEOUT_MS || 300000)
  const timeoutPromise = new Promise((_, reject) => { setTimeout(() => reject(new Error('Processing timed out')), timeoutMs) })
  const processingPromise = (async () => {
    if (progressCallback) progressCallback({ percentage: 10, message: 'Reading Excel' })
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer)
    if (workbook.worksheets.length === 0) return emptyResult()
    const processedSheets = []
    const sheetsOut = []
    let totalRecords = 0
    let faTotal = 0, hpTotal = 0, caTotal = 0
    const wsCount = workbook.worksheets.length
    let idx = 0
    for (const ws of workbook.worksheets) {
      idx++
      const pct = Math.min(30 + Math.floor((idx - 1) * (40 / Math.max(wsCount, 1))), 70)
      if (progressCallback) progressCallback({ percentage: pct, message: `Extracting ${ws.name || 'Sheet'} (${idx}/${wsCount})` })
      const headerRow = ws.getRow(1)
      const headers = headerRow.values.filter(Boolean).map(h => toKey(h))
      const rawRows = []
      const rowCount = ws.rowCount
      for (let r = 2; r <= rowCount; r++) {
        const row = ws.getRow(r)
        const vals = row.values
        const rec = {}
        headers.forEach((h, i) => { rec[h] = vals[i] })
        // Skip empty rows
        const hasData = Object.values(rec).some(v => v !== undefined && v !== null && v !== '')
        if (hasData) {
          rawRows.push(rec)
        }
      }
      
      // Add record types - creates FA, HP, CA records from each row
      const { records, faCount, hpCount, caCount } = addRecordTypes(rawRows, fileId, ws.id || idx)
      
      totalRecords += records.length
      faTotal += faCount
      hpTotal += hpCount
      caTotal += caCount
      processedSheets.push({ name: ws.name || `Sheet${idx}`, type: 'unifiedFormat', status: 'success', recordCount: records.length, faRecords: faCount, hpRecords: hpCount, caRecords: caCount, issues: [] })
      sheetsOut.push({ name: ws.name || `Sheet${idx}`, classification: { type: 'unifiedFormat', confidence: 1 }, extractedData: records, validation: [] })
    }
    if (progressCallback) progressCallback({ percentage: 85, message: 'Summarizing' })
    const result = {
      validationIssues: [],
      summary: {
        totalSheets: wsCount,
        classification: { unifiedFormat: wsCount, traditional: 0, unknown: 0, error: 0 },
        dataExtraction: {
          totalRecords,
          fixedAssetRecords: faTotal,
          hirePurchaseRecords: hpTotal,
          capitalAllowanceRecords: caTotal,
        },
        validation: { totalIssues: 0, errors: 0, warnings: 0, byType: {} },
      },
      processedSheets,
      sheets: sheetsOut,
    }
    if (progressCallback) progressCallback({ percentage: 100, message: 'Completed' })
    return result
  })()
  return Promise.race([processingPromise, timeoutPromise])
}

function emptyResult() {
  return {
    validationIssues: [],
    summary: { totalSheets: 0, classification: { unifiedFormat: 0, traditional: 0, unknown: 0, error: 0 }, dataExtraction: { totalRecords: 0, fixedAssetRecords: 0, hirePurchaseRecords: 0, capitalAllowanceRecords: 0 }, validation: { totalIssues: 0, errors: 0, warnings: 0, byType: {} } },
    processedSheets: [],
    sheets: [],
  }
}

module.exports = { processFile }
