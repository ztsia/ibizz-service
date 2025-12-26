const mongoose = require('mongoose');

// Donation Entry Schema
const DonationEntrySchema = new mongoose.Schema({
  government: { type: Number, default: 0 },
  institutions44_6: { type: Number, default: 0 },
  sports44_11B: { type: Number, default: 0 },
  nationalInterest44_11C: { type: Number, default: 0 },
  wakafEndowment44_11D: { type: Number, default: 0 },
  artifacts44_6A: { type: Number, default: 0 },
  library44_8: { type: Number, default: 0 },
  paintings44_11: { type: Number, default: 0 },
}, { _id: false });

// Expense Entry Schema
const ExpenseEntrySchema = new mongoose.Schema({
  schedule4: { type: Number, default: 0 },
  schedule4B: { type: Number, default: 0 },
  section60F: { type: Number, default: 0 },
  section60H: { type: Number, default: 0 },
  section60FBase: { type: Number, default: 0 },
}, { _id: false });

// Main Schema
const ApprovedDonationZakatSecOtherSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  donations: { type: DonationEntrySchema, default: {} },
  expenses: { type: ExpenseEntrySchema, default: {} },
  zakatPaid: { type: Number, default: 0 },
  foreignFund60G: { type: Number, default: 0 },
  totals: {
    totalA11: { type: Number, default: 0 },
    totalA12: { type: Number, default: 0 },
    zakatEligible: { type: Number, default: 0 },
  },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.ApprovedDonationZakatSecOther || 
  mongoose.model('ApprovedDonationZakatSecOther', ApprovedDonationZakatSecOtherSchema);

