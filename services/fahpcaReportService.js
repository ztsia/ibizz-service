const path = require('path')
const fs = require('fs')
const { v4: uuidv4 } = require('uuid')
const Handlebars = require('handlebars')
const ExcelJS = require('exceljs')

let puppeteer
try { puppeteer = require('puppeteer') } catch { puppeteer = null }

const reportsDir = path.join(process.cwd(), 'output', 'reports')
fs.mkdirSync(reportsDir, { recursive: true })

const reportMeta = new Map()

function extractFAAssets(result) { const sheets = Array.isArray(result?.sheets) ? result.sheets : []; const assets = []; sheets.forEach(s => { const rows = Array.isArray(s.extractedData) ? s.extractedData : []; rows.filter(r => r.recordType === 'fixedAsset').forEach(r => assets.push(r)) }); return assets }
function extractHPAssets(result) { const sheets = Array.isArray(result?.sheets) ? result.sheets : []; const assets = []; sheets.forEach(s => { const rows = Array.isArray(s.extractedData) ? s.extractedData : []; rows.filter(r => r.recordType === 'hirePurchase').forEach(r => assets.push(r)) }); return assets }
function extractCAAssets(result) { const sheets = Array.isArray(result?.sheets) ? result.sheets : []; const assets = []; sheets.forEach(s => { const rows = Array.isArray(s.extractedData) ? s.extractedData : []; rows.filter(r => r.recordType === 'capitalAllowance').forEach(r => assets.push(r)) }); return assets }

function compileTemplate(templatePath, data) { const src = fs.readFileSync(templatePath, 'utf8'); const tpl = Handlebars.compile(src); return tpl(data) }

async function renderPdf(html, reportId) {
  if (!puppeteer) throw new Error('puppeteer not installed')
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'networkidle0' })
    const pdfPath = path.join(reportsDir, `${reportId}.pdf`)
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, margin: { top: '16mm', right: '12mm', bottom: '16mm', left: '12mm' } })
    return pdfPath
  } finally { await browser.close() }
}

function queueReport(type, payload) { const reportId = uuidv4(); reportMeta.set(reportId, { reportId, type, status: 'queued', createdAt: new Date().toISOString() }); return { reportId, status: 'queued' } }

async function generateFAReport(result, companyInfo, reportingPeriod) {
  const reportId = uuidv4(); reportMeta.set(reportId, { reportId, type: 'fa', status: 'generating', createdAt: new Date().toISOString() })
  const assets = extractFAAssets(result)
  const totals = assets.reduce((acc, a) => { const costCF = Number(a.costCF || 0); const depreciationCF = Number(a.depreciationCF || 0); const nbvCF = Number(a.nbvCF || (costCF - depreciationCF)); acc.count += 1; acc.costCF += costCF; acc.depreciationCF += depreciationCF; acc.nbvCF += nbvCF; return acc }, { count: 0, costCF: 0, depreciationCF: 0, nbvCF: 0 })
  const tplPath = path.resolve(process.cwd(), 'templates', 'fahpca', 'fa-report-template.html')
  const html = compileTemplate(tplPath, { companyName: companyInfo?.name || 'Company', reportDate: new Date().toLocaleDateString('en-MY'), totalAssets: totals.count, totalCost: totals.costCF, totalDepreciation: totals.depreciationCF, totalNBV: totals.nbvCF, assets })
  const pdfPath = await renderPdf(html, reportId)
  reportMeta.set(reportId, { reportId, type: 'fa', status: 'completed', completedAt: new Date().toISOString(), filePath: pdfPath })
  return { reportId, filePath: pdfPath }
}

async function generateFASummaryReport(result, companyInfo, reportingPeriod) {
  const reportId = uuidv4(); reportMeta.set(reportId, { reportId, type: 'fa-summary', status: 'generating', createdAt: new Date().toISOString() })
  const assets = extractFAAssets(result)
  const totals = assets.reduce((acc, a) => {
    const costCF = Number(a.costCF || 0)
    const depreciationCF = Number(a.depreciationCF || 0)
    const nbvCF = Number(a.nbvCF || (costCF - depreciationCF))
    acc.count += 1
    acc.costCF += costCF
    acc.depreciationCF += depreciationCF
    acc.nbvCF += nbvCF
    return acc
  }, { count: 0, costCF: 0, depreciationCF: 0, nbvCF: 0 })
  const tplPath = path.resolve(process.cwd(), 'templates', 'fahpca', 'fa-summary-report-template.html')
  const html = compileTemplate(tplPath, { companyInfo, reportingPeriod, totals, assets })
  const pdfPath = await renderPdf(html, reportId)
  reportMeta.set(reportId, { reportId, type: 'fa-summary', status: 'completed', completedAt: new Date().toISOString(), filePath: pdfPath })
  return { reportId, filePath: pdfPath }
}

