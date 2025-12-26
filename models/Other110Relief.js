const mongoose = require('mongoose');

// Other 110 Relief Entry Schema
const Other110ReliefEntrySchema = new mongoose.Schema({
  description: { type: String, required: true },
  amount: { type: Number, default: 0 },
  section: { type: String, default: '' },
  remarks: { type: String, default: '' },
}, { _id: true });

// Main Schema
const Other110ReliefSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  entries: [Other110ReliefEntrySchema],
  totalAmount: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Calculate total before save
Other110ReliefSchema.pre('save', function(next) {
  if (this.entries && Array.isArray(this.entries)) {
    this.totalAmount = this.entries.reduce((sum, entry) => {
      return sum + (entry.amount || 0);
    }, 0);
  }
  next();
});

module.exports = mongoose.models.Other110Relief || 
  mongoose.model('Other110Relief', Other110ReliefSchema);

