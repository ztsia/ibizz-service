function num(v) { const n = Number(v); return isNaN(n) ? 0 : n }

function issue(sheet, row, severity, code, message) { return { sheetName: sheet, rowIndex: row, severity, code, message } }

function validateFixedAssetRecord(r, sheet, idx) {
  const issues = []
  const cost = num(r.cost)
  const costBF = num(r.costBF)
  const costAddition = num(r.costAddition)
  const costDisposal = num(r.costDisposal)
  const depreciationBF = num(r.depreciationBF)
  const depreciationCharged = num(r.depreciationCharged)
  const depreciationDeleted = num(r.depreciationDeleted)
  const depCF = num(r.depreciationCF)
  const costCF = num(r.costCF) || (costBF + costAddition - costDisposal)
  const nbvCF = num(r.nbvCF) || (costCF - depCF)
  const nbvExpected = costCF - depCF
  if (cost <= 0 && costBF + costAddition <= 0) issues.push(issue(sheet, idx, 'error', 'fa_cost_positive', 'Cost must be positive'))
  if (depCF > costCF) issues.push(issue(sheet, idx, 'error', 'fa_dep_exceeds_cost', 'Accumulated depreciation cannot exceed cost'))
  if (Math.abs(nbvCF - nbvExpected) > 0.01) issues.push(issue(sheet, idx, 'error', 'fa_nbv_mismatch', 'NBV should equal cost CF minus depreciation CF'))
  const rate = num(r.depreciationRate)
  const cat = String(r.category || r.assetType || '').toLowerCase()
  if (rate) {
    const ranges = {
      building: { min: 2, max: 5 },
      'plant & machinery': { min: 10, max: 20 },
      'motor vehicle': { min: 20, max: 20 },
      'furniture & fittings': { min: 10, max: 20 },
      'computer equipment': { min: 20, max: 33 },
      'office equipment': { min: 10, max: 20 }
    }
    const key = Object.keys(ranges).find(k => cat.includes(k))
    if (key) {
      const { min, max } = ranges[key]
      if (rate < min || rate > max) issues.push(issue(sheet, idx, 'warning', 'fa_rate_out_of_range', `Depreciation rate outside typical range ${min}-${max}%`))
    }
  }
  const method = String(r.depreciationMethod || '').toLowerCase()
  if (method && !['straight line', 'reducing balance'].includes(method)) {
    issues.push(issue(sheet, idx, 'warning', 'fa_method_unrecognized', 'Depreciation method is unusual (expected: straight line or reducing balance)'))
  }
  const da = r.dateAcquired
  if (da) {
    const d = new Date(da)
    if (isNaN(d.getTime())) issues.push(issue(sheet, idx, 'warning', 'fa_date_invalid', 'Date acquired is not a valid date'))
  }
  const nbvBF = costBF - depreciationBF
  const disposalImpact = costDisposal - depreciationDeleted
  const nbvMovementExpected = nbvBF + costAddition - depreciationCharged - disposalImpact
  if (!isNaN(nbvBF)) {
    if (Math.abs(nbvCF - nbvMovementExpected) > 0.01) {
      issues.push(issue(sheet, idx, 'warning', 'fa_disposal_movement_mismatch', 'NBV movement does not reconcile with additions, disposals, and depreciation'))
    }
  }
  return issues
}

function validateHirePurchaseRecord(r, sheet, idx) {
  const issues = []
  const monthlyInstallment = num(r.monthlyInstallment || (num(r.monthlyPrincipal) + num(r.monthlyInterest)))
  if (monthlyInstallment < 0) issues.push(issue(sheet, idx, 'warning', 'hp_negative_installment', 'Monthly installment must be non-negative'))
  const rate = num(r.interestRate)
  if (rate && (rate < 0 || rate > 50)) issues.push(issue(sheet, idx, 'warning', 'hp_rate_out_of_range', 'Interest rate must be between 0-50%'))
  const totalAmount = num(r.totalAmount || r.purchasePrice)
  const outstanding = num(r.outstandingBalance || (num(r.principalBalanceBF) + num(r.interestBalanceBF) - num(r.principalPaid) - num(r.interestPaid)))
  if (outstanding > totalAmount && totalAmount > 0) issues.push(issue(sheet, idx, 'error', 'hp_outstanding_gt_total', 'Outstanding balance cannot exceed total amount'))
  const mp = num(r.monthlyPrincipal)
  const mi = num(r.monthlyInterest)
  if (mp < 0 || mi < 0) issues.push(issue(sheet, idx, 'warning', 'hp_negative_components', 'Monthly principal/interest must be non-negative'))
  const months = num(r.loanPeriodMonth)
  if (months && months > 0) {
    const approxTotal = (mp + mi) * months
    if (totalAmount && approxTotal < totalAmount * 0.6) {
      issues.push(issue(sheet, idx, 'warning', 'hp_total_vs_period', 'Total installments vs loan period seems unusually low'))
    }
    if (totalAmount && approxTotal > totalAmount * 1.5) {
      issues.push(issue(sheet, idx, 'warning', 'hp_total_high_vs_principal', 'Total installments seem unusually high relative to principal'))
    }
  }
  return issues
}

function validateCapitalAllowanceRecord(r, sheet, idx) {
  const issues = []
  const qc = num(r.qualifyingExpenditure || r.qualifyingCost)
  if (qc <= 0) issues.push(issue(sheet, idx, 'error', 'ca_qc_positive', 'Qualifying expenditure must be positive'))
  const rate = num(r.caRate || r.aaPercentage)
  if (rate && (rate < 0 || rate > 100)) issues.push(issue(sheet, idx, 'warning', 'ca_rate_out_of_range', 'CA rate must be between 0-100%'))
  const claimed = num(r.caClaimed)
  if (claimed > qc) issues.push(issue(sheet, idx, 'error', 'ca_claim_gt_qc', 'CA claimed cannot exceed qualifying expenditure'))
  const residual = num(r.residualExpenditure)
  if (qc && claimed && residual) {
    const expected = qc - claimed
    if (Math.abs(residual - expected) > 0.01) issues.push(issue(sheet, idx, 'error', 'ca_residual_mismatch', 'Residual expenditure should equal qualifying expenditure minus CA claimed'))
  }
  const ya = String(r.yearOfAssessment || r.year_acquired || r.yearAcquired || '')
  if (ya) {
    const y = parseInt(ya, 10)
    const now = new Date().getFullYear()
    if (isNaN(y) || y < 1990 || y > now + 1) issues.push(issue(sheet, idx, 'warning', 'ca_year_unusual', 'Year of assessment seems unusual'))
  }
  const ia = num(r.iaPercentage)
  const aa = num(r.aaPercentage)
  if (ia && (ia < 0 || ia > 100)) issues.push(issue(sheet, idx, 'warning', 'ca_ia_out_of_range', 'Initial allowance % must be between 0-100'))
  if (aa && (aa < 0 || aa > 100)) issues.push(issue(sheet, idx, 'warning', 'ca_aa_out_of_range', 'Annual allowance % must be between 0-100'))
  if (ia && aa && ia + aa > 100) issues.push(issue(sheet, idx, 'warning', 'ca_ia_aa_sum_high', 'IA% plus AA% exceeds 100%'))
  return issues
}

function validateV2Sheets(sheets) {
  const issues = []
  const list = Array.isArray(sheets) ? sheets : []
  list.forEach(s => {
    const rows = Array.isArray(s.extractedData) ? s.extractedData : []
    rows.forEach((r, i) => {
      const t = r.recordType
      if (t === 'fixedAsset') issues.push(...validateFixedAssetRecord(r, s.name || s.sheetName || 'Sheet', i))
      else if (t === 'hirePurchase') issues.push(...validateHirePurchaseRecord(r, s.name || s.sheetName || 'Sheet', i))
      else if (t === 'capitalAllowance') issues.push(...validateCapitalAllowanceRecord(r, s.name || s.sheetName || 'Sheet', i))
    })
  })
  return issues
}

module.exports = {
  validateV2Sheets,
}