async function generateFADisposalReport(result, companyInfo, reportingPeriod) {
  const reportId = uuidv4(); reportMeta.set(reportId, { reportId, type: 'fa-disposal', status: 'generating', createdAt: new Date().toISOString() })
  const assets = extractFAAssets(result)
  const disposals = assets.filter(a => Number(a.costDisposal || 0) > 0)
  const tplPath = path.resolve(process.cwd(), 'templates', 'fahpca', 'fa-disposal-report-template.html')
  const html = compileTemplate(tplPath, { companyInfo, reportingPeriod, disposals })
  const pdfPath = await renderPdf(html, reportId)
  reportMeta.set(reportId, { reportId, type: 'fa-disposal', status: 'completed', completedAt: new Date().toISOString(), filePath: pdfPath })
  return { reportId, filePath: pdfPath }
}

async function generateHPScheduleReport(result, companyInfo, reportingPeriod) {
  const reportId = uuidv4(); reportMeta.set(reportId, { reportId, type: 'hp-schedule', status: 'generating', createdAt: new Date().toISOString() })
  const assets = extractHPAssets(result)
  const tplPath = path.resolve(process.cwd(), 'templates', 'fahpca', 'hp-schedule-detailed-template.html')
  const html = compileTemplate(tplPath, { companyInfo, reportingPeriod, assets })
  const pdfPath = await renderPdf(html, reportId)
  reportMeta.set(reportId, { reportId, type: 'hp-schedule', status: 'completed', completedAt: new Date().toISOString(), filePath: pdfPath })
  return { reportId, filePath: pdfPath }
}

async function generateCAScheduleReport(result, companyInfo, reportingPeriod) {
  const reportId = uuidv4(); reportMeta.set(reportId, { reportId, type: 'ca-schedule', status: 'generating', createdAt: new Date().toISOString() })
  const assets = extractCAAssets(result)
  const tplPath = path.resolve(process.cwd(), 'templates', 'fahpca', 'ca-schedule-detailed-template.html')
  const html = compileTemplate(tplPath, { companyInfo, reportingPeriod, assets })
  const pdfPath = await renderPdf(html, reportId)
  reportMeta.set(reportId, { reportId, type: 'ca-schedule', status: 'completed', completedAt: new Date().toISOString(), filePath: pdfPath })
  return { reportId, filePath: pdfPath }
}

// Register Handlebars helper for number formatting
Handlebars.registerHelper('formatNumber', function(value) {
  if (value === null || value === undefined || value === 0) return '-'
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
})

/**
 * Generate Unabsorbed Losses Report
 * @param {Object} data - The unabsorbed losses data
 * @param {Array} data.entries - Array of loss entries
 * @param {Object} data.totals - Totals object
 * @param {Object} companyInfo - Company information
 * @param {number} taxYear - Tax year
 */
async function generateUnabsorbedLossesReport(data, companyInfo, taxYear) {
  const reportId = uuidv4()
  reportMeta.set(reportId, { reportId, type: 'unabsorbed-losses', status: 'generating', createdAt: new Date().toISOString() })
  
  // Process entries to add isExpiring flag
  const currentYear = taxYear || new Date().getFullYear()
  const processedEntries = (data.entries || []).map(entry => {
    const baseYear = entry.yearOfAssessment === '2018 & before' ? 2018 : Number(entry.yearOfAssessment)
    const lastYACanBeUtilised = baseYear + 10
    const lossesDisregardedInYA = baseYear + 11
    const unabsorbedLossesCf = (entry.unabsorbedLossesBf || 0) + (entry.currentYearLosses || 0) - (entry.accumulatedAmountAbsorbed || 0) - (entry.disregardedDuringYear || 0)
    
    return {
      ...entry,
      unabsorbedLossesCf,
      lastYACanBeUtilised,
      lossesDisregardedInYA,
      isExpiring: lossesDisregardedInYA <= currentYear + 2
    }
  })
  
  // Calculate totals
  const totals = data.totals || {
    totalUnabsorbedLossesBf: processedEntries.reduce((sum, e) => sum + (e.unabsorbedLossesBf || 0), 0),
    totalCurrentYearLosses: processedEntries.reduce((sum, e) => sum + (e.currentYearLosses || 0), 0),
    totalAccumulatedAbsorbed: processedEntries.reduce((sum, e) => sum + (e.accumulatedAmountAbsorbed || 0), 0),
    totalDisregarded: processedEntries.reduce((sum, e) => sum + (e.disregardedDuringYear || 0), 0),
    totalUnabsorbedLossesCf: processedEntries.reduce((sum, e) => sum + (e.unabsorbedLossesCf || 0), 0)
  }
  
  const tplPath = path.resolve(process.cwd(), 'templates', 'fahpca', 'unabsorbed-losses-report-template.html')
  const html = compileTemplate(tplPath, {
    // Company Information
    companyName: companyInfo?.name || companyInfo?.companyName || 'Company',
    companyNo: companyInfo?.registrationNo || companyInfo?.companyRegistrationNo || companyInfo?.companyNo || '',
    taxFileNo: companyInfo?.taxFileNo || companyInfo?.taxIdentificationNumber || '',
    businessCode: companyInfo?.businessCode || companyInfo?.msicCode || '',
    
    // Report Information
    refNo: companyInfo?.refNo || '',
    basisPeriod: companyInfo?.basisPeriod || companyInfo?.accountingPeriod || '',
    taxYear: currentYear,
    
    // Data
    entries: processedEntries,
    totals,
    generatedDate: new Date().toLocaleDateString('en-MY', { year: 'numeric', month: 'long', day: 'numeric' })
  })
  
  const pdfPath = await renderPdf(html, reportId)
  reportMeta.set(reportId, { reportId, type: 'unabsorbed-losses', status: 'completed', completedAt: new Date().toISOString(), filePath: pdfPath })
  return { reportId, filePath: pdfPath }
}

