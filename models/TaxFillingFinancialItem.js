const mongoose = require('mongoose');

const FinancialItemSchema = new mongoose.Schema({
  itemId: { type: String },
  id: { type: String }, // Alternative ID field
  description: { type: String },
  amount: { type: Number },
  sheetSource: { type: String },
  type: { type: String },
  statementType: {
    type: String,
    enum: ['balance-sheet', 'profit-loss'],
    required: true,
  },
  editable: { type: Boolean },
  category: { type: String },
  accountCode: { type: String },
}, { _id: false });

const TaxFillingFinancialItemSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  // P&L Items
  pLItems: { type: [FinancialItemSchema], default: [] },
  // Balance Sheet Items
  bSItems: { type: [FinancialItemSchema], default: [] },
  // P&L Statement Items (alternative format)
  pAndLStatementItems: { type: [FinancialItemSchema], default: [] },
  // Balance Sheet Items (alternative format)
  balanceSheetItems: { type: [FinancialItemSchema], default: [] },
  // Sheet mapping data
  sheetMapping: { type: mongoose.Schema.Types.Mixed },
  // Legacy items field for backward compatibility
  items: { type: [FinancialItemSchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.TaxFillingFinancialItem || mongoose.model('TaxFillingFinancialItem', TaxFillingFinancialItemSchema);

