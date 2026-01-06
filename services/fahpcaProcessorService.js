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
    
    // Check if HP based on isHP column (handles "isHp" from toKey transformation) or HP-specific fields having data
    const isHPValue = row.isHp || row.isHP || row.ishp
    const isHPColumn = isHPValue && (String(isHPValue).toLowerCase() === 'y' || String(isHPValue).toLowerCase() === 'yes' || isHPValue === true)
    // HP field hints - check for any HP-related data in the row
    const hpHints = ['bank', 'interestMethod', 'loanPeriodMonth', 'monthlyPrincipal', 'monthlyInterest', 
                     'principalBalanceBf', 'principalBalanceBF', 'interestBalanceBf', 'interestBalanceBF',
                     'installmentBalanceBf', 'downPayment', 'financeCharges']
    const hasHPData = hpHints.some(k => row[k] !== undefined && row[k] !== '' && row[k] !== 0)
    const isHP = isHPColumn || hasHPData

    // Calculate cost and depreciation values (handling various column name formats)
    // "Cost BF" -> costBf, "Cost B/F" -> costBF
    const costBF = safeNumber(row.costBf || row.costBF || row.cost_bf || 0)
    // "Cost Addition Charged" -> costAdditionCharged, "Addition" -> addition
    const costAddition = safeNumber(row.costAdditionCharged || row.costAddition || row.addition || 0)
    // "Disposal Price" -> disposalPrice, "Cost Disposal" -> costDisposal
    const costDisposal = safeNumber(row.disposalPrice || row.costDisposal || row.disposal || 0)
    // "Depreciation BF" -> depreciationBf
    const depreciationBF = safeNumber(row.depreciationBf || row.depreciationBF || row.depreciation_bf || 0)
    const depreciationCharged = safeNumber(row.depreciationCharged || 0)
    // "Depreciation Deleted" -> depreciationDeleted (NOT writtenOff - that's a Y/N indicator)
    const depreciationDeleted = safeNumber(row.depreciationDeleted || 0)
    const costCF = costBF + costAddition - costDisposal
    const depreciationCF = depreciationBF + depreciationCharged - depreciationDeleted
    // "NBV" column or calculated
    const nbvCF = safeNumber(row.nbv) || (costCF - depreciationCF)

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
    // Check if this asset should have CA claimed (based on "Is CA" column or default to true)
    const claimCA = row.isCa === 'Y' || row.isCa === 'y' || row.isCa === 'Yes' || row.isCa === 'yes' || 
                    row.isCa === true || row.claimCa === true || row.claimCA === true ||
                    (row.isCa === undefined && row.claimCa === undefined && row.claimCA === undefined) // default to true if not specified
    
    // Extract CA-specific fields from the row (handling various column name formats)
    // "Qualifying" column or "Qualifying Cost" or fallback to costCF
    const qualifyingCost = safeNumber(row.qualifying || row.qualifyingCost || row.qualifying_cost || row.acquisitionCost || costCF)
    // "Qualifying Cost BF" -> qualifyingCostBf (note lowercase 'f')
    const qualifyingCostBF = safeNumber(row.qualifyingCostBf || row.qualifyingCostBF || row.qualifying_cost_bf || 0)
    const qualifyingCostAddition = safeNumber(row.qualifyingCostAddition || row.qualifying_cost_addition || costAddition)
    // "IA%" -> "ia", "AA%" -> "aa"
    const iaPercentage = safeNumber(row.ia || row.iaPercentage || row.ia_percentage || row.initialAllowancePercentage || 20)
    const aaPercentage = safeNumber(row.aa || row.aaPercentage || row.aa_percentage || row.annualAllowancePercentage || 14)
    // "RV IA Applied" -> rvIaApplied (Residue Value with IA Applied)
    const residueValueBF = safeNumber(row.rvIaApplied || row.residueValueBF || row.residue_value_bf || row.residueValueBf || 0)
    // "Claim Restricted" -> claimRestricted
    const claimRestrictedPercentage = safeNumber(row.claimRestricted || row.claimRestrictedPercentage || row.claim_restricted_percentage || 0)
    const claimRestrictedAmount = safeNumber(row.claimRestrictedAmount || row.claim_restricted_amount || 0)
    const specialClaimType = row.specialClaimType || row.special_claim_type || ''
    
    // Calculate CA values
    const qualifyingCostCF = qualifyingCostBF + qualifyingCostAddition - costDisposal
    const initialAllowance = qualifyingCostAddition * (iaPercentage / 100)
    const annualAllowance = qualifyingCostCF * (aaPercentage / 100)
    const residueValueCF = residueValueBF + qualifyingCostAddition - initialAllowance - annualAllowance
    
    const caRecord = {
      ...row,
      id: `${baseId}_ca`,
      recordType: 'capitalAllowance',
      // FA fields for reference
      costBF, costAddition, costDisposal, costCF,
      depreciationBF, depreciationCharged, depreciationDeleted, depreciationCF,
      nbvCF,
      isHP: !!isHP,
      claimCA: !!claimCA,
      // CA-specific fields
      qualifyingCost,
      qualifyingCostBF,
      qualifyingCostAddition,
      qualifyingCostCF,
      iaPercentage,
      aaPercentage,
      initialAllowance,
      annualAllowance,
      residueValueBF,
      residueValueCF,
      claimRestrictedPercentage,
      claimRestrictedAmount,
      specialClaimType,
      // Additional fields from template
      acquisitionCost: safeNumber(row.acquisitionCost),
      assetType: row.assetType || '',
      yearAcquired: row.yearAcquired || '',
      dateAcquired: row.dateAcquisition || row.dateAcquired || '',
    }
    // Only add CA record if claimCA is true or there's qualifying cost data
    if (claimCA || qualifyingCost > 0) {
      allRecords.push(caRecord)
      caCount++
    }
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
      // ExcelJS row.values is 1-indexed (index 0 is undefined), so we need to handle this properly
      const rawHeaderValues = headerRow.values || []
      
      // Create a mapping of column index to header key
      const headerMap = new Map()
      for (let colIdx = 1; colIdx < rawHeaderValues.length; colIdx++) {
        const headerVal = rawHeaderValues[colIdx]
        if (headerVal !== undefined && headerVal !== null && headerVal !== '') {
          headerMap.set(colIdx, toKey(headerVal))
        }
      }
      
      const rawRows = []
      const rowCount = ws.rowCount
      for (let r = 2; r <= rowCount; r++) {
        const row = ws.getRow(r)
        const vals = row.values || []
        const rec = {}
        // Map each column value to its header using the same column index
        headerMap.forEach((headerKey, colIdx) => { rec[headerKey] = vals[colIdx] })
        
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
