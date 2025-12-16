const mongoose = require('mongoose');

/**
 * FormSubmission Model
 * Stores user-entered data for forms
 */
const formSubmissionSchema = new mongoose.Schema({
    submissionId: {
        type: String,
        required: [true, 'Submission ID is required'],
        unique: true,
        index: true
    },
    templateId: {
        type: String,
        required: [true, 'Template ID is required'],
        index: true
    },
    year: {
        type: Number,
        required: [true, 'Year is required'],
        index: true
    },
    companyId: {
        type: String,
        index: true,
        default: null
    },
    data: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    status: {
        type: String,
        enum: ['draft', 'submitted', 'approved', 'rejected'],
        default: 'draft'
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Compound index for efficient querying
formSubmissionSchema.index({ templateId: 1, year: -1 });
formSubmissionSchema.index({ year: -1 });

module.exports = mongoose.model('FormSubmission', formSubmissionSchema);
