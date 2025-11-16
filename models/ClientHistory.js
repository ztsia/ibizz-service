import mongoose, { Schema } from 'mongoose';

const ClientHistorySchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    fieldName: { type: String },
    fieldPath: { type: String },
    previousValue: { type: Schema.Types.Mixed },
    currentValue: { type: Schema.Types.Mixed },
    actionType: {
      type: String,
      enum: ['create', 'update', 'delete'],
      required: true,
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

export const ClientHistory =
  mongoose.models.ClientHistory ||
  mongoose.model('ClientHistory', ClientHistorySchema);


