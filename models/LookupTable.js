const mongoose = require('mongoose');

const ColumnSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    type: { type: String, default: 'string' },
    label: { type: String, default: '' },
    required: { type: Boolean, default: false },
  },
  { _id: false },
);

const ValidationSchema = new mongoose.Schema(
  {
    code_regex: { type: String, default: null },
    code_format: { type: String, default: null },
  },
  { _id: false },
);

const LookupTableSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true },
    category_id: { type: String },
    short_description: { type: String },
    columns_schema: { type: [ColumnSchema], default: [] },
    validation: { type: ValidationSchema, default: {} },
    rows: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true },
);

LookupTableSchema.index({ slug: 1 }, { unique: true });
LookupTableSchema.index({ 'rows.id': 1 });

module.exports = mongoose.model('LookupTable', LookupTableSchema);

