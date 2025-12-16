const mongoose = require('mongoose');

/**
 * FormLookupTable Model
 * Stores isolated lookup data for forms
 */
const formLookupTableSchema = new mongoose.Schema({
    slug: {
        type: String,
        required: [true, 'Slug is required'],
        unique: true,
        index: true
    },
    title: {
        type: String,
        required: [true, 'Title is required']
    },
    columns_schema: {
        type: Array,
        default: []
    },
    rows: {
        type: Array,
        default: []
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

module.exports = mongoose.model('FormLookupTable', formLookupTableSchema);
