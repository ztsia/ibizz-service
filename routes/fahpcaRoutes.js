const express = require('express')
const multer = require('multer')
const path = require('path')
const fs = require('fs')
const Processor = process.env.FAHPCA_AI_ENABLED === 'true'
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

router.get('/reports/:type/status/:reportId', (req, res) => {
  const out = ReportService.getReportStatus(req.params.reportId)
  res.json(out)
})
router.get('/reports/:type/download/:reportId', (req, res) => {
  const pdfPath = ReportService.getReportFilePath(req.params.reportId)
  if (!pdfPath || !fs.existsSync(pdfPath)) return res.status(404).json({ error: 'Report not found' })
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${path.basename(pdfPath)}"`)
  return res.sendFile(pdfPath)
})
router.get('/reports/fa/history', (req, res) => { res.json(ReportService.getReportHistory()) })

router.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() })
})

router.get('/template/download', (req, res) => {
  const p1 = path.resolve(process.cwd(), '..', 'docs', 'LatestFAHPCA', 'template', 'FAHPCA_Template.xlsx')
  const p2 = path.resolve(process.cwd(), '..', 'docs', 'LatestFAHPCA', 'template', 'FAHPCA_Template.xls')
  const target = fs.existsSync(p1) ? p1 : (fs.existsSync(p2) ? p2 : null)
  if (!target) return res.status(404).json({ error: 'Template not found' })
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', 'attachment; filename="FAHPCA_Template.xlsx"')
  return res.sendFile(target)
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

module.exports = router
