const express = require('express')
const { v4: uuidv4 } = require('uuid')
const { computeReconciliation } = require('../services/faReconciliationService')
const FAReconciliation = require('../models/FAReconciliation')
const { auth: authenticate, authorize } = require('../middleware/auth')
const { param, body, query } = require('express-validator')
const errorHandler = require('../middleware/errorHandler')

const router = express.Router()
const enabled = process.env.FA_RECON_ENABLED !== 'false'
const ReconReport = require('../services/faReconciliationReportService')
const ReconPdf = require('../services/faReconciliationPdfService')

router.get('/health', (req, res) => res.json({ status: 'OK', enabled }))

const validateId = [param('taxFilingId').isMongoId().withMessage('Invalid taxFilingId')]
const validateCreate = [
  body('description').isString().notEmpty(),
  body('assetType').isString().notEmpty(),
  body('type').isString().notEmpty(),
  body('amount').isNumeric().custom(v => Number(v) > 0),
  body('direction').optional().isIn(['LESS', 'ADD'])
]

router.get('/:taxFilingId', authenticate, authorize(['admin','tax_preparer']), validateId, async (req, res) => {
  try {
    if (!enabled) return res.status(404).json({ error: 'FA reconciliation disabled' })
    const taxFilingId = req.params.taxFilingId
    const ya = req.query.ya ? Number(req.query.ya) : undefined
    const fileId = req.query.fileId || undefined
    const caBalanceMode = (req.query.caBalanceMode || 'wdv').toString()
    const data = await computeReconciliation({ taxFilingId, ya, fileId, caBalanceMode })
    const saved = await FAReconciliation.findOne({ taxFilingId }).lean().catch(() => null)
    const items = Array.isArray(saved?.items) ? saved.items : []
    const mergedItems = [...data.items, ...items]
    const toBeReconciled = Number((data.fsBalance - data.caBalance + mergedItems.reduce((s, it) => s + (it.direction === 'LESS' ? -Number(it.amount || 0) : Number(it.amount || 0)), 0)).toFixed(2))
    return res.json({ ...data, items: mergedItems, toBeReconciled })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.post('/:taxFilingId', authenticate, authorize(['admin','tax_preparer']), validateId, validateCreate, async (req, res) => {
  try {
    if (!enabled) return res.status(404).json({ error: 'FA reconciliation disabled' })
    const taxFilingId = req.params.taxFilingId
    const payload = req.body || {}
    const item = {
      id: uuidv4(),
      description: String(payload.description || ''),
      assetType: String(payload.assetType || 'PPE'),
      type: String(payload.type || ''),
      amount: Number(payload.amount || 0),
      direction: String(payload.direction || (payload.type && payload.type.startsWith('CAPITAL') ? 'ADD' : 'LESS')),
      sourceRefs: payload.sourceRefs || {}
    }
    const doc = await FAReconciliation.findOneAndUpdate(
      { taxFilingId },
      { $set: { updatedAt: new Date() }, $push: { items: item }, $setOnInsert: { taxFilingId } },
      { upsert: true, new: true }
    )
    return res.json({ success: true, item, items: doc.items })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.put('/:taxFilingId/:itemId', authenticate, authorize(['admin','tax_preparer']), validateId, [
  param('itemId').isString().notEmpty(),
  ...validateCreate
], async (req, res) => {
  try {
    if (!enabled) return res.status(404).json({ error: 'FA reconciliation disabled' })
    const taxFilingId = req.params.taxFilingId
    const itemId = req.params.itemId
    const payload = req.body || {}
    const update = {
      'items.$.description': String(payload.description || ''),
      'items.$.assetType': String(payload.assetType || 'PPE'),
      'items.$.type': String(payload.type || ''),
      'items.$.amount': Number(payload.amount || 0),
      'items.$.direction': String(payload.direction || (payload.type && payload.type.startsWith('CAPITAL') ? 'ADD' : 'LESS')),
      'items.$.sourceRefs': payload.sourceRefs || {}
    }
    const doc = await FAReconciliation.findOneAndUpdate(
      { taxFilingId, 'items.id': itemId },
      { $set: update, $currentDate: { updatedAt: true } },
      { new: true }
    )
    if (!doc) return res.status(404).json({ error: 'Item not found' })
    return res.json({ success: true, items: doc.items })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.delete('/:taxFilingId/:itemId', authenticate, authorize(['admin','tax_preparer']), validateId, [
  param('itemId').isString().notEmpty()
], async (req, res) => {
  try {
    if (!enabled) return res.status(404).json({ error: 'FA reconciliation disabled' })
    const taxFilingId = req.params.taxFilingId
    const itemId = req.params.itemId
    const doc = await FAReconciliation.findOneAndUpdate(
      { taxFilingId },
      { $pull: { items: { id: itemId } }, $currentDate: { updatedAt: true } },
      { new: true }
    )
    return res.json({ success: true, items: doc?.items || [] })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.get('/:taxFilingId/download', authenticate, authorize(['admin','tax_preparer']), validateId, async (req, res) => {
  try {
    if (!enabled) return res.status(404).json({ error: 'FA reconciliation disabled' })
    const taxFilingId = req.params.taxFilingId
    const ya = req.query.ya ? Number(req.query.ya) : undefined
    const fileId = req.query.fileId || undefined
    const caBalanceMode = (req.query.caBalanceMode || 'wdv').toString()
    const data = await computeReconciliation({ taxFilingId, ya, fileId, caBalanceMode })
    const saved = await FAReconciliation.findOne({ taxFilingId }).lean().catch(() => null)
    const items = Array.isArray(saved?.items) ? saved.items : []
    const payload = { ...data, items: [...data.items, ...items] }
    const wb = ReconReport.buildWorkbook(payload)
    const buffer = await wb.xlsx.writeBuffer()
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="fa-reconciliation-${taxFilingId}.xlsx"`)
    return res.send(Buffer.from(buffer))
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

router.get('/:taxFilingId/pdf', authenticate, authorize(['admin','tax_preparer']), validateId, async (req, res) => {
  try {
    if (!enabled) return res.status(404).json({ error: 'FA reconciliation disabled' })
    const taxFilingId = req.params.taxFilingId
    const ya = req.query.ya ? Number(req.query.ya) : undefined
    const fileId = req.query.fileId || undefined
    const caBalanceMode = (req.query.caBalanceMode || 'wdv').toString()
    const data = await computeReconciliation({ taxFilingId, ya, fileId, caBalanceMode })
    const saved = await FAReconciliation.findOne({ taxFilingId }).lean().catch(() => null)
    const items = Array.isArray(saved?.items) ? saved.items : []
    const payload = { ...data, items: [...data.items, ...items] }
    const html = ReconPdf.buildHtml(payload, {})
    const pdf = await ReconPdf.renderPdf(html)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="fa-reconciliation-${taxFilingId}.pdf"`)
    return res.send(pdf)
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
})

module.exports = router
