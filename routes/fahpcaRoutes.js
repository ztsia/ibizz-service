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
  jobRepo.createJob({ fileId, status: 'uploaded', fileName: req.file.originalname, fileSize: req.file.size, uploadedAt: new Date() }).catch(() => { })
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
    jobRepo.updateStatusByFileId(fileId, { status: 'processing', progress: p.percentage, currentStep: p.message }).catch(() => { })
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
    jobRepo.updateStatusByFileId(fileId, { status: 'completed', progress: 100, currentStep: 'Processing completed', completedAt: new Date(), resultPath: outPath }).catch(() => { })
  }).catch(err => {
    const cur = jobs.get(fileId)
    if (cur) {
      cur.status = 'failed'
      cur.progress = 0
      cur.currentStep = 'Processing failed'
      cur.error = err?.message || 'Processing error'
    }
    jobRepo.updateStatusByFileId(fileId, { status: 'failed', progress: 0, currentStep: 'Processing failed', error: err?.message || 'Processing error' }).catch(() => { })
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
  const taxFilingId = req.body.taxFilingId

  try {
    let result

    // If taxFilingId provided, fetch from database
    if (taxFilingId) {
      const assets = await faRepo.getByTaxFilingId(taxFilingId)
      result = { sheets: [{ extractedData: assets.map(a => ({ ...a, recordType: 'fixedAsset' })) }] }
    } else if (fileId) {
      const job = jobs.get(fileId)
      if (!job || job.status !== 'completed' || !job.result) {
        return res.status(404).json({ error: 'Results not found' })
      }
      result = job.result
    } else {
      return res.status(400).json({ error: 'fileId or taxFilingId is required' })
    }

    const out = await ReportService.generateFAReport(result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/fa/generate-summary', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  const taxFilingId = req.body.taxFilingId

  try {
    let result

    if (taxFilingId) {
      const assets = await faRepo.getByTaxFilingId(taxFilingId)
      result = { sheets: [{ extractedData: assets.map(a => ({ ...a, recordType: 'fixedAsset' })) }] }
    } else if (fileId) {
      const job = jobs.get(fileId)
      if (!job || job.status !== 'completed' || !job.result) {
        return res.status(404).json({ error: 'Results not found' })
      }
      result = job.result
    } else {
      return res.status(400).json({ error: 'fileId or taxFilingId is required' })
    }

    const out = await ReportService.generateFASummaryReport(result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/fa/generate-disposal', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  const taxFilingId = req.body.taxFilingId

  try {
    let result

    if (taxFilingId) {
      const assets = await faRepo.getByTaxFilingId(taxFilingId)
      result = { sheets: [{ extractedData: assets.map(a => ({ ...a, recordType: 'fixedAsset' })) }] }
    } else if (fileId) {
      const job = jobs.get(fileId)
      if (!job || job.status !== 'completed' || !job.result) {
        return res.status(404).json({ error: 'Results not found' })
      }
      result = job.result
    } else {
      return res.status(400).json({ error: 'fileId or taxFilingId is required' })
    }

    const out = await ReportService.generateFADisposalReport(result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/hp/generate', (req, res) => { res.json(ReportService.queueReport('hp', req.body)) })
router.post('/reports/hp/schedule/generate', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  const taxFilingId = req.body.taxFilingId

  try {
    let result

    if (taxFilingId) {
      const assets = await hpRepo.getByTaxFilingId(taxFilingId)
      result = { sheets: [{ extractedData: assets.map(a => ({ ...a, recordType: 'hirePurchase' })) }] }
    } else if (fileId) {
      const job = jobs.get(fileId)
      if (!job || job.status !== 'completed' || !job.result) {
        return res.status(404).json({ error: 'Results not found' })
      }
      result = job.result
    } else {
      return res.status(400).json({ error: 'fileId or taxFilingId is required' })
    }

    const out = await ReportService.generateHPScheduleReport(result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
    return res.json({ reportId: out.reportId, status: 'completed' })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})
router.post('/reports/ca/schedule/generate', async (req, res) => {
  const fileId = req.body.fileId || req.body.sessionId
  const taxFilingId = req.body.taxFilingId

  try {
    let result

    if (taxFilingId) {
      const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)
      const assets = caDoc?.assets || []
      result = { sheets: [{ extractedData: assets.map(a => ({ ...a, recordType: 'capitalAllowance' })) }] }
    } else if (fileId) {
      const job = jobs.get(fileId)
      if (!job || job.status !== 'completed' || !job.result) {
        return res.status(404).json({ error: 'Results not found' })
      }
      result = job.result
    } else {
      return res.status(400).json({ error: 'fileId or taxFilingId is required' })
    }

    const out = await ReportService.generateCAScheduleReport(result, req.body.companyInfo || {}, req.body.reportingPeriod || {})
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

// MongoDB Repositories for persistent storage
const FixedAssetRepository = require('../repositories/FixedAssetRepository')
const HirePurchaseRepository = require('../repositories/HirePurchaseRepository')
const CapitalAllowanceRepository = require('../repositories/CapitalAllowanceRepository')

const faRepo = new FixedAssetRepository()
const hpRepo = new HirePurchaseRepository()
const caRepo = new CapitalAllowanceRepository()

// CA Settings - stored in CapitalAllowance collection with taxFilingId
// For now, we'll use a simple in-memory cache that gets populated from DB
const caSettingsCache = new Map()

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
router.get('/assets/fa', async (req, res) => {
  try {
    const { taxFilingId, fileId, page, pageSize, limit } = req.query

    if (!taxFilingId) {
      return res.json({ success: true, assets: [] })
    }

    let assets = await faRepo.getByTaxFilingId(taxFilingId)

    // Filter by fileId if provided
    if (fileId) {
      assets = assets.filter(a => a.fileId === fileId)
    }

    // Map MongoDB _id to id for frontend compatibility
    assets = assets.map(a => ({
      ...a,
      id: a.customId || a._id.toString(),
      recordType: 'fixedAsset',
    }))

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
  } catch (error) {
    console.error('Error fetching FA assets:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch FA assets' })
  }
})

// Get single FA asset
router.get('/assets/fa/:id', async (req, res) => {
  try {
    const asset = await faRepo.getById(req.params.id)
    if (!asset) return res.status(404).json({ error: 'Asset not found' })

    // Map for frontend compatibility
    const result = {
      ...asset,
      id: asset.customId || asset._id.toString(),
      recordType: 'fixedAsset',
    }
    res.json({ success: true, asset: result })
  } catch (error) {
    console.error('Error fetching FA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch FA asset' })
  }
})

// Create FA asset
router.post('/assets/fa', async (req, res) => {
  try {
    const assetData = {
      ...req.body,
      recordType: 'fixedAsset',
    }

    const asset = await faRepo.createAsset(assetData)

    // If linked to HP, create HP record
    if (asset.isHP && req.body.taxFilingId) {
      const hpData = {
        taxFilingId: req.body.taxFilingId,
        linkedFAId: asset.id,
        description: asset.description,
        assetType: asset.assetType,
        yearAcquired: asset.yearAcquired,
        dateAcquired: asset.dateAcquired,
        financingBank: req.body.financingBank,
        interestMethod: req.body.interestMethod,
        purchasePrice: req.body.purchasePrice,
        downPayment: req.body.downPayment,
        financeCharges: req.body.financeCharges,
        loanPeriodMonths: req.body.loanPeriodMonths,
        monthlyPrincipal: req.body.monthlyPrincipal,
        monthlyInterest: req.body.monthlyInterest,
        principalBalanceBF: req.body.principalBalanceBF,
        interestBalanceBF: req.body.interestBalanceBF,
        loanPeriodBalance: req.body.loanPeriodBalance,
        principalPaid: req.body.principalPaid,
        interestPaid: req.body.interestPaid,
        installmentPaid: req.body.installmentPaid,
        interestRebate: req.body.interestRebate,
      }
      const hpAsset = await hpRepo.createAsset(hpData)
      asset.linkedHPId = hpAsset.id
      // Update FA with HP link
      await faRepo.updateAsset(asset.id, { linkedHPId: hpAsset.id, hpRecordId: hpAsset._id })
    }

    res.status(201).json({ success: true, asset })
  } catch (error) {
    console.error('Error creating FA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to create FA asset' })
  }
})

// Update FA asset
router.put('/assets/fa/:id', async (req, res) => {
  try {
    const updated = await faRepo.updateAsset(req.params.id, req.body)
    if (!updated) return res.status(404).json({ error: 'Asset not found' })

    // Sync linked HP if exists
    if (updated.linkedHPId || updated.hpRecordId) {
      const hpId = updated.linkedHPId || updated.hpRecordId?.toString()
      if (hpId) {
        await hpRepo.updateAsset(hpId, {
          description: updated.description,
          assetType: updated.assetType,
          yearAcquired: updated.yearAcquired,
          dateAcquired: updated.dateAcquired,
          financingBank: req.body.financingBank,
          interestMethod: req.body.interestMethod,
          purchasePrice: req.body.purchasePrice,
          downPayment: req.body.downPayment,
          financeCharges: req.body.financeCharges,
          loanPeriodMonths: req.body.loanPeriodMonths,
          monthlyPrincipal: req.body.monthlyPrincipal,
          monthlyInterest: req.body.monthlyInterest,
          principalPaid: req.body.principalPaid,
          interestPaid: req.body.interestPaid,
        })
      }
    }

    res.json({ success: true, asset: updated })
  } catch (error) {
    console.error('Error updating FA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to update FA asset' })
  }
})

// Delete FA asset
router.delete('/assets/fa/:id', async (req, res) => {
  try {
    const existing = await faRepo.getById(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Asset not found' })

    // Remove linked HP if exists
    if (existing.linkedHPId || existing.hpRecordId) {
      const hpId = existing.linkedHPId || existing.hpRecordId?.toString()
      if (hpId) {
        await hpRepo.deleteAsset(hpId)
      }
    }

    await faRepo.deleteAsset(req.params.id)
    res.json({ success: true, message: 'Asset deleted' })
  } catch (error) {
    console.error('Error deleting FA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to delete FA asset' })
  }
})

// ============================================
// Hire Purchase (HP) CRUD
// ============================================

// Get all HP assets
router.get('/assets/hp', async (req, res) => {
  try {
    const { taxFilingId, fileId, page, pageSize, limit } = req.query

    if (!taxFilingId) {
      return res.json({ success: true, assets: [] })
    }

    let assets = await hpRepo.getByTaxFilingId(taxFilingId)

    // Filter by fileId if provided
    if (fileId) {
      assets = assets.filter(a => a.fileId === fileId)
    }

    // Map MongoDB _id to id for frontend compatibility
    assets = assets.map(a => ({
      ...a,
      id: a.customId || a._id.toString(),
      recordType: 'hirePurchase',
    }))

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
  } catch (error) {
    console.error('Error fetching HP assets:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch HP assets' })
  }
})

// Get single HP asset
router.get('/assets/hp/:id', async (req, res) => {
  try {
    const asset = await hpRepo.getById(req.params.id)
    if (!asset) return res.status(404).json({ error: 'Asset not found' })

    // Map for frontend compatibility
    const result = {
      ...asset,
      id: asset.customId || asset._id.toString(),
      recordType: 'hirePurchase',
    }
    res.json({ success: true, asset: result })
  } catch (error) {
    console.error('Error fetching HP asset:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch HP asset' })
  }
})

// Create HP asset
router.post('/assets/hp', async (req, res) => {
  try {
    const assetData = {
      ...req.body,
      recordType: 'hirePurchase',
    }

    const asset = await hpRepo.createAsset(assetData)

    res.status(201).json({ success: true, asset })
  } catch (error) {
    console.error('Error creating HP asset:', error)
    res.status(500).json({ error: error.message || 'Failed to create HP asset' })
  }
})

// Update HP asset
router.put('/assets/hp/:id', async (req, res) => {
  try {
    const updated = await hpRepo.updateAsset(req.params.id, req.body)
    if (!updated) return res.status(404).json({ error: 'Asset not found' })

    // Sync linked FA if exists
    if (updated.fixedAssetId || updated.linkedFAId) {
      const faId = updated.linkedFAId || updated.fixedAssetId?.toString()
      if (faId) {
        await faRepo.updateAsset(faId, {
          description: updated.description,
          assetType: updated.assetType,
          financingBank: updated.financingBank,
          purchasePrice: updated.purchasePrice,
          downPayment: updated.downPayment,
          financeCharges: updated.financeCharges,
          principalPaid: updated.principalPaid,
          interestPaid: updated.interestPaid,
        })
      }
    }

    res.json({ success: true, asset: updated })
  } catch (error) {
    console.error('Error updating HP asset:', error)
    res.status(500).json({ error: error.message || 'Failed to update HP asset' })
  }
})

// Delete HP asset
router.delete('/assets/hp/:id', async (req, res) => {
  try {
    const existing = await hpRepo.getById(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Asset not found' })

    // Update linked FA to remove HP link
    if (existing.fixedAssetId || existing.linkedFAId) {
      const faId = existing.linkedFAId || existing.fixedAssetId?.toString()
      if (faId) {
        await faRepo.updateAsset(faId, { isHP: false, linkedHPId: null, hpRecordId: null })
      }
    }

    await hpRepo.deleteAsset(req.params.id)
    res.json({ success: true, message: 'Asset deleted' })
  } catch (error) {
    console.error('Error deleting HP asset:', error)
    res.status(500).json({ error: error.message || 'Failed to delete HP asset' })
  }
})

// ============================================
// Capital Allowance (CA) CRUD
// ============================================

// Get all CA assets - retrieves from CapitalAllowance collection's assets array
router.get('/assets/ca', async (req, res) => {
  try {
    const { taxFilingId, fileId, page, pageSize, limit } = req.query

    if (!taxFilingId) {
      return res.json({ success: true, assets: [] })
    }

    // Get CA document for this tax filing
    const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)
    let assets = caDoc?.assets || []

    // Filter by fileId if provided
    if (fileId) {
      assets = assets.filter(a => a.fileId === fileId)
    }

    // Map for frontend compatibility
    assets = assets.map(a => ({
      ...a,
      id: a.id || a._id?.toString(),
      recordType: 'capitalAllowance',
    }))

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
  } catch (error) {
    console.error('Error fetching CA assets:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch CA assets' })
  }
})

// Get single CA asset
router.get('/assets/ca/:id', async (req, res) => {
  try {
    const { taxFilingId } = req.query
    if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })

    const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)
    const asset = caDoc?.assets?.find(a => a.id === req.params.id)

    if (!asset) return res.status(404).json({ error: 'Asset not found' })

    res.json({ success: true, asset: { ...asset, recordType: 'capitalAllowance' } })
  } catch (error) {
    console.error('Error fetching CA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch CA asset' })
  }
})

