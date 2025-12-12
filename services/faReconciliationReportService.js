const ExcelJS = require('exceljs')

function buildWorkbook(payload) {
  const wb = new ExcelJS.Workbook()
  const summary = new ExcelJS.Worksheet(wb, 'Summary')
  wb.addWorksheet(summary)
  summary.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Amount (RM)', key: 'amount', width: 18 },
  ]
  summary.addRow({ metric: 'Balance as per Financial Statement', amount: Number(payload.fsBalance || 0) })
  summary.addRow({ metric: 'Balance as per CA Schedule', amount: Number(payload.caBalance || 0) })
  summary.addRow({ metric: 'To Be Reconciled', amount: Number(payload.toBeReconciled || 0) })
  summary.getColumn('amount').numFmt = '#,##0.00'

  const itemsSheet = wb.addWorksheet('Reconciliation Items')
  itemsSheet.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Type', key: 'type', width: 40 },
    { header: 'FA', key: 'description', width: 30 },
    { header: 'Asset Type', key: 'assetType', width: 18 },
    { header: 'Direction', key: 'direction', width: 10 },
    { header: 'Amount (RM)', key: 'amount', width: 18 },
  ]
  const items = Array.isArray(payload.items) ? payload.items : []
  items.forEach((it, idx) => itemsSheet.addRow({
    no: idx + 1,
    type: it.type,
    description: it.description,
    assetType: it.assetType,
    direction: it.direction,
    amount: it.direction === 'LESS' ? -Number(it.amount || 0) : Number(it.amount || 0),
  }))
  itemsSheet.getColumn('amount').numFmt = '#,##0.00'

  const catSheet = wb.addWorksheet('Category Comparison')
  catSheet.columns = [
    { header: 'Category', key: 'category', width: 30 },
    { header: 'Accounting Depreciation', key: 'acc', width: 22 },
    { header: 'CA+IBA Claimed', key: 'caiba', width: 18 },
    { header: 'Difference', key: 'diff', width: 14 },
  ]
  const cats = Array.isArray(payload.categorySummaries) ? payload.categorySummaries : []
  cats.forEach(c => catSheet.addRow({ category: c.category, acc: Number(c.accountingDep || 0), caiba: Number(c.caIbaClaimed || 0), diff: Number(c.difference || 0) }))
  catSheet.getColumn('acc').numFmt = '#,##0.00'
  catSheet.getColumn('caiba').numFmt = '#,##0.00'
  catSheet.getColumn('diff').numFmt = '#,##0.00'
  return wb
}

module.exports = { buildWorkbook }
