const path = require('path')
const fs = require('fs')
const Handlebars = require('handlebars')
let puppeteer
try { puppeteer = require('puppeteer') } catch { puppeteer = null }

function compileTemplate(templatePath, data) {
  const src = fs.readFileSync(templatePath, 'utf8')
  const tpl = Handlebars.compile(src)
  return tpl(data)
}

function formatAmount(v, direction) {
  const n = Number(v || 0)
  const fmt = new Intl.NumberFormat('en-MY', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Math.abs(n))
  return direction === 'LESS' ? `(${fmt})` : fmt
}

function buildViewModel(payload, companyInfo) {
  const vm = {
    title: 'RECONCILIATION OF FIXED ASSETS',
    companyName: companyInfo?.name || '',
    reportDate: new Date().toLocaleDateString('en-MY'),
    fsBalance: new Intl.NumberFormat('en-MY', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(payload.fsBalance || 0)),
    caBalance: new Intl.NumberFormat('en-MY', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(payload.caBalance || 0)),
    lessItems: [],
    addItems: [],
  }
  const items = Array.isArray(payload.items) ? payload.items : []
  items.forEach(it => {
    const row = {
      label: `${String(it.type || '').replace(/_/g, ' ')}`,
      code: (String(it.assetType || '') || '').toUpperCase(),
      description: it.description || 'N/A',
      amount: formatAmount(it.amount, it.direction),
    }
    if (it.direction === 'LESS') vm.lessItems.push(row)
    else vm.addItems.push(row)
  })
  return vm
}

function buildHtml(payload, companyInfo) {
  const tplPath = path.resolve(process.cwd(), 'templates', 'reconciliation', 'fa-reconciliation-amounts.html')
  const vm = buildViewModel(payload, companyInfo)
  return compileTemplate(tplPath, vm)
}

async function renderPdf(html) {
  if (!puppeteer) throw new Error('puppeteer not installed')
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'networkidle0' })
    const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '16mm', right: '12mm', bottom: '16mm', left: '12mm' } })
    return pdfBuffer
  } finally {
    await browser.close()
  }
}

module.exports = { buildHtml, renderPdf }

