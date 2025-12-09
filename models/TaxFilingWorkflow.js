const mongoose = require('mongoose');

// Schema for accounting period
const AccountingPeriodSchema = new mongoose.Schema({
  startDate: { type: String },
  endDate: { type: String },
}, { _id: false });

// Schema for workflow steps
const WorkflowStepSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'skipped'],
    default: 'pending',
  },
  completedAt: { type: Date },
  data: { type: mongoose.Schema.Types.Mixed },
}, { _id: false });

// Schema for adjustment notes
const AdjustmentNoteSchema = new mongoose.Schema({
  id: { type: String, required: true },
  note: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

const TaxFilingWorkflowSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  // Workflow state
  selectedClient: { type: mongoose.Schema.Types.Mixed },
  selectedAccountingPeriod: {
    accountingPeriod: AccountingPeriodSchema,
    basicPeriod: AccountingPeriodSchema,
  },
  selectedDataEntryMethod: { type: mongoose.Schema.Types.Mixed },
  manualEntryData: { type: mongoose.Schema.Types.Mixed },
  workflowStep: { type: String, index: true },
  workflowActive: { type: Boolean, default: false, index: true },
  currentWorkflowStep: { type: Number, default: 0 },
  workflowSteps: [WorkflowStepSchema],
  workflowHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
  
  // Adjustment notes - stored as Map
  adjustmentNotes: {
    type: Map,
    of: [AdjustmentNoteSchema],
    default: {},
  },
  
  // Extracted and computed data
  extractedData: { type: mongoose.Schema.Types.Mixed },
  taxResults: { type: mongoose.Schema.Types.Mixed },
  
  // UI state
  sidebarCollapsed: { type: Boolean, default: false },
  worksheetsSidebarVisible: { type: Boolean, default: true },
}, { timestamps: true });

TaxFilingWorkflowSchema.index({ taxFilingId: 1 });
TaxFilingWorkflowSchema.index({ workflowStep: 1 });
TaxFilingWorkflowSchema.index({ workflowActive: 1 });

module.exports = mongoose.models.TaxFilingWorkflow || mongoose.model('TaxFilingWorkflow', TaxFilingWorkflowSchema);

