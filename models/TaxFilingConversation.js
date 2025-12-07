const mongoose = require('mongoose');

// Schema for individual messages - supports all message types including workflow
const MessageSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: {
    type: String,
    enum: ['user', 'ai', 'system', 'workflow'],
    required: true,
  },
  content: { type: String, default: '' }, // Allow empty for workflow messages
  timestamp: { type: Date, default: Date.now },
  // Workflow-specific fields - store complete workflow state
  workflowStep: { type: String },
  component: { type: String },
  data: { type: mongoose.Schema.Types.Mixed }, // Can store workflow step data, step configuration, etc.
  isWorkflowStep: { type: Boolean, default: false },
  // Legacy/alternative fields for compatibility
  role: {
    type: String,
    enum: ['user', 'assistant', 'system'],
  },
  metadata: { type: mongoose.Schema.Types.Mixed },
  // Additional message fields for AI responses
  agentInfo: { type: mongoose.Schema.Types.Mixed },
  specialistInfo: { type: mongoose.Schema.Types.Mixed },
  actions: { type: [mongoose.Schema.Types.Mixed] },
  workflowSuggestions: { type: [mongoose.Schema.Types.Mixed] },
  intentAnalysis: { type: mongoose.Schema.Types.Mixed },
  workflowNavigation: { type: mongoose.Schema.Types.Mixed },
  // Store workflow state snapshot with message for restoration
  workflowStateSnapshot: {
    workflowActive: { type: Boolean },
    currentWorkflowStep: { type: Number },
    workflowSteps: { type: [mongoose.Schema.Types.Mixed] },
    selectedClient: { type: mongoose.Schema.Types.Mixed },
    selectedAccountingPeriod: { type: mongoose.Schema.Types.Mixed },
    selectedDataEntryMethod: { type: mongoose.Schema.Types.Mixed },
    manualEntryData: { type: mongoose.Schema.Types.Mixed },
    uploadedFiles: { type: [mongoose.Schema.Types.Mixed] },
    extractedData: { type: mongoose.Schema.Types.Mixed },
    taxResults: { type: mongoose.Schema.Types.Mixed },
  },
}, { _id: true });

// Schema for conversation history entries
const ConversationHistorySchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant', 'system'],
    required: true,
  },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
}, { _id: true });

const TaxFilingConversationSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true,
  },
  messages: [MessageSchema],
  conversationHistory: [ConversationHistorySchema],
  lastMessageAt: { type: Date },
  messageCount: { type: Number, default: 0 },
}, { timestamps: true });

TaxFilingConversationSchema.index({ taxFilingId: 1 });
TaxFilingConversationSchema.index({ lastMessageAt: -1 });

module.exports = mongoose.models.TaxFilingConversation || mongoose.model('TaxFilingConversation', TaxFilingConversationSchema);

