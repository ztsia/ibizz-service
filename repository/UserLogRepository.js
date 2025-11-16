import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { UserActionLog } from '../models/UserActionLog.js';
import { UserCreditHistory } from '../models/UserCreditHistory.js';

export async function logUserAction({
  userId,
  action,
  resource,
  details,
  ipAddress,
  userAgent,
}) {
  if (!mongoose.isValidObjectId(userId)) return null;
  return await UserActionLog.create({
    userId,
    action,
    resource,
    details,
    ipAddress,
    userAgent,
  });
}

export async function listUserActionLogs(userId, { limit = 100 } = {}) {
  if (!mongoose.isValidObjectId(userId)) return [];
  return await UserActionLog.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function listUserCreditHistory(userId, { limit = 100 } = {}) {
  if (!mongoose.isValidObjectId(userId)) return [];
  return await UserCreditHistory.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function addUserCreditHistory({
  userId,
  transactionType,
  amount = 0,
  description,
  creditStatus,
  metadata,
}) {
  if (!mongoose.isValidObjectId(userId)) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const session = await mongoose.startSession();
  try {
    let entry = null;
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      if (!user) {
        throw Object.assign(new Error('User not found'), { status: 404 });
      }

      let newBalance = user.creditBalance || 0;
      if (transactionType === 'credit') newBalance += Number(amount) || 0;
      if (transactionType === 'debit') newBalance -= Number(amount) || 0;

      user.creditBalance = newBalance;
      if (creditStatus) {
        user.creditStatus = creditStatus;
      }
      user.lastCreditUpdate = new Date();
      await user.save({ session });

      entry = await UserCreditHistory.create(
        [
          {
            userId,
            transactionType,
            amount,
            description,
            balanceAfter: newBalance,
            metadata,
          },
        ],
        { session },
      );
      entry = entry[0];
    });
    return entry;
  } finally {
    await session.endSession();
  }
}