// Create CA asset - adds to CapitalAllowance collection's assets array
router.post('/assets/ca', async (req, res) => {
  try {
    const { taxFilingId } = req.body
    if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })

    const id = generateId('ca')
    const asset = {
      id,
      recordType: 'capitalAllowance',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...req.body,
    }

    // Get existing CA document or create new one
    let caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)
    const existingAssets = caDoc?.assets || []

    // Add the new asset
    const updatedAssets = [...existingAssets, asset]

    // Upsert the CA document
    await caRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
      assets: updatedAssets,
      totals: caDoc?.totals || { totalCost: 0, totalAllowance: 0, totalWDV: 0, totalAssets: updatedAssets.length },
    })

    // If linked to HP, create HP record
    if (asset.isHP && taxFilingId) {
      const hpData = {
        taxFilingId,
        linkedCAId: id,
        claimCA: true,
        description: asset.description,
        assetType: asset.assetType,
        yearAcquired: asset.yearAcquired,
        dateAcquired: asset.dateAcquired,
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
      const hpAsset = await hpRepo.createAsset(hpData)
      asset.linkedHPId = hpAsset.id
    }

    res.status(201).json({ success: true, asset })
  } catch (error) {
    console.error('Error creating CA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to create CA asset' })
  }
})

// Update CA asset
router.put('/assets/ca/:id', async (req, res) => {
  try {
    const { taxFilingId } = req.body
    if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })

    // Get existing CA document
    const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)
    if (!caDoc) return res.status(404).json({ error: 'CA document not found' })

    const assetIndex = caDoc.assets?.findIndex(a => a.id === req.params.id)
    if (assetIndex === -1 || assetIndex === undefined) {
      return res.status(404).json({ error: 'Asset not found' })
    }

    // Update the asset
    const existingAsset = caDoc.assets[assetIndex]
    const updated = {
      ...existingAsset,
      ...req.body,
      id: existingAsset.id,
      updatedAt: new Date().toISOString(),
    }

    caDoc.assets[assetIndex] = updated

    // Save updated CA document
    await caRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
      assets: caDoc.assets,
      totals: caDoc.totals,
    })

    // Sync linked HP if exists
    if (updated.linkedHPId) {
      await hpRepo.updateAsset(updated.linkedHPId, {
        description: updated.description,
        assetType: updated.assetType,
        financingBank: updated.financingBank,
        purchasePrice: updated.purchasePrice,
        downPayment: updated.downPayment,
        financeCharges: updated.financeCharges,
        principalPaid: updated.principalPaid,
        interestPaid: updated.interestPaid,
      })
    }

    res.json({ success: true, asset: updated })
  } catch (error) {
    console.error('Error updating CA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to update CA asset' })
  }
})

