const Base = require('./fahpcaProcessorService')

async function processFile(fileId, buffer, progressCallback) {
  const flag = String(process.env.FAHPCA_AI_ENABLED || 'false').toLowerCase()
  if (flag !== 'true') return Base.processFile(fileId, buffer, progressCallback)
  const result = await Base.processFile(fileId, buffer, progressCallback)
  try {
    const aiBase = process.env.AI_SERVICE_URL || 'http://localhost:3001/api'
    const sheets = Array.isArray(result?.sheets) ? result.sheets : []
    for (const s of sheets) {
      const headers = Object.keys((s.extractedData?.[0]) || {})
      const sampleRows = (s.extractedData || []).slice(0, 5)
      const classifyResp = await fetch(`${aiBase}/fahpca/classify`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sheetName: s.name, headers, sampleRows }) })
      const cls = await classifyResp.json().catch(() => ({}))
      s.classification = cls?.data ? { type: cls.data.type, confidence: cls.data.confidence } : s.classification
      const extractResp = await fetch(`${aiBase}/fahpca/extract`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sheetType: s.classification?.type || 'fixedAsset', columns: headers, rows: sampleRows }) })
      const ext = await extractResp.json().catch(() => ({}))
      s.mappings = ext?.data?.mappings || s.mappings
      const validateResp = await fetch(`${aiBase}/fahpca/validate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sheetType: s.classification?.type || 'fixedAsset', data: sampleRows }) })
      const val = await validateResp.json().catch(() => ({}))
      const addIssues = Array.isArray(val?.data?.issues) ? val.data.issues : []
      if (!Array.isArray(result.validationIssues)) result.validationIssues = []
      result.validationIssues.push(...addIssues)
    }
  } catch (e) {
    // Silently ignore AI errors and keep base result
  }
  return result
}

module.exports = { processFile }
