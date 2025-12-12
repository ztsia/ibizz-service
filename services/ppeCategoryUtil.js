function normalizeCategory(s) {
  const t = String(s || '').toLowerCase()
  if (!t) return 'unknown'
  if (t.includes('furniture')) return 'furniture & fittings'
  if (t.includes('computer') || t.includes('it')) return 'computer equipment'
  if (t.includes('office')) return 'office equipment'
  if (t.includes('vehicle') || t.includes('car') || t.includes('lorry')) return 'motor vehicle'
  if (t.includes('plant') || t.includes('machinery')) return 'plant & machinery'
  if (t.includes('renovation')) return 'renovation'
  if (t.includes('building')) return 'building'
  return s
}

function categoryFromRow(r) {
  return normalizeCategory(r.assetType || r.category || r.description || '')
}

function tokenize(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean)
}

function overlapScore(a, b) {
  const ta = new Set(tokenize(a))
  const tb = new Set(tokenize(b))
  if (ta.size === 0 || tb.size === 0) return 0
  let overlap = 0
  ta.forEach(t => { if (tb.has(t)) overlap++ })
  return overlap / Math.max(ta.size, tb.size)
}

module.exports = { normalizeCategory, categoryFromRow, overlapScore }
