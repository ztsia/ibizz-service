const express = require('express')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const { processFile } = process.env.FAHPCA_AI_ENABLED === 'true'
  ? require('../services/fahpcaAiProcessorService')
  : require('../services/fahpcaProcessorService')
const ReportService = require('../services/fahpcaReportService')

const router = express.Router()
const storage = multer.memoryStorage()
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024, files: 1 } })

const jobs = new Map()
const FAHPCAJobRepository = require('../repositories/FAHPCAJobRepository')
const jobRepo = new FAHPCAJobRepository()

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' })
  const fileId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const jobObj = {
    fileId,
    fileName: req.file.originalname,
    fileSize: req.file.size,
    uploadedAt: new Date().toISOString(),
    buffer: req.file.buffer,
    status: 'uploaded',
  }
  jobs.set(fileId, jobObj)
  jobRepo.createJob({ fileId, status: 'uploaded', fileName: req.file.originalname, fileSize: req.file.size, uploadedAt: new Date() }).catch(() => {})
  res.json({ fileId, fileName: req.file.originalname, fileSize: req.file.size, uploadedAt: new Date().toISOString() })
})

router.post('/process/:fileId', async (req, res) => {
  const { fileId } = req.params
  const job = jobs.get(fileId)
  if (!job) return res.status(404).json({ error: 'File not found' })
  job.status = 'processing'
  job.progress = 0
  job.currentStep = 'Initializing'

  processFile(fileId, job.buffer, (p) => {
    const cur = jobs.get(fileId)
    if (cur) { cur.progress = p.percentage; cur.currentStep = p.message }
    jobRepo.updateStatusByFileId(fileId, { status: 'processing', progress: p.percentage, currentStep: p.message }).catch(() => {})
  }).then(result => {
    const outDir = path.join(process.cwd(), 'output')
    const outPath = path.join(outDir, `fahpca_results_${fileId}.json`)
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(outPath, JSON.stringify(result, null, 2), 'utf8')
    const cur = jobs.get(fileId)
    if (cur) {
      cur.status = 'completed'
      cur.progress = 100
      cur.currentStep = 'Processing completed'
      cur.result = result
      cur.resultPath = outPath
    }
    jobRepo.updateStatusByFileId(fileId, { status: 'completed', progress: 100, currentStep: 'Processing completed', completedAt: new Date(), resultPath: outPath }).catch(() => {})
  }).catch(err => {
    const cur = jobs.get(fileId)
    if (cur) {
      cur.status = 'failed'
      cur.progress = 0
      cur.currentStep = 'Processing failed'
      cur.error = err?.message || 'Processing error'
    }
    jobRepo.updateStatusByFileId(fileId, { status: 'failed', progress: 0, currentStep: 'Processing failed', error: err?.message || 'Processing error' }).catch(() => {})
  })

  res.json({ success: true, fileId, status: 'processing' })
})

router.get('/process/:fileId/status', async (req, res) => {
  const { fileId } = req.params
  const job = jobs.get(fileId)
  if (job) return res.json({ fileId, status: job.status, progress: job.progress || 0, currentStep: job.currentStep || '' })
  const persisted = await jobRepo.getByFileId(fileId).catch(() => null)
  if (!persisted) return res.status(404).json({ error: 'Processing status not found' })
  res.json({ fileId, status: persisted.status, progress: persisted.progress || 0, currentStep: persisted.currentStep || '' })
})

router.get('/results/:fileId', async (req, res) => {
  const { fileId } = req.params
  const job = jobs.get(fileId)
  if (job && job.status === 'completed' && job.result) return res.json(job.result)
  const persisted = await jobRepo.getByFileId(fileId).catch(() => null)
  if (!persisted || persisted.status !== 'completed' || !persisted.resultPath || !fs.existsSync(persisted.resultPath)) return res.status(404).json({ error: 'Results not found' })
  try {
    const json = JSON.parse(fs.readFileSync(persisted.resultPath, 'utf8'))
    return res.json(json)
  } catch (e) {
    return res.status(500).json({ error: 'Failed to read persisted results' })
  }
})

