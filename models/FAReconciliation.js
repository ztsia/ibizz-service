const mongoose = require('mongoose')

const ItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  description: { type: String, required: true },
  assetType: { type: String, default: 'PPE' },
  type: { type: String, required: true },
  amount: { type: Number, required: true, default: 0 },
  direction: { type: String, enum: ['LESS', 'ADD'], required: true },
  sourceRefs: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { _id: false })

const FAReconciliationSchema = new mongoose.Schema({
  taxFilingId: { type: mongoose.Schema.Types.ObjectId, ref: 'TaxFiling', required: true, unique: true, index: true },
  ya: { type: Number },
  items: { type: [ItemSchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true })

module.exports = mongoose.models.FAReconciliation || mongoose.model('FAReconciliation', FAReconciliationSchema)

