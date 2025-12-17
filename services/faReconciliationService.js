const fs = require('fs')
const path = require('path')
const Asset = require('../models/Asset')
const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository')
const FAHPCAJobRepository = require('../repositories/FAHPCAJobRepository')
const { categoryFromRow, overlapScore } = require('./ppeCategoryUtil')

function num(v) { const n = Number(v); return isNaN(n) ? 0 : n }
function yOf(d) { const x = new Date(d); return isNaN(x.getTime()) ? null : x.getFullYear() }
function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() }

async function loadFAHPCAResult(fileId) {
  if (!fileId) return null
  const repo = new FAHPCAJobRepository()
  const job = await repo.getByFileId(fileId).catch(() => null)
  const p = job?.resultPath
  let target = p
  if (!target) {
    const guess = path.join(process.cwd(), 'output', `fahpca_results_${fileId}.json`)
    if (fs.existsSync(guess)) target = guess
  }
  if (!target || !fs.existsSync(target)) return null
  try { return JSON.parse(fs.readFileSync(target, 'utf8')) } catch { return null }
}

function extractRows(result) {
  const sheets = Array.isArray(result?.sheets) ? result.sheets : []
  const fa = [], ca = [], hp = []
  sheets.forEach(s => {
    const rows = Array.isArray(s.extractedData) ? s.extractedData : []
    rows.forEach(r => {
      if (r.recordType === 'fixedAsset') fa.push(r)
      else if (r.recordType === 'capitalAllowance') ca.push(r)
      else if (r.recordType === 'hirePurchase') hp.push(r)
    })
  })
  return { fa, ca, hp }
}

function filterByYA(list, ya) {
  if (!ya) return list
  return list.filter(r => {
    const y1 = num(r.yearAcquired || r.year_of_assessment_acquired || r.year)
    const y2 = yOf(r.dateAcquired)
    return (y1 && y1 === ya) || (y2 && y2 === ya)
  })
}

function buildFSBalance(faRows, ya) {
  const rows = filterByYA(faRows, ya)
  return rows.reduce((acc, r) => {
    const costCF = num(r.costCF || r.cost)
    const depCF = num(r.depreciationCF || 0)
    const nbvCF = r.nbvCF !== undefined ? num(r.nbvCF) : (costCF - depCF)
    return acc + nbvCF
  }, 0)
}

function buildCABalance(caRows, ya, mode) {
  const rows = filterByYA(caRows, ya)
  return rows.reduce((acc, r) => {
    if (mode === 'claimed') return acc + num(r.caClaimed || r.allowanceAmount || 0)
    return acc + num(r.writtenDownValue || 0)
  }, 0)
}

function categoryKey(r) {
  return norm(categoryFromRow(r))
}

function computeCategorySummaries(faRows, caRows, ya) {
  const fa = filterByYA(faRows, ya)
  const ca = filterByYA(caRows, ya)
  const map = new Map()
  fa.forEach(r => {
    const k = categoryKey(r)
    const dep = num(r.depreciationCharged || r.depreciationForYear)
    const cur = map.get(k) || { category: k || 'unknown', accountingDep: 0, caIbaClaimed: 0 }
    cur.accountingDep += dep
    map.set(k, cur)
  })
  ca.forEach(r => {
    const k = categoryKey(r)
    const claimed = num(r.caClaimed || r.allowanceAmount)
    const cur = map.get(k) || { category: k || 'unknown', accountingDep: 0, caIbaClaimed: 0 }
    cur.caIbaClaimed += claimed
    map.set(k, cur)
  })
  return Array.from(map.values()).map(x => ({ ...x, difference: Number((x.accountingDep - x.caIbaClaimed).toFixed(2)) }))
}

