function normalizeKey(k) {
  const s = String(k || '').trim().toLowerCase()
  const map = new Map([
    ['description', 'description'],
    ['depreciation rate', 'depreciationRate'],
    ['depreciation method', 'depreciationMethod'],
    ['cost b/f', 'costBF'],
    ['addition', 'costAddition'],
    ['disposal', 'costDisposal'],
    ['depreciation b/f', 'depreciationBF'],
    ['depreciation charged', 'depreciationCharged'],
    ['depreciation deleted', 'depreciationDeleted'],
    ['nbv c/f', 'nbvCF'],
    ['cost c/f', 'costCF'],
    ['asset type', 'assetType'],
    ['year acquired', 'yearAcquired'],
    ['date acquired', 'dateAcquired'],
    ['remarks', 'remarks'],
    ['bank', 'bank'],
    ['purchase price', 'purchasePrice'],
    ['monthly principal', 'monthlyPrincipal'],
    ['monthly interest', 'monthlyInterest'],
    ['interest rate', 'interestRate'],
    ['loan period (month)', 'loanPeriodMonth'],
    ['outstanding balance', 'outstandingBalance'],
    ['principal balance b/f', 'principalBalanceBF'],
    ['interest balance b/f', 'interestBalanceBF'],
    ['principal paid', 'principalPaid'],
    ['interest paid', 'interestPaid'],
    ['total amount', 'totalAmount'],
    ['qualifying cost', 'qualifyingCost'],
    ['initial allowance %', 'iaPercentage'],
    ['annual allowance %', 'aaPercentage'],
    ['ca claimed', 'caClaimed'],
    ['residual expenditure', 'residualExpenditure'],
  ])
  for (const [from, to] of map.entries()) {
    if (s === from) return to
  }
  // passthrough camelCase if already normalized
  return k
}

function normalizeRecord(rec) {
  if (!rec || typeof rec !== 'object') return rec
  const out = {}
  for (const [k, v] of Object.entries(rec)) {
    out[normalizeKey(k)] = v
  }
  return out
}

function normalizeSheets(sheets) {
  const list = Array.isArray(sheets) ? sheets : []
  return list.map(s => ({
    ...s,
    extractedData: Array.isArray(s.extractedData) ? s.extractedData.map(normalizeRecord) : [],
  }))
}

module.exports = { normalizeSheets }
