const ExcelJS = require('exceljs')

function toKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/ (.)/g, (_, c) => c.toUpperCase()) }
function safeNumber(v) { if (v === null || v === undefined || v === '') return 0; const n = Number(v); return isNaN(n) ? 0 : n }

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
      const rows = []
      const rowCount = ws.rowCount
      for (let r = 2; r <= rowCount; r++) {
        const row = ws.getRow(r)
        const vals = row.values
        const rec = {}
        headers.forEach((h, i) => { rec[h] = vals[i] })
        const hpHints = ['bank','interestMethod','loanPeriodMonth','monthlyPrincipal','monthlyInterest']
        const caHints = ['iaPercentage','aaPercentage','qualifyingCost','claimCA']
        const isHP = hpHints.some(k => rec[k] !== undefined && rec[k] !== '')
        const isCA = caHints.some(k => rec[k] !== undefined && rec[k] !== '')
        rec.isHP = !!isHP
        rec.claimCA = !!isCA
        rec.recordType = isHP ? 'hirePurchase' : (isCA ? 'capitalAllowance' : 'fixedAsset')
        const costBF = safeNumber(rec.costBF)
        const costAddition = safeNumber(rec.costAddition)
        const costDisposal = safeNumber(rec.costDisposal)
        const depreciationBF = safeNumber(rec.depreciationBF)
        const depreciationCharged = safeNumber(rec.depreciationCharged)
        const depreciationDeleted = safeNumber(rec.depreciationDeleted)
        rec.costCF = costBF + costAddition - costDisposal
        rec.depreciationCF = depreciationBF + depreciationCharged - depreciationDeleted
        rec.nbvCF = rec.costCF - rec.depreciationCF
        rec.id = rec.id || `${fileId}_${ws.id || idx}_${r}`
        rows.push(rec)
      }
      const faData = rows.filter(x => x.recordType === 'fixedAsset')
      const hpData = rows.filter(x => x.recordType === 'hirePurchase')
      const caData = rows.filter(x => x.recordType === 'capitalAllowance')
      totalRecords += rows.length
      faTotal += faData.length
      hpTotal += hpData.length
      caTotal += caData.length
      processedSheets.push({ name: ws.name || `Sheet${idx}`, type: 'unifiedFormat', status: 'success', recordCount: rows.length, faRecords: faData.length, hpRecords: hpData.length, caRecords: caData.length, issues: [] })
      sheetsOut.push({ name: ws.name || `Sheet${idx}`, classification: { type: 'unifiedFormat', confidence: 1 }, extractedData: rows, validation: [] })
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
