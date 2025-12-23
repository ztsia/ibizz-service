const mongoose = require('mongoose');

const InterestIncomeItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  assetDescription: { type: String },
  description: { type: String },
  amount: { type: Number, default: 0 },
  deemedInterest: { type: Boolean, default: false },
  taxExempt: { type: Boolean, default: false },
  chargeableIncome: { type: Boolean, default: false },
  year: { type: Number },
  month: { type: String },
  loanAdvanceBalance: { type: Number },
  alrPercentage: { type: Number },
  paymentDate: { type: Date },
  warrantNo: { type: String },
  // Link to NotesToAccount parent record
  notesToAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NotesToAccount',
    index: true,
  },
}, { _id: false });

const InterestIncomeSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  items: { type: [InterestIncomeItemSchema], default: [] },
  interestIncurredNotRelated: { type: Number, default: 0 },
  totalGrossInterest: { type: Number, default: 0 },
  totals: {
    totalAmount: { type: Number, default: 0 },
  },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.InterestIncome || mongoose.model('InterestIncome', InterestIncomeSchema);

