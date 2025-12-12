const { computeReconciliation } = require('../services/faReconciliationService')
const { overlapScore } = require('../services/ppeCategoryUtil')
const TaxFilingWorkflowRepository = require('../repositories/TaxFilingWorkflowRepository')

test('computeReconciliation handles empty inputs', async () => {
  const out = await computeReconciliation({ taxFilingId: 'ffffffffffffffffffffffff', ya: 2024 })
  expect(out).toHaveProperty('fsBalance')
  expect(out).toHaveProperty('caBalance')
  expect(out).toHaveProperty('items')
})

test('overlapScore yields high score for similar descriptions', () => {
  expect(overlapScore('Toyota Hilux BG 9048', 'Toyota Hilux - BG 9048')).toBeGreaterThan(0.6)
})

test('YA inference does not throw when workflow missing', async () => {
  const repo = new TaxFilingWorkflowRepository()
  await expect(repo.getWorkflowByTaxFilingId('ffffffffffffffffffffffff')).resolves.toBeTruthy()
})
