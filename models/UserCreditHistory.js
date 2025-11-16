import mongoose, { Schema } from 'mongoose';

const UserCreditHistorySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    transactionType: {
      type: String,
      enum: ['credit', 'debit', 'status_change'],
      required: true,
    },
    amount: { type: Number, default: 0 },
    description: { type: String },
    balanceAfter: { type: Number, required: true },
    metadata: { type: Schema.Types.Mixed },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    transactionId: { type: String, unique: true },
  },
  { timestamps: true, versionKey: false },
);

export const UserCreditHistory =
  mongoose.models.UserCreditHistory ||
  mongoose.model('UserCreditHistory', UserCreditHistorySchema);


