const mongoose = require('mongoose');

/**
 * PersonInCharge Schema
 * Stores persons authorized to sign declarations for a client
 * Linked to Client (not TaxFiling) so persons are reusable across filings
 */
const PersonInChargeSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  identityType: {
    type: String,
    enum: ['ic', 'passport'],
    required: true,
  },
  idNumber: {
    type: String,
    required: true,
    trim: true,
  },
  designation: {
    type: String,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound index to prevent duplicates (same person with same ID for a client)
PersonInChargeSchema.index({ clientId: 1, idNumber: 1 }, { unique: true });

// Index for querying active persons
PersonInChargeSchema.index({ clientId: 1, isActive: 1 });

// Virtual for identity type display
PersonInChargeSchema.virtual('identityTypeDisplay').get(function() {
  return this.identityType === 'ic' ? 'Identification No.' : 'Passport No.';
});

module.exports = mongoose.models.PersonInCharge || 
  mongoose.model('PersonInCharge', PersonInChargeSchema);









