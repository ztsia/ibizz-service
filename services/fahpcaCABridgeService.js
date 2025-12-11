const mongoose = require('mongoose')

function num(v) { const n = Number(v); return isNaN(n) ? 0 : n }

function parseYear(record) {
  const ya = record.yearAcquired || record.year_of_assessment_acquired
  if (ya) { const y = parseInt(String(ya), 10); if (!isNaN(y)) return y }
  if (record.dateAcquired) { const d = new Date(record.dateAcquired); if (!isNaN(d.getTime())) return d.getFullYear() }
  return new Date().getFullYear()
}

function mapCAAssetsFromResult(result) {
  const sheets = Array.isArray(result?.sheets) ? result.sheets : []
  const assets = []
  sheets.forEach(s => {
    const rows = Array.isArray(s.extractedData) ? s.extractedData : []
    rows.filter(r => r.recordType === 'capitalAllowance').forEach(r => {
      const cost = num(r.qualifyingCost || r.qualifying_expenditure || r.costCF)
      const rate = num(r.caRate || r.aaPercentage || r.allowanceRate || 20)
      const allowanceAmount = Number((cost * rate / 100).toFixed(2))
      const writtenDownValue = Number((cost - allowanceAmount).toFixed(2))
      assets.push({
        id: String(r.id || mongoose.Types.ObjectId().toString()),
        description: r.description || 'N/A',
        assetType: (r.assetType || 'plant-machinery'),
        yearAcquired: parseYear(r),
        dateAcquired: r.dateAcquired || '',
        cost,
        allowanceRate: rate,
        allowanceAmount,
        writtenDownValue,
        remarks: r.remarks || ''
      })
    })
  })
  const totals = assets.reduce((acc, a) => {
    acc.totalCost += num(a.cost)
    acc.totalAllowance += num(a.allowanceAmount)
    acc.totalWDV += num(a.writtenDownValue)
    acc.totalAssets += 1
    return acc
  }, { totalCost: 0, totalAllowance: 0, totalWDV: 0, totalAssets: 0 })
  return { assets, totals }
}

module.exports = { mapCAAssetsFromResult }