// Delete CA asset
router.delete('/assets/ca/:id', async (req, res) => {
  try {
    const { taxFilingId } = req.query
    if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })

    // Get existing CA document
    const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)
    if (!caDoc) return res.status(404).json({ error: 'CA document not found' })

    const assetIndex = caDoc.assets?.findIndex(a => a.id === req.params.id)
    if (assetIndex === -1 || assetIndex === undefined) {
      return res.status(404).json({ error: 'Asset not found' })
    }

    const existing = caDoc.assets[assetIndex]

    // Update linked FA to remove CA link
    if (existing.linkedFAId) {
      await faRepo.updateAsset(existing.linkedFAId, { claimCA: false, linkedCAId: null, caRecordId: null })
    }

    // Update linked HP to remove CA link
    if (existing.linkedHPId) {
      await hpRepo.updateAsset(existing.linkedHPId, { claimCA: false, linkedCAId: null, caRecordId: null })
    }

    // Remove the asset from array
    caDoc.assets.splice(assetIndex, 1)

    // Save updated CA document
    await caRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
      assets: caDoc.assets,
      totals: { ...caDoc.totals, totalAssets: caDoc.assets.length },
    })

    res.json({ success: true, message: 'Asset deleted' })
  } catch (error) {
    console.error('Error deleting CA asset:', error)
    res.status(500).json({ error: error.message || 'Failed to delete CA asset' })
  }
})

