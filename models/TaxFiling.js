import mongoose, { Schema } from 'mongoose';

/**
 * TaxFiling - Core tax filing document
 * 
 * Related collections:
 * - TaxFilingDocument: Uploaded files (one-to-many)
 * - TaxFilingConversation: Messages and conversation history (one-to-one)
 * - TaxFilingWorkflow: Workflow state and steps (one-to-one)
 * - TaxFilingAdjustments: Adjustments data (one-to-one)
 * - TaxFilingDividends: Dividend income items (one-to-one)
 * - TaxFillingFinancialItem: Financial items (one-to-many)
 * - CapitalAllowance: Capital allowance items (one-to-many)
 * - InterestIncome: Interest income items (one-to-many)
 * - RentalIncome: Rental income items (one-to-many)
 */
const TaxFilingSchema = new Schema(
  {
    clientId: { type: String, required: true, index: true },
    status: {
      type: String,
      required: true,
      index: true,
      default: 'draft',
    },
    year: { type: Number, required: true, index: true },
    version: { type: Number, required: true, default: 1 },
    notes: { type: String, maxlength: 4000 },
    
    // Financial data - stored directly (or can be moved to separate collection later)
    adjustmentsClaimsData: { type: Schema.Types.Mixed },
    dividendIncomeItems: { type: Schema.Types.Mixed },
    interestIncomeItems: { type: Schema.Types.Mixed },
    rentalIncomeItems: { type: Schema.Types.Mixed },
    capitalAllowanceItems: { type: Schema.Types.Mixed },
    
    // Legacy payload field for backward compatibility (can be removed after migration)
    payload: { type: Schema.Types.Mixed },
  },
  { timestamps: true, versionKey: false },
);

TaxFilingSchema.index({ clientId: 1, year: 1 }, { unique: true });
TaxFilingSchema.index({ status: 1 });
TaxFilingSchema.index({ year: 1 });

export const TaxFiling =
  mongoose.models.TaxFiling || mongoose.model('TaxFiling', TaxFilingSchema);