function getReportStatus(reportId) { const meta = reportMeta.get(reportId); if (!meta) return { reportId, status: 'not_found' }; const progress = meta.status === 'completed' ? 100 : (meta.status === 'generating' ? 50 : 0); return { reportId, status: meta.status, progress } }
function getReportFilePath(reportId) { const meta = reportMeta.get(reportId); return meta?.filePath || null }
function getReportHistory() { const history = Array.from(reportMeta.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); return { history } }

function buildWorkbook(result) {
  const wb = new ExcelJS.Workbook()
  const faSheet = wb.addWorksheet('FixedAssets')
  const hpSheet = wb.addWorksheet('HirePurchase')
  const caSheet = wb.addWorksheet('CapitalAllowance')
  faSheet.columns = [ { header: 'Description', key: 'description', width: 30 }, { header: 'Type', key: 'assetType', width: 20 }, { header: 'Year', key: 'yearAcquired', width: 10 }, { header: 'Cost CF', key: 'costCF', width: 14 }, { header: 'Depreciation CF', key: 'depreciationCF', width: 18 }, { header: 'NBV CF', key: 'nbvCF', width: 14 } ]
  hpSheet.columns = [ { header: 'Description', key: 'description', width: 30 }, { header: 'Bank', key: 'bank', width: 20 }, { header: 'Purchase Price', key: 'purchasePrice', width: 16 }, { header: 'Monthly Principal', key: 'monthlyPrincipal', width: 18 }, { header: 'Monthly Interest', key: 'monthlyInterest', width: 18 } ]
  caSheet.columns = [ { header: 'Description', key: 'description', width: 30 }, { header: 'Type', key: 'assetType', width: 20 }, { header: 'Qualifying Cost', key: 'qualifyingCost', width: 18 }, { header: 'IA %', key: 'iaPercentage', width: 10 }, { header: 'AA %', key: 'aaPercentage', width: 10 } ]
  extractFAAssets(result).forEach(a => faSheet.addRow({ description: a.description || 'N/A', assetType: a.assetType || 'Fixed Asset', yearAcquired: a.yearAcquired || '', costCF: Number(a.costCF || 0), depreciationCF: Number(a.depreciationCF || 0), nbvCF: Number(a.nbvCF || 0) }))
  extractHPAssets(result).forEach(a => hpSheet.addRow({ description: a.description || 'N/A', bank: a.bank || '', purchasePrice: Number(a.purchasePrice || 0), monthlyPrincipal: Number(a.monthlyPrincipal || 0), monthlyInterest: Number(a.monthlyInterest || 0) }))
  extractCAAssets(result).forEach(a => caSheet.addRow({ description: a.description || 'N/A', assetType: a.assetType || 'Capital Allowance', qualifyingCost: Number(a.qualifyingCost || 0), iaPercentage: Number(a.iaPercentage || 0), aaPercentage: Number(a.aaPercentage || 0) }))
  ;[faSheet, hpSheet, caSheet].forEach(sh => {
    const header = sh.getRow(1)
    header.font = { bold: true }
    header.alignment = { vertical: 'middle' }
  })
  faSheet.getColumn('costCF').numFmt = '#,##0.00'
  faSheet.getColumn('depreciationCF').numFmt = '#,##0.00'
  faSheet.getColumn('nbvCF').numFmt = '#,##0.00'
  hpSheet.getColumn('purchasePrice').numFmt = '#,##0.00'
  hpSheet.getColumn('monthlyPrincipal').numFmt = '#,##0.00'
  hpSheet.getColumn('monthlyInterest').numFmt = '#,##0.00'
  caSheet.getColumn('qualifyingCost').numFmt = '#,##0.00'
  caSheet.getColumn('iaPercentage').numFmt = '0%'
  caSheet.getColumn('aaPercentage').numFmt = '0%'
  return wb
}

async function streamXlsx(res, workbook, filename) { const buffer = await workbook.xlsx.writeBuffer(); res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('Content-Disposition', `attachment; filename="${filename}"`); res.send(Buffer.from(buffer)) }

module.exports = { queueReport, generateFAReport, generateHPScheduleReport, generateCAScheduleReport, generateUnabsorbedLossesReport, getReportStatus, getReportFilePath, getReportHistory, buildWorkbook, streamXlsx }
