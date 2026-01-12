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

const AdjustmentClaimHistorySchema = new mongoose.Schema({
    taxFilingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TaxFiling',
        required: true,
        index: true,
    },
    version: {
        type: Number,
        required: true,
        default: 1,
    },
    // Snapshot of the adjustment claim data at this version
    data: {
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
    },
    // Metadata
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SystemUser',
        required: true,
    },
    changeDescription: {
        type: String,
        default: '',
    },
    isRestored: {
        type: Boolean,
        default: false,
    },
    restoredFromVersion: {
        type: Number,
        default: null,
    },
}, { timestamps: true });

// Indexes for better query performance
AdjustmentClaimHistorySchema.index({ taxFilingId: 1, version: -1 });
AdjustmentClaimHistorySchema.index({ taxFilingId: 1, createdAt: -1 });
AdjustmentClaimHistorySchema.index({ createdBy: 1 });

// Pre-populate user data
AdjustmentClaimHistorySchema.pre(/^find/, function (next) {
    this.populate({
        path: 'createdBy',
        select: 'name email'
    });
    next();
});

// Static method to get latest version number for a tax filing
AdjustmentClaimHistorySchema.statics.getLatestVersion = async function (taxFilingId) {
    const latest = await this.findOne({ taxFilingId })
        .sort({ version: -1 })
        .select('version')
        .lean();
    
    return latest ? latest.version : 0;
};

// Static method to get history for a tax filing
AdjustmentClaimHistorySchema.statics.getHistory = async function (taxFilingId, options = {}) {
    const {
        limit = 50,
        skip = 0,
        startDate,
        endDate,
        createdBy
    } = options;

    const query = { taxFilingId };

    if (createdBy) query.createdBy = createdBy;

    if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    return await this.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(skip);
};

// Static method to get specific version
AdjustmentClaimHistorySchema.statics.getVersion = async function (taxFilingId, version) {
    return await this.findOne({ taxFilingId, version });
};

module.exports = mongoose.models.AdjustmentClaimHistory || mongoose.model('AdjustmentClaimHistory', AdjustmentClaimHistorySchema);


