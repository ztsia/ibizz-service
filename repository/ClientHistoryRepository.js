import mongoose from 'mongoose';
import { ClientHistory } from '../models/ClientHistory.js';

export async function listClientHistory(clientId, { limit = 100 } = {}) {
  if (!mongoose.isValidObjectId(clientId)) return [];
  return await ClientHistory.find({ clientId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function recordClientHistoryEntry(entry) {
  const { clientId } = entry || {};
  if (!mongoose.isValidObjectId(clientId)) return null;
  return await ClientHistory.create(entry);
}