// ============================================
// CA Settings
// ============================================

// Get CA settings - stored in CapitalAllowance collection
router.get('/ca/settings', async (req, res) => {
  try {
    const { taxFilingId } = req.query
    if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })

    // Get CA document to extract settings
    const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)

    // Check cache first, then DB
    let settings = caSettingsCache.get(taxFilingId) || caDoc?.settings || {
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
  } catch (error) {
    console.error('Error fetching CA settings:', error)
    res.status(500).json({ error: error.message || 'Failed to fetch CA settings' })
  }
})

// Update CA settings - stored in CapitalAllowance collection
router.put('/ca/settings', async (req, res) => {
  try {
    const { taxFilingId } = req.body
    if (!taxFilingId) return res.status(400).json({ error: 'taxFilingId is required' })

    // Get existing CA document
    const caDoc = await caRepo.getCapitalAllowanceByTaxFilingId(taxFilingId)

    const existingSettings = caSettingsCache.get(taxFilingId) || caDoc?.settings || {
      taxFilingId,
      createdAt: new Date().toISOString(),
    }

    const updated = {
      ...existingSettings,
      ...req.body,
      taxFilingId,
      updatedAt: new Date().toISOString(),
    }

    // Update cache
    caSettingsCache.set(taxFilingId, updated)

    // Save to DB - add settings to CA document
    await caRepo.upsertCapitalAllowanceByTaxFilingId(taxFilingId, {
      assets: caDoc?.assets || [],
      totals: caDoc?.totals || { totalCost: 0, totalAllowance: 0, totalWDV: 0, totalAssets: 0 },
      settings: updated,
    })

    res.json({ success: true, settings: updated })
  } catch (error) {
    console.error('Error updating CA settings:', error)
    res.status(500).json({ error: error.message || 'Failed to update CA settings' })
  }
})

module.exports = router
