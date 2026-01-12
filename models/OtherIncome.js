const mongoose = require('mongoose');

const DirectExpenseSchema = new mongoose.Schema({
  id: { type: String },
  expense_description: { type: String },
  expense_amount: { type: Number, default: 0 },
}, { _id: false });

const OtherIncomeItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  description: { type: String },
  gross_other_income_received: { type: Number, default: 0 },
  direct_expenses_table: { type: [DirectExpenseSchema], default: [] },
  total_direct_expenses: { type: Number, default: 0 },
  amount: { type: Number, default: 0 }, // Adjusted Income
  // Link to NotesToAccount parent record
  notesToAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NotesToAccount',
    index: true,
  },
}, { _id: false });

const OtherIncomeSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  items: { type: [OtherIncomeItemSchema], default: [] },
  totals: {
    total_gross_other_income_received: { type: Number, default: 0 },
    total_adjusted_income: { type: Number, default: 0 },
  },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.OtherIncome || mongoose.model('OtherIncome', OtherIncomeSchema);

