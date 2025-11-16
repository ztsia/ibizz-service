import mongoose, { Schema } from 'mongoose';

const UserActionLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    details: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
    userAgent: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

export const UserActionLog =
  mongoose.models.UserActionLog ||
  mongoose.model('UserActionLog', UserActionLogSchema);


