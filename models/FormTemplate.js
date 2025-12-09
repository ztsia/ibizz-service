const mongoose = require('mongoose');

/**
 * FormTemplate Model
 * Stores form definitions/templates for dynamic forms
 */
const formTemplateSchema = new mongoose.Schema({
    id: {
        type: String,
        required: [true, 'Template ID is required'],
        index: true
    },
    yearOfAssessment: {
        type: Number,
        required: [true, 'Year of assessment is required']
    },
    formName: {
        type: String,
        required: [true, 'Form name is required']
    },
    pages: {
        type: Array,
        default: []
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Compound unique index: same form ID can exist for different years
formTemplateSchema.index({ id: 1, yearOfAssessment: 1 }, { unique: true });

// Index for querying by year
formTemplateSchema.index({ yearOfAssessment: 1 });

module.exports = mongoose.model('FormTemplate', formTemplateSchema);
