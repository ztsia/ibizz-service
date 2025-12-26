const mongoose = require('mongoose');

const groupReliefSchema = new mongoose.Schema(
  {
    taxFilingId: { type: mongoose.Schema.Types.ObjectId, ref: 'TaxFiling', required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    role: { type: String, enum: ['Claimant', 'Surrendering'], required: true },
    priority: { type: Number, min: 0, required: true },
    taxIdentificationNumber: { type: String, trim: true, required: true },
    companyName: { type: String, trim: true, required: true },
    dateFrom: { type: Date, required: true },
    dateTo: { type: Date, required: true },
    amount: { type: Number, min: 0, required: true },
    year: { type: Number },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
    additionalData: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for query performance
groupReliefSchema.index({ taxFilingId: 1, priority: 1 });
groupReliefSchema.index({ clientId: 1 });
groupReliefSchema.index({ role: 1 });
groupReliefSchema.index({ taxIdentificationNumber: 1 });
groupReliefSchema.index({ taxFilingId: 1, role: 1, priority: 1 }, { unique: true });

// Validation: date range
groupReliefSchema.pre('save', function (next) {
  if (this.dateFrom && this.dateTo && this.dateFrom > this.dateTo) {
    return next(new Error('dateFrom must be before or equal to dateTo'));
  }
  next();
});

// Pre-populate related refs on find
groupReliefSchema.pre(/^find/, function (next) {
  this.populate({ path: 'taxFilingId', select: 'taxYear filingType filingStatus' })
    .populate({ path: 'clientId', select: 'name contactEmail companyRegistrationNumber' })
    .populate({ path: 'companyId', select: 'companyName taxNumber registrationNumber' });
  next();
});

module.exports = mongoose.model('GroupRelief', groupReliefSchema);