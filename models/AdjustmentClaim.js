const mongoose = require('mongoose');

const AdjustmentClaimItemSchema = new mongoose.Schema({
    id: { type: String, required: true },
    type: {
        type: String,
        enum: ['disallowable_loss', 'non_taxable_gain', 'chargeable_gain_not_in_pnl',
            'allowable_expenses_not_in_pnl', 'disallowable_expenses', 'claim_on_deduction'],
    },
    typeOfTaxExempt: { type: String }, // For non_taxable_gain
    claimType: { type: String },       // For claim_on_deduction
    claimCode: { type: String },       // For claim_on_deduction
    description: { type: String },
    amount: { type: Number, default: 0 },
    seq: { type: Number },
    notesToAccountId: { type: String }, // Link to NotesToAccount
}, { _id: false });

const AdjustmentClaimSchema = new mongoose.Schema({
    taxFilingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TaxFiling',
        required: true,
        unique: true,
        index: true,
    },
    // Header fields from the form
    surplusRecoveredExpenditure: { type: Number, default: 0 },
    miningAllowance: { type: Number, default: 0 },
    surplusResidualExpenditure: { type: Number, default: 0 },
    // Items (claims table)
    items: { type: [AdjustmentClaimItemSchema], default: [] },
    // Totals
    totals: {
        totalAdjustments: { type: Number, default: 0 },
        totalClaims: { type: Number, default: 0 },
    },
}, { timestamps: true });

module.exports = mongoose.models.AdjustmentClaim || mongoose.model('AdjustmentClaim', AdjustmentClaimSchema);
