const mongoose = require('mongoose')

function num(v) { const n = Number(v); return isNaN(n) ? 0 : n }

function parseYear(record) {
  const ya = record.yearAcquired || record.year_of_assessment_acquired
  if (ya) { const y = parseInt(String(ya), 10); if (!isNaN(y)) return y }
  if (record.dateAcquired) { const d = new Date(record.dateAcquired); if (!isNaN(d.getTime())) return d.getFullYear() }
  return new Date().getFullYear()
}

/**
 * Map CA assets from FAHPCA processing result to CapitalAllowance schema
 * This bridges the FAHPCA processor output to the Capital Allowance collection
 */
function mapCAAssetsFromResult(result) {
  const sheets = Array.isArray(result?.sheets) ? result.sheets : []
  const assets = []
  
  sheets.forEach(s => {
    const rows = Array.isArray(s.extractedData) ? s.extractedData : []
    rows.filter(r => r.recordType === 'capitalAllowance').forEach(r => {
      // Extract values from the processed record
      const acquisitionCost = num(r.acquisitionCost || r.costCF || 0)
      const qualifyingCost = num(r.qualifyingCost || r.qualifying || acquisitionCost)
      const qualifyingCostBf = num(r.qualifyingCostBF || r.qualifyingCostBf || 0)
      const qualifyingCostAddition = num(r.qualifyingCostAddition || r.costAddition || 0)
      const costDisposal = num(r.costDisposal || r.disposalPrice || 0)
      const qualifyingCostCf = num(r.qualifyingCostCF) || (qualifyingCostBf + qualifyingCostAddition - costDisposal)
      
      // Allowance rates (from processor: ia, aa fields or iaPercentage, aaPercentage)
      const iaPercent = num(r.iaPercentage || r.ia || 20)
      const aaPercent = num(r.aaPercentage || r.aa || 14)
      
      // Calculate allowances
      const ia = num(r.initialAllowance) || Number((qualifyingCostAddition * iaPercent / 100).toFixed(2))
      const aa = num(r.annualAllowance) || Number((qualifyingCostCf * aaPercent / 100).toFixed(2))
      
      // Residue values
      const residueValueBf = num(r.residueValueBF || r.residueValueBf || r.rvIaApplied || 0)
      const residueValueCf = num(r.residueValueCF) || (residueValueBf + qualifyingCostAddition - ia - aa)
      
      // BA/BC calculation (only for disposals)
      const babc = costDisposal > 0 ? (costDisposal - residueValueBf) : 0
      
      // HP-related fields
      const isHP = !!(r.isHP || r.isHp)
      
      assets.push({
        id: String(r.id || mongoose.Types.ObjectId().toString()),
        
        // Basic Information
        description: r.description || 'N/A',
        assetType: (r.assetType || 'plant-machinery'),
        yaAcquired: parseYear(r),
        dateAcquired: r.dateAcquired || r.dateAcquisition || '',
        usageType: r.usageType || 'undefined',
        condition: r.condition || 'undefined',
        acquisitionCost,
        
        // Allowance Rates (using CapitalAllowanceModal field names)
        iaPercent,
        aaPercent,
        
        // Qualifying Cost fields
        qualifyingCost,
        qualifyingCostBf,
        qualifyingCostAddition,
        qualifyingCostCf,
        
        // Calculated Allowances
        ia,
        aa,
        
        // Residue Values
        residueValueBf,
        residueValueCf,
        
        // Balancing Allowance/Charge
        babc,
        
        // Claim Restrictions
        claimRestrictedPercent: num(r.claimRestrictedPercentage || r.claimRestricted || 0) || undefined,
        claimRestrictedAmount: num(r.claimRestrictedAmount || 0) || undefined,
        
        // Special Claims
        specialClaimType: r.specialClaimType || null,
        notionalAllowanceApplied: !!(r.notionalAllowanceApplied),
        para71Sch3Applied: !!(r.para71Sch3Applied || r.para71),
        
        // HP Link
        isHP,
        finance: isHP ? (r.bank || r.financingBank || '') : '',
        interestMethod: r.interestMethod || 'undefined',
        purchasePrice: isHP ? num(r.purchasePrice || r.acquisitionCost || 0) : 0,
        downPayment: isHP ? num(r.downPayment || 0) : 0,
        financeCharges: isHP ? num(r.financeCharges || 0) : 0,
        loanPeriodMonth: isHP ? num(r.loanPeriodMonths || r.loanPeriodMonth || 0) : 0,
        monthlyPrincipal: isHP ? num(r.monthlyPrincipal || 0) : 0,
        monthlyInterest: isHP ? num(r.monthlyInterest || 0) : 0,
        monthlyInstallment: isHP ? (num(r.monthlyPrincipal || 0) + num(r.monthlyInterest || 0)) : 0,
        principalBalanceBf: isHP ? num(r.principalBalanceBf || r.principalBalanceBF || 0) : 0,
        interestBalanceBf: isHP ? num(r.interestBalanceBf || r.interestBalanceBF || 0) : 0,
        loanPeriodBalanceMonth: isHP ? num(r.loanPeriodBalance || r.installmentBalanceBf || 0) : 0,
        principalPaid: isHP ? num(r.principalPaid || r.principalInterestPaid || 0) : 0,
        interestPaid: isHP ? num(r.interestPaid || 0) : 0,
        installmentPaidMonth: isHP ? num(r.installmentPaid || 0) : 0,
        interestRebate: isHP ? num(r.interestRebate || 0) : 0,
        
        // Disposal
        disposalStatus: costDisposal > 0 ? 'disposal' : 'not-applicable',
        costDisposal,
        disposalPrice: num(r.disposalPrice || 0),
        depreciationDeleted: num(r.depreciationDeleted || r.writtenOff || 0),
        
        // Control Transfers
        controlTransferIn: !!(r.controlTransferIn || r.controlIn),
        controlTransferOut: !!(r.controlTransferOut || r.controlOut),
        
        // Additional
        remarks: r.remarks || '',
        
        // Legacy fields for backward compatibility
        cost: qualifyingCost,
        allowanceRate: aaPercent,
        allowanceAmount: ia + aa,
        writtenDownValue: residueValueCf,
        yearAcquired: parseYear(r),
      })
    })
  })
  
  // Calculate totals matching CapitalAllowanceTotals interface
  const totals = assets.reduce((acc, a) => {
    acc.totalCost += num(a.acquisitionCost || a.cost)
    acc.totalQualifyingCost += num(a.qualifyingCost)
    acc.totalIA += num(a.ia)
    acc.totalAA += num(a.aa)
    acc.totalAllowance += num(a.ia) + num(a.aa)
    acc.totalWDV += num(a.residueValueCf || a.writtenDownValue)
    acc.totalBABC += num(a.babc)
    acc.totalAssets += 1
    return acc
  }, { 
    totalCost: 0, 
    totalQualifyingCost: 0,
    totalIA: 0,
    totalAA: 0,
    totalAllowance: 0, 
    totalWDV: 0, 
    totalBABC: 0,
    totalAssets: 0 
  })
  
  return { assets, totals }
}

module.exports = { mapCAAssetsFromResult }

