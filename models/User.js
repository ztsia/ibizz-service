import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    contactNumber: { type: String },
    role: { type: String, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      required: true,
      default: 'ACTIVE',
      index: true,
    },
    passwordHash: { type: String, required: true },
    lastLoginTime: { type: Date },
    // Credit and account fields (from ERD)
    creditBalance: { type: Number, default: 0 },
    creditStatus: {
      type: String,
      enum: ['active', 'suspended', 'frozen'],
      default: 'active',
    },
    lastCreditUpdate: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

UserSchema.index({ name: 1 });

export const User =
  mongoose.models.User || mongoose.model('User', UserSchema);



