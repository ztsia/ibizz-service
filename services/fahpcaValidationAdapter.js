function normalizeKey(k) {
  const s = String(k || '').trim().toLowerCase()
  const map = new Map([
    ['description', 'description'],
    ['depreciation rate', 'depreciationRate'],
    ['depreciation method', 'depreciationMethod'],
    ['cost b/f', 'costBF'],
    ['cost bf', 'costBF'],
    ['addition', 'costAddition'],
    ['cost addition', 'costAddition'],
    ['disposal', 'costDisposal'],
    ['cost disposal', 'costDisposal'],
    ['depreciation b/f', 'depreciationBF'],
    ['depreciation bf', 'depreciationBF'],
    ['depreciation charged', 'depreciationCharged'],
    ['depreciation deleted', 'depreciationDeleted'],
    ['nbv c/f', 'nbvCF'],
    ['nbv cf', 'nbvCF'],
    ['cost c/f', 'costCF'],
    ['cost cf', 'costCF'],
    ['asset type', 'assetType'],
    ['year acquired', 'yearAcquired'],
    ['date acquired', 'dateAcquired'],
    ['remarks', 'remarks'],
    ['bank', 'bank'],
    ['financing bank', 'bank'],
    ['purchase price', 'purchasePrice'],
    ['monthly principal', 'monthlyPrincipal'],
    ['monthly interest', 'monthlyInterest'],
    ['interest rate', 'interestRate'],
    ['interest method', 'interestMethod'],
    ['loan period (month)', 'loanPeriodMonth'],
    ['loan period month', 'loanPeriodMonth'],
    ['loan period months', 'loanPeriodMonths'],
    ['outstanding balance', 'outstandingBalance'],
    ['principal balance b/f', 'principalBalanceBF'],
    ['principal balance bf', 'principalBalanceBF'],
    ['interest balance b/f', 'interestBalanceBF'],
    ['interest balance bf', 'interestBalanceBF'],
    ['principal paid', 'principalPaid'],
    ['interest paid', 'interestPaid'],
    ['total amount', 'totalAmount'],
    // CA-specific field mappings
    ['qualifying cost', 'qualifyingCost'],
    ['qualifying expenditure', 'qualifyingCost'],
    ['qualifying cost b/f', 'qualifyingCostBF'],
    ['qualifying cost bf', 'qualifyingCostBF'],
    ['qualifying cost addition', 'qualifyingCostAddition'],
    ['qualifying cost c/f', 'qualifyingCostCF'],
    ['qualifying cost cf', 'qualifyingCostCF'],
    ['initial allowance %', 'iaPercentage'],
    ['initial allowance', 'iaPercentage'],
    ['ia %', 'iaPercentage'],
    ['ia', 'iaPercentage'],
    ['annual allowance %', 'aaPercentage'],
    ['annual allowance', 'aaPercentage'],
    ['aa %', 'aaPercentage'],
    ['aa', 'aaPercentage'],
    ['ca claimed', 'caClaimed'],
    ['residual expenditure', 'residualExpenditure'],
    ['residue value b/f', 'residueValueBF'],
    ['residue value bf', 'residueValueBF'],
    ['residue value c/f', 'residueValueCF'],
    ['residue value cf', 'residueValueCF'],
    ['claim restricted %', 'claimRestrictedPercentage'],
    ['claim restricted percentage', 'claimRestrictedPercentage'],
    ['claim restricted amount', 'claimRestrictedAmount'],
    ['special claim type', 'specialClaimType'],
    ['is hp', 'isHP'],
    ['claim ca', 'claimCA'],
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
