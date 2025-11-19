import mongoose, { Schema } from 'mongoose';

// Schema for accounting period
const AccountingPeriodSchema = new Schema(
  {
    startDate: { type: String },
    endDate: { type: String },
  },
  { _id: false },
);

// Schema for workflow steps
const WorkflowStepSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'skipped'],
      default: 'pending',
    },
    completedAt: { type: Date },
    data: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

// Schema for adjustment notes
const AdjustmentNoteSchema = new Schema(
  {
    id: { type: String, required: true },
    note: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const TaxFilingWorkflowSchema = new Schema(
  {
    taxFilingId: {
      type: Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    // Workflow state
    selectedClient: { type: Schema.Types.Mixed },
    selectedAccountingPeriod: {
      accountingPeriod: AccountingPeriodSchema,
      basicPeriod: AccountingPeriodSchema,
    },
    selectedDataEntryMethod: { type: Schema.Types.Mixed },
    manualEntryData: { type: Schema.Types.Mixed },
    workflowStep: { type: String, index: true },
    workflowActive: { type: Boolean, default: false, index: true },
    currentWorkflowStep: { type: Number, default: 0 },
    workflowSteps: [WorkflowStepSchema],
    workflowHistory: { type: [Schema.Types.Mixed], default: [] },
    
    // Adjustment notes - stored as Map
    adjustmentNotes: {
      type: Map,
      of: [AdjustmentNoteSchema],
      default: {},
    },
    
    // Extracted and computed data
    extractedData: { type: Schema.Types.Mixed },
    taxResults: { type: Schema.Types.Mixed },
    
    // UI state
    sidebarCollapsed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

TaxFilingWorkflowSchema.index({ taxFilingId: 1 });
TaxFilingWorkflowSchema.index({ workflowStep: 1 });
TaxFilingWorkflowSchema.index({ workflowActive: 1 });

export const TaxFilingWorkflow =
  mongoose.models.TaxFilingWorkflow ||
  mongoose.model('TaxFilingWorkflow', TaxFilingWorkflowSchema);