function autoDetectItems(faRows, caRows, hpRows, ya) {
  const items = []
  const fa = filterByYA(faRows, ya)
  const ca = filterByYA(caRows, ya)
  function hpMatches(cr) {
    const minScore = Number(process.env.FA_RECON_FUZZY_MIN_SCORE || 0.6)
    const cb = String(cr.bank || '').toLowerCase()
    for (const hr of hpRows) {
      const score = overlapScore(cr.description || '', hr.description || '')
      const hb = String(hr.bank || '').toLowerCase()
      if (score >= minScore && (!cb || !hb || cb === hb)) return true
    }
    return false
  }
  const caIdx = new Map()
  ca.forEach(r => caIdx.set(norm(r.description), r))
  // Non-qualifying: FA with no CA match
  fa.forEach(r => {
    const k = norm(r.description)
    const direct = caIdx.has(k)
    let fuzzy = false
    if (!direct) {
      const minScore = Number(process.env.FA_RECON_FUZZY_MIN_SCORE || 0.6)
      for (const cr of ca) {
        const score = overlapScore(r.description || '', cr.description || '')
        if (score >= minScore && categoryFromRow(r) === categoryFromRow(cr)) { fuzzy = true; break }
      }
    }
    if (!direct && !fuzzy) {
      const costCF = num(r.costCF || r.cost)
      const depCF = num(r.depreciationCF || 0)
      const nbvCF = r.nbvCF !== undefined ? num(r.nbvCF) : (costCF - depCF)
      items.push({
        type: 'NON_QUALIFYING_EXPENDITURE',
        description: r.description || 'N/A',
        assetType: r.assetType || 'PPE',
        amount: nbvCF,
        direction: 'LESS',
        sourceRefs: { faId: r.id || '' }
      })
    }
  })
  // Subject to restriction
  ca.forEach(r => {
    const original = num(r.costCF || r.cost || 0)
    const qc = num(r.qualifyingCost || r.qualifying_expenditure || 0)
    if (qc > 0 && original > qc) {
      items.push({
        type: 'QUALIFYING_EXPENDITURE_SUBJECT_TO_RESTRICTION',
        description: r.description || 'N/A',
        assetType: r.assetType || 'PPE',
        amount: original - qc,
        direction: 'LESS',
        sourceRefs: { caId: r.id || '' }
      })
    }
  })
  // Subject to restriction via jurisdiction threshold (advisory, when CA qc missing)
  const mvLimit = Number(process.env.FA_RECON_MV_NONCOMMERCIAL_LIMIT || 0)
  if (mvLimit > 0) {
    fa.forEach(fr => {
      const cat = categoryFromRow(fr)
      const desc = String(fr.description || '').toLowerCase()
      const original = num(fr.costCF || fr.cost || 0)
      const qc = num(fr.qualifyingCost || 0)
      const isVehicle = cat.includes('motor vehicle')
      const isNonCommercial = desc.includes('non-commercial') || desc.includes('private') || desc.includes('non commercial')
      if (isVehicle && isNonCommercial && original > mvLimit && qc === 0) {
        items.push({
          type: 'QUALIFYING_EXPENDITURE_SUBJECT_TO_RESTRICTION',
          description: fr.description || 'N/A',
          assetType: fr.assetType || 'motor vehicle',
          amount: original - mvLimit,
          direction: 'LESS',
          sourceRefs: { faId: fr.id || '' }
        })
      }
    })
  }
  // Under hire purchase
  ca.forEach(r => {
    const matchedHP = hpMatches(r)
    if (matchedHP) {
      const qc = num(r.qualifyingCost || 0)
      const qbf = num(r.qualifyingCostBF || 0)
      const add = num(r.costAddition || 0)
      const amt = qc - qbf - add
      if (amt > 0) {
        items.push({
          type: 'QUALIFYING_EXPENDITURE_UNDER_HIRE_PURCHASE',
          description: r.description || 'N/A',
          assetType: r.assetType || 'PPE',
          amount: amt,
          direction: 'LESS',
          sourceRefs: { caId: r.id || '', hpMatch: true }
        })
      }
    }
  })
  // Controlled transfer-in
  ca.forEach(r => {
    const tc = num(r.controlTransferCost || 0)
    const qc = num(r.qualifyingCost || 0)
    if (tc > 0 && qc > 0 && tc > qc) {
      items.push({
        type: 'QUALIFYING_EXPENDITURE_UNDER_CONTROLLED_SALE',
        description: r.description || 'N/A',
        assetType: r.assetType || 'PPE',
        amount: tc - qc,
        direction: 'LESS',
        sourceRefs: { caId: r.id || '' }
      })
    }
  })
  return items
}

async function inferYA(taxFilingId, ya) {
  if (ya) return ya
  try {
    const TaxFilingWorkflowRepository = require('../repositories/TaxFilingWorkflowRepository')
    const wfRepo = new TaxFilingWorkflowRepository()
    const wf = await wfRepo.getWorkflowByTaxFilingId(taxFilingId).catch(() => null)
    const end =
      wf?.selectedAccountingPeriod?.basicPeriod?.endDate ||
      wf?.selectedAccountingPeriod?.accountingPeriod?.endDate
    if (end) {
      const d = new Date(end)
      if (!isNaN(d.getTime())) return d.getFullYear()
    }
  } catch {}
  return undefined
}

async function computeReconciliation({ taxFilingId, ya, fileId, caBalanceMode = 'wdv' }) {
  let faRows = [], caRows = [], hpRows = []
  const result = await loadFAHPCAResult(fileId)
  if (result) {
    const ext = extractRows(result)
    faRows = ext.fa; caRows = ext.ca; hpRows = ext.hp
  } else {
    const assets = await Asset.getByTaxFiling(taxFilingId)
    faRows = assets.map(a => ({
      description: a.assetName,
      assetType: a.assetType,
      dateAcquired: a.purchaseDate,
      cost: a.purchasePrice,
      depreciationCF: num(a.depreciation || 0),
      nbvCF: Math.max(0, num(a.purchasePrice) - num(a.depreciation))
    }))
    const repo = new CapitalAllowanceRepository()
    const caDoc = await repo.getCapitalAllowanceByTaxFilingId(taxFilingId).catch(() => null)
    caRows = (caDoc?.assets || []).map(x => ({
      id: x.id, description: x.description, assetType: x.assetType, yearAcquired: x.yearAcquired,
      cost: num(x.cost), allowanceAmount: num(x.allowanceAmount), writtenDownValue: num(x.writtenDownValue)
    }))
  }
  const alignedYA = await inferYA(taxFilingId, ya)
  const fsBalance = Number(buildFSBalance(faRows, alignedYA).toFixed(2))
  const caBalance = Number(buildCABalance(caRows, alignedYA, caBalanceMode).toFixed(2))
  const categorySummaries = computeCategorySummaries(faRows, caRows, alignedYA)
  const autoItems = autoDetectItems(faRows, caRows, hpRows, alignedYA)
  const toBeReconciled = Number((fsBalance - caBalance + autoItems.reduce((s, it) => s + (it.direction === 'LESS' ? -num(it.amount) : num(it.amount)), 0)).toFixed(2))
  return { ya: alignedYA, fsBalance, caBalance, toBeReconciled, categorySummaries, items: autoItems }
}

module.exports = { computeReconciliation }
