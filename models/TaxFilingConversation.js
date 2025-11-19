import mongoose, { Schema } from 'mongoose';

// Schema for individual messages
const MessageSchema = new Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['user', 'ai', 'system', 'workflow'],
      required: true,
    },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    // Workflow-specific fields
    workflowStep: { type: String },
    component: { type: String },
    data: { type: Schema.Types.Mixed },
    isWorkflowStep: { type: Boolean, default: false },
    // Legacy/alternative fields for compatibility
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
    },
    metadata: { type: Schema.Types.Mixed },
    // Additional message fields
    agentInfo: { type: Schema.Types.Mixed },
    specialistInfo: { type: Schema.Types.Mixed },
    actions: { type: [Schema.Types.Mixed] },
    workflowSuggestions: { type: [Schema.Types.Mixed] },
    intentAnalysis: { type: Schema.Types.Mixed },
    workflowNavigation: { type: Schema.Types.Mixed },
  },
  { _id: true },
);

// Schema for conversation history entries
const ConversationHistorySchema = new Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true },
);

const TaxFilingConversationSchema = new Schema(
  {
    taxFilingId: {
      type: Schema.Types.ObjectId,
      ref: 'TaxFiling',
      required: true,
      unique: true,
      index: true,
    },
    messages: [MessageSchema],
    conversationHistory: [ConversationHistorySchema],
    lastMessageAt: { type: Date },
    messageCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

TaxFilingConversationSchema.index({ taxFilingId: 1 });
TaxFilingConversationSchema.index({ lastMessageAt: -1 });

export const TaxFilingConversation =
  mongoose.models.TaxFilingConversation ||
  mongoose.model('TaxFilingConversation', TaxFilingConversationSchema);

