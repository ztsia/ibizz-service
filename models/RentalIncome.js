const mongoose = require('mongoose');

const OtherFieldSchema = new mongoose.Schema({
  id: { type: String },
  description: { type: String },
  amount: { type: Number, default: 0 },
}, { _id: false });

const RentalIncomeItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String },
  date: { type: String },
  descriptionOfProperty: { type: String },
  address1: { type: String },
  address2: { type: String },
  postcode: { type: String },
  townCity: { type: String },
  state: { type: String },
  grossRent: { type: Number, default: 0 },
  netRent: { type: Number, default: 0 },
  assessment: { type: Number, default: 0 },
  quitRent: { type: Number, default: 0 },
  insurance: { type: Number, default: 0 },
  bankInterest: { type: Number, default: 0 },
  repairs: { type: Number, default: 0 },
  managementFees: { type: Number, default: 0 },
  misc: { type: Number, default: 0 },
  renewalOfTenancy: { type: Number, default: 0 },
  advanceRentalReceived: { type: Number, default: 0 },
  rentalDeductionIncentive: { type: Number, default: 0 },
  otherFields: { type: [OtherFieldSchema], default: [] },
  under4a: { type: Boolean, default: false },
  iba: { type: Boolean, default: false },
  partnershipRental: { type: Boolean, default: false },
  interestIncurred: { type: Number, default: 0 },
  claimCA: { type: Boolean, default: false },
  setOffRentalLoss: { type: Boolean, default: false },
  setOffCategory: { type: Boolean, default: false },
  // Link to NotesToAccount parent record
  notesToAccountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NotesToAccount',
    index: true,
  },
}, { _id: false });

const RentalIncomeSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  items: { type: [RentalIncomeItemSchema], default: [] },
  summaryData: {
    partnershipRental: { type: Number, default: 0 },
    interestIncurred: { type: Number, default: 0 },
    claimCABF: { type: Number, default: 0 },
    setOffRentalLoss: { type: Boolean, default: false },
    setOffCategory: { type: Boolean, default: false },
  },
  totals: {
    totalGrossRent: { type: Number, default: 0 },
    totalNetRent: { type: Number, default: 0 },
  },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.RentalIncome || mongoose.model('RentalIncome', RentalIncomeSchema);