router.get('/results/:fileId/validation-report', (req, res) => {
  const { fileId } = req.params
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const { validateV2Sheets } = require('../services/fahpcaValidationRules')
    const { normalizeSheets } = require('../services/fahpcaValidationAdapter')
    const normalized = normalizeSheets(job.result.sheets)
    const issues = validateV2Sheets(normalized)
    return res.json({ fileId, totalIssues: issues.length, issues })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.get('/results/:fileId/download', (req, res) => {
  const { fileId } = req.params
  const format = (req.query.format || 'xlsx').toString()
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Disposition', `attachment; filename="processed_${fileId}.json"`)
    return res.send(JSON.stringify(job.result))
  }
  const wb = ReportService.buildWorkbook(job.result)
  return ReportService.streamXlsx(res, wb, `processed_${fileId}.xlsx`)
})

router.post('/reports/fa/generate', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  if (!fileId) return res.status(400).json({ error: 'fileId is required' })
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const out = await ReportService.generateFAReport(job.result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/fa/generate-summary', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  if (!fileId) return res.status(400).json({ error: 'fileId is required' })
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const out = await ReportService.generateFASummaryReport(job.result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/fa/generate-disposal', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  if (!fileId) return res.status(400).json({ error: 'fileId is required' })
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const out = await ReportService.generateFADisposalReport(job.result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/hp/generate', (req, res) => { res.json(ReportService.queueReport('hp', req.body)) })
router.post('/reports/hp/schedule/generate', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  if (!fileId) return res.status(400).json({ error: 'fileId is required' })
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const out = await ReportService.generateHPScheduleReport(job.result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/ca/schedule/generate', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  if (!fileId) return res.status(400).json({ error: 'fileId is required' })
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const out = await ReportService.generateCAScheduleReport(job.result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

// Generate Unabsorbed Losses Report
router.post('/reports/unabsorbed-losses/generate', async (req, res) => {
  try {
    const { entries, totals, companyInfo, taxYear } = req.body
    if (!entries || !Array.isArray(entries)) {
      return res.status(400).json({ error: 'entries array is required' })
    }
    const out = await ReportService.generateUnabsorbedLossesReport(
      { entries, totals },
      companyInfo || {},
      taxYear || new Date().getFullYear()
    )
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.get('/reports/:type/status/:reportId', (req, res) => {
  const out = ReportService.getReportStatus(req.params.reportId)
  res.json(out)
})
router.get('/reports/:type/download/:reportId', (req, res) => {
  const { type, reportId } = req.params
  const pdfPath = ReportService.getReportFilePath(reportId)
  if (!pdfPath || !fs.existsSync(pdfPath)) return res.status(404).json({ error: 'Report not found' })
  
  // Generate a friendly filename based on report type
  const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const filenameMap = {
    'unabsorbed-losses': `Summary_of_Unabsorbed_Business_Losses_${timestamp}.pdf`,
    'fa': `Fixed_Assets_Report_${timestamp}.pdf`,
    'fa-summary': `Fixed_Assets_Summary_${timestamp}.pdf`,
    'fa-disposal': `Fixed_Assets_Disposal_Report_${timestamp}.pdf`,
    'hp': `Hire_Purchase_Report_${timestamp}.pdf`,
    'hp-schedule': `Hire_Purchase_Schedule_${timestamp}.pdf`,
    'ca': `Capital_Allowance_Report_${timestamp}.pdf`,
    'ca-schedule': `Capital_Allowance_Schedule_${timestamp}.pdf`,
  }
  const filename = filenameMap[type] || `Report_${type}_${timestamp}.pdf`
  
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  return res.sendFile(pdfPath)
})
router.get('/reports/fa/history', (req, res) => { res.json(ReportService.getReportHistory()) })

router.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() })
})

router.get('/template/download', (req, res) => {
  const templatePath = path.resolve(process.cwd(), 'templates', 'fahpca', 'CA_HP_FA_import_empty_template.xlsx')
  if (!fs.existsSync(templatePath)) {
    return res.status(404).json({ error: 'Template not found' })
  }
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', 'attachment; filename="CA_HP_FA_import_template.xlsx"')
  return res.sendFile(templatePath)
})
router.delete('/reports/fa/:reportId', (req, res) => { res.json({ success: true }) })

router.post('/ca/commit/:fileId', async (req, res) => {
  const { fileId } = req.params
  const { taxFilingId } = req.body || {}
  if (!taxFilingId || !/^[a-fA-F0-9]{24}$/.test(String(taxFilingId))) return res.status(400).json({ error: 'Valid taxFilingId (ObjectId) required' })
  const job = jobs.get(fileId)
  if (!job || job.status !== 'completed' || !job.result) return res.status(404).json({ error: 'Results not found' })
  try {
    const { mapCAAssetsFromResult } = require('../services/fahpcaCABridgeService')
    const data = mapCAAssetsFromResult(job.result)
    const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository')
    const repo = new CapitalAllowanceRepository()
    const saved = await repo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, data)
    return res.json({ success: true, fileId, taxFilingId, totals: saved?.totals || data.totals })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

// ============================================
// Manual Asset CRUD Operations
// ============================================

// In-memory storage for manual assets (will be replaced with database in production)
const manualAssets = {
  fa: new Map(),
  hp: new Map(),
  ca: new Map(),
}

// CA Settings storage
const caSettings = new Map()

// Helper to generate unique ID
const generateId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`

// Helper to paginate results
const paginateResults = (items, page = 1, pageSize = 10) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1)
  const size = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 10)) // Max 100 items per page
  const total = items.length
  const totalPages = Math.ceil(total / size)
  const startIndex = (pageNum - 1) * size
  const endIndex = startIndex + size
  const paginatedItems = items.slice(startIndex, endIndex)
  
  return {
    items: paginatedItems,
    pagination: {
      current: pageNum,
      pageSize: size,
      total,
      totalPages,
      startIndex: startIndex + 1,
      endIndex: Math.min(endIndex, total),
    }
  }
}

// ============================================
// Fixed Assets (FA) CRUD
// ============================================

// Get all FA assets
router.get('/assets/fa', (req, res) => {
  const { taxFilingId, fileId, page, pageSize, limit } = req.query
  const assets = Array.from(manualAssets.fa.values()).filter(a => {
    if (taxFilingId && a.taxFilingId !== taxFilingId) return false
    if (fileId && a.fileId !== fileId) return false
    return true
  })
  
  // Apply pagination if requested
  const paginationSize = pageSize || limit || 10
  if (page || pageSize || limit) {
    const paginated = paginateResults(assets, page, paginationSize)
    return res.json({ 
      success: true, 
      assets: paginated.items,
      pagination: paginated.pagination
    })
  }
  
  // Return all assets if no pagination requested (backward compatibility)
  res.json({ success: true, assets })
})

// Get single FA asset
router.get('/assets/fa/:id', (req, res) => {
  const asset = manualAssets.fa.get(req.params.id)
  if (!asset) return res.status(404).json({ error: 'Asset not found' })
  res.json({ success: true, asset })
})

// Create FA asset
router.post('/assets/fa', (req, res) => {
  const id = generateId('fa')
  const asset = {
    id,
    recordType: 'fixedAsset',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...req.body,
  }
  manualAssets.fa.set(id, asset)
  
  // If linked to HP, create/update HP record
  if (asset.isHP) {
    const hpId = asset.linkedHPId || generateId('hp')
    const hpAsset = {
      id: hpId,
      recordType: 'hirePurchase',
      linkedFAId: id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      description: asset.description,
      assetType: asset.assetType,
      yearAcquired: asset.yearAcquired,
      dateAcquired: asset.dateAcquired,
      taxFilingId: asset.taxFilingId,
      fileId: asset.fileId,
      // HP-specific fields from FA
      financingBank: asset.financingBank,
      interestMethod: asset.interestMethod,
      purchasePrice: asset.purchasePrice,
      downPayment: asset.downPayment,
      financeCharges: asset.financeCharges,
      loanPeriodMonths: asset.loanPeriodMonths,
      monthlyPrincipal: asset.monthlyPrincipal,
      monthlyInterest: asset.monthlyInterest,
      principalBalanceBF: asset.principalBalanceBF,
      interestBalanceBF: asset.interestBalanceBF,
      loanPeriodBalance: asset.loanPeriodBalance,
      principalPaid: asset.principalPaid,
      interestPaid: asset.interestPaid,
      installmentPaid: asset.installmentPaid,
      interestRebate: asset.interestRebate,
    }
    manualAssets.hp.set(hpId, hpAsset)
    asset.linkedHPId = hpId
  }
  
  // If linked to CA, create/update CA record
  if (asset.claimCA) {
    const caId = asset.linkedCAId || generateId('ca')
    const caAsset = {
      id: caId,
      recordType: 'capitalAllowance',
      linkedFAId: id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      description: asset.description,
      assetType: asset.assetType,
      yearAcquired: asset.yearAcquired,
      dateAcquired: asset.dateAcquired,
      taxFilingId: asset.taxFilingId,
      fileId: asset.fileId,
      // CA-specific fields
      usageType: asset.usageType,
      condition: asset.condition,
      qualifyingCost: asset.qualifyingCost,
      iaPercentage: asset.iaPercentage,
      aaPercentage: asset.aaPercentage,
      qualifyingCostBF: asset.qualifyingCostBF,
      qualifyingCostAddition: asset.qualifyingCostAddition,
      residueValueBF: asset.residueValueBF,
      claimRestrictedPercentage: asset.claimRestrictedPercentage,
      claimRestrictedAmount: asset.claimRestrictedAmount,
      specialClaimType: asset.specialClaimType,
      notionalAllowanceApplied: asset.notionalAllowanceApplied,
      para71Sch3Applied: asset.para71Sch3Applied,
    }
    manualAssets.ca.set(caId, caAsset)
    asset.linkedCAId = caId
  }
  
  res.status(201).json({ success: true, asset })
})

// Update FA asset
router.put('/assets/fa/:id', (req, res) => {
  const existing = manualAssets.fa.get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Asset not found' })
  
  const updated = {
    ...existing,
    ...req.body,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  }
  manualAssets.fa.set(req.params.id, updated)
  
  // Sync linked HP if exists
  if (updated.linkedHPId && manualAssets.hp.has(updated.linkedHPId)) {
    const hp = manualAssets.hp.get(updated.linkedHPId)
    manualAssets.hp.set(updated.linkedHPId, {
      ...hp,
      description: updated.description,
      assetType: updated.assetType,
      yearAcquired: updated.yearAcquired,
      dateAcquired: updated.dateAcquired,
      financingBank: updated.financingBank,
      interestMethod: updated.interestMethod,
      purchasePrice: updated.purchasePrice,
      downPayment: updated.downPayment,
      financeCharges: updated.financeCharges,
      loanPeriodMonths: updated.loanPeriodMonths,
      monthlyPrincipal: updated.monthlyPrincipal,
      monthlyInterest: updated.monthlyInterest,
      principalPaid: updated.principalPaid,
      interestPaid: updated.interestPaid,
      updatedAt: new Date().toISOString(),
    })
  }
  
  // Sync linked CA if exists
  if (updated.linkedCAId && manualAssets.ca.has(updated.linkedCAId)) {
    const ca = manualAssets.ca.get(updated.linkedCAId)
    manualAssets.ca.set(updated.linkedCAId, {
      ...ca,
      description: updated.description,
      assetType: updated.assetType,
      yearAcquired: updated.yearAcquired,
      dateAcquired: updated.dateAcquired,
      qualifyingCost: updated.qualifyingCost,
      iaPercentage: updated.iaPercentage,
      aaPercentage: updated.aaPercentage,
      updatedAt: new Date().toISOString(),
    })
  }
  
  res.json({ success: true, asset: updated })
})

// Delete FA asset
router.delete('/assets/fa/:id', (req, res) => {
  const existing = manualAssets.fa.get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Asset not found' })
  
  // Remove linked HP if exists
  if (existing.linkedHPId) {
    manualAssets.hp.delete(existing.linkedHPId)
  }
  
  // Remove linked CA if exists
  if (existing.linkedCAId) {
    manualAssets.ca.delete(existing.linkedCAId)
  }
  
  manualAssets.fa.delete(req.params.id)
  res.json({ success: true, message: 'Asset deleted' })
})

// ============================================
// Hire Purchase (HP) CRUD
// ============================================

// Get all HP assets
router.get('/assets/hp', (req, res) => {
  const { taxFilingId, fileId, page, pageSize, limit } = req.query
  const assets = Array.from(manualAssets.hp.values()).filter(a => {
    if (taxFilingId && a.taxFilingId !== taxFilingId) return false
    if (fileId && a.fileId !== fileId) return false
    return true
  })
  
  // Apply pagination if requested
  const paginationSize = pageSize || limit || 10
  if (page || pageSize || limit) {
    const paginated = paginateResults(assets, page, paginationSize)
    return res.json({ 
      success: true, 
      assets: paginated.items,
      pagination: paginated.pagination
    })
  }
  
  // Return all assets if no pagination requested (backward compatibility)
  res.json({ success: true, assets })
})

// Get single HP asset
router.get('/assets/hp/:id', (req, res) => {
  const asset = manualAssets.hp.get(req.params.id)
  if (!asset) return res.status(404).json({ error: 'Asset not found' })
  res.json({ success: true, asset })
})

// Create HP asset
router.post('/assets/hp', (req, res) => {
  const id = generateId('hp')
  const asset = {
    id,
    recordType: 'hirePurchase',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...req.body,
  }
  manualAssets.hp.set(id, asset)
  
  // If linked to CA, create/update CA record
  if (asset.claimCA) {
    const caId = asset.linkedCAId || generateId('ca')
    const qualifyingCost = asset.isHP 
      ? (Number(asset.principalPaid || 0) + Number(asset.downPayment || 0))
      : Number(asset.acquisitionCost || 0)
    
    const caAsset = {
      id: caId,
      recordType: 'capitalAllowance',
      linkedHPId: id,
      isHP: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      description: asset.description,
      assetType: asset.assetType,
      yearAcquired: asset.yearAcquired,
      dateAcquired: asset.dateAcquired,
      taxFilingId: asset.taxFilingId,
      fileId: asset.fileId,
      // CA-specific fields
      usageType: asset.usageType,
      condition: asset.condition,
      qualifyingCost,
      acquisitionCost: asset.acquisitionCost,
      iaPercentage: asset.iaPercentage,
      aaPercentage: asset.aaPercentage,
      qualifyingCostBF: asset.qualifyingCostBF,
      qualifyingCostAddition: asset.qualifyingCostAddition,
      residueValueBF: asset.residueValueBF,
      claimRestrictedPercentage: asset.claimRestrictedPercentage,
      claimRestrictedAmount: asset.claimRestrictedAmount,
      specialClaimType: asset.specialClaimType,
      notionalAllowanceApplied: asset.notionalAllowanceApplied,
      para71Sch3Applied: asset.para71Sch3Applied,
      // HP fields for CA
      financingBank: asset.financingBank,
      purchasePrice: asset.purchasePrice,
      downPayment: asset.downPayment,
      principalPaid: asset.principalPaid,
    }
    manualAssets.ca.set(caId, caAsset)
    asset.linkedCAId = caId
  }
  
  res.status(201).json({ success: true, asset })
})

// Update HP asset
router.put('/assets/hp/:id', (req, res) => {
  const existing = manualAssets.hp.get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Asset not found' })
  
  const updated = {
    ...existing,
    ...req.body,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  }
  manualAssets.hp.set(req.params.id, updated)
  
  // Sync linked FA if exists
  if (updated.linkedFAId && manualAssets.fa.has(updated.linkedFAId)) {
    const fa = manualAssets.fa.get(updated.linkedFAId)
    manualAssets.fa.set(updated.linkedFAId, {
      ...fa,
      description: updated.description,
      assetType: updated.assetType,
      financingBank: updated.financingBank,
      purchasePrice: updated.purchasePrice,
      downPayment: updated.downPayment,
      financeCharges: updated.financeCharges,
      principalPaid: updated.principalPaid,
      interestPaid: updated.interestPaid,
      updatedAt: new Date().toISOString(),
    })
  }
  
  // Sync linked CA if exists
  if (updated.linkedCAId && manualAssets.ca.has(updated.linkedCAId)) {
    const ca = manualAssets.ca.get(updated.linkedCAId)
    const qualifyingCost = Number(updated.principalPaid || 0) + Number(updated.downPayment || 0)
    manualAssets.ca.set(updated.linkedCAId, {
      ...ca,
      description: updated.description,
      assetType: updated.assetType,
      qualifyingCost,
      financingBank: updated.financingBank,
      purchasePrice: updated.purchasePrice,
      downPayment: updated.downPayment,
      principalPaid: updated.principalPaid,
      updatedAt: new Date().toISOString(),
    })
  }
  
  res.json({ success: true, asset: updated })
})

// Delete HP asset
router.delete('/assets/hp/:id', (req, res) => {
  const existing = manualAssets.hp.get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Asset not found' })
  
  // Update linked FA to remove HP link
  if (existing.linkedFAId && manualAssets.fa.has(existing.linkedFAId)) {
    const fa = manualAssets.fa.get(existing.linkedFAId)
    fa.isHP = false
    fa.linkedHPId = null
    manualAssets.fa.set(existing.linkedFAId, fa)
  }
  
  // Remove linked CA if exists
  if (existing.linkedCAId) {
    manualAssets.ca.delete(existing.linkedCAId)
  }
  
  manualAssets.hp.delete(req.params.id)
  res.json({ success: true, message: 'Asset deleted' })
})

// ============================================
// Capital Allowance (CA) CRUD
// ============================================

// Get all CA assets
router.get('/assets/ca', (req, res) => {
  const { taxFilingId, fileId, page, pageSize, limit } = req.query
  const assets = Array.from(manualAssets.ca.values()).filter(a => {
    if (taxFilingId && a.taxFilingId !== taxFilingId) return false
    if (fileId && a.fileId !== fileId) return false
    return true
  })
  
  // Apply pagination if requested
  const paginationSize = pageSize || limit || 10
  if (page || pageSize || limit) {
    const paginated = paginateResults(assets, page, paginationSize)
    return res.json({ 
      success: true, 
      assets: paginated.items,
      pagination: paginated.pagination
    })
  }
  
  // Return all assets if no pagination requested (backward compatibility)
  res.json({ success: true, assets })
})

// Get single CA asset
router.get('/assets/ca/:id', (req, res) => {
  const asset = manualAssets.ca.get(req.params.id)
  if (!asset) return res.status(404).json({ error: 'Asset not found' })
  res.json({ success: true, asset })
})

// Create CA asset
router.post('/assets/ca', (req, res) => {
  const id = generateId('ca')
  const asset = {
    id,
    recordType: 'capitalAllowance',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...req.body,
  }
  manualAssets.ca.set(id, asset)
  
  // If linked to HP, create/update HP record
  if (asset.isHP) {
    const hpId = asset.linkedHPId || generateId('hp')
    const hpAsset = {
      id: hpId,
      recordType: 'hirePurchase',
      linkedCAId: id,
      claimCA: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      description: asset.description,
      assetType: asset.assetType,
      yearAcquired: asset.yearAcquired,
      dateAcquired: asset.dateAcquired,
      taxFilingId: asset.taxFilingId,
      fileId: asset.fileId,
      // HP-specific fields
      financingBank: asset.financingBank,
      interestMethod: asset.interestMethod,
      purchasePrice: asset.purchasePrice,
      downPayment: asset.downPayment,
      financeCharges: asset.financeCharges,
      loanPeriodMonths: asset.loanPeriodMonths,
      monthlyPrincipal: asset.monthlyPrincipal,
      monthlyInterest: asset.monthlyInterest,
      principalBalanceBF: asset.principalBalanceBF,
      interestBalanceBF: asset.interestBalanceBF,
      loanPeriodBalance: asset.loanPeriodBalance,
      principalPaid: asset.principalPaid,
      interestPaid: asset.interestPaid,
      installmentPaid: asset.installmentPaid,
      interestRebate: asset.interestRebate,
    }
    manualAssets.hp.set(hpId, hpAsset)
    asset.linkedHPId = hpId
  }
  
  res.status(201).json({ success: true, asset })
})

// Update CA asset
router.put('/assets/ca/:id', (req, res) => {
  const existing = manualAssets.ca.get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Asset not found' })
  
  const updated = {
    ...existing,
    ...req.body,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  }
  manualAssets.ca.set(req.params.id, updated)
  
  // Sync linked FA if exists
  if (updated.linkedFAId && manualAssets.fa.has(updated.linkedFAId)) {
    const fa = manualAssets.fa.get(updated.linkedFAId)
    manualAssets.fa.set(updated.linkedFAId, {
      ...fa,
      qualifyingCost: updated.qualifyingCost,
      iaPercentage: updated.iaPercentage,
      aaPercentage: updated.aaPercentage,
      usageType: updated.usageType,
      condition: updated.condition,
      updatedAt: new Date().toISOString(),
    })
  }
  
  // Sync linked HP if exists
  if (updated.linkedHPId && manualAssets.hp.has(updated.linkedHPId)) {
    const hp = manualAssets.hp.get(updated.linkedHPId)
    manualAssets.hp.set(updated.linkedHPId, {
      ...hp,
      description: updated.description,
      assetType: updated.assetType,
      financingBank: updated.financingBank,
      purchasePrice: updated.purchasePrice,
      downPayment: updated.downPayment,
      financeCharges: updated.financeCharges,
      principalPaid: updated.principalPaid,
      interestPaid: updated.interestPaid,
      updatedAt: new Date().toISOString(),
    })
  }
  
  res.json({ success: true, asset: updated })
})

// Delete CA asset
router.delete('/assets/ca/:id', (req, res) => {
  const existing = manualAssets.ca.get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Asset not found' })
  
  // Update linked FA to remove CA link
  if (existing.linkedFAId && manualAssets.fa.has(existing.linkedFAId)) {
    const fa = manualAssets.fa.get(existing.linkedFAId)
    fa.claimCA = false
    fa.linkedCAId = null
    manualAssets.fa.set(existing.linkedFAId, fa)
  }
  
  // Update linked HP to remove CA link
  if (existing.linkedHPId && manualAssets.hp.has(existing.linkedHPId)) {
    const hp = manualAssets.hp.get(existing.linkedHPId)
    hp.claimCA = false
    hp.linkedCAId = null
    manualAssets.hp.set(existing.linkedHPId, hp)
  }
  
  manualAssets.ca.delete(req.params.id)
  res.json({ success: true, message: 'Asset deleted' })
})

// ============================================
// CA Settings
// ============================================

// Get CA settings
router.get('/ca/settings', (req, res) => {
  const { taxFilingId } = req.query
  if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })
  
  const settings = caSettings.get(taxFilingId) || {
    taxFilingId,
    unabsorbedCABF: 0,
    aca: 0,
    acaCF: 0,
    manualACA: false,
    manualCA: false,
    manualCAEntry: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  
  res.json({ success: true, settings })
})

// Update CA settings
router.put('/ca/settings', (req, res) => {
  const { taxFilingId } = req.body
  if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })
  
  const existing = caSettings.get(taxFilingId) || {
    taxFilingId,
    createdAt: new Date().toISOString(),
  }
  
  const updated = {
    ...existing,
    ...req.body,
    taxFilingId,
    updatedAt: new Date().toISOString(),
  }
  
  caSettings.set(taxFilingId, updated)
  res.json({ success: true, settings: updated })
})

module.exports = router
