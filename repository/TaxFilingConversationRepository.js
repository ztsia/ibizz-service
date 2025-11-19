import { TaxFilingConversation } from '../models/TaxFilingConversation.js';
import { logger } from '../logger.js';

/**
 * Get conversation for a tax filing
 */
export async function getConversationByTaxFilingId(taxFilingId) {
  try {
    const conversation = await TaxFilingConversation.findOne({
      taxFilingId,
    }).lean();
    return conversation;
  } catch (error) {
    logger.error('Failed to get conversation by tax filing ID', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Create or update conversation for a tax filing
 */
export async function upsertConversation(taxFilingId, conversationData) {
  try {
    const conversation = await TaxFilingConversation.findOneAndUpdate(
      { taxFilingId },
      {
        ...conversationData,
        lastMessageAt: new Date(),
        messageCount: conversationData.messages?.length || 0,
      },
      {
        upsert: true,
        new: true,
      },
    );
    logger.info('Tax filing conversation upserted', {
      taxFilingId,
      conversationId: conversation._id,
    });
    return conversation;
  } catch (error) {
    logger.error('Failed to upsert conversation', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Add a message to conversation
 */
export async function addMessageToConversation(taxFilingId, message) {
  try {
    const conversation = await TaxFilingConversation.findOneAndUpdate(
      { taxFilingId },
      {
        $push: { messages: message },
        $set: { lastMessageAt: new Date() },
        $inc: { messageCount: 1 },
      },
      {
        upsert: true,
        new: true,
      },
    );
    return conversation;
  } catch (error) {
    logger.error('Failed to add message to conversation', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Add to conversation history
 */
export async function addToConversationHistory(taxFilingId, historyEntry) {
  try {
    const conversation = await TaxFilingConversation.findOneAndUpdate(
      { taxFilingId },
      {
        $push: { conversationHistory: historyEntry },
      },
      {
        upsert: true,
        new: true,
      },
    );
    return conversation;
  } catch (error) {
    logger.error('Failed to add to conversation history', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Delete conversation for a tax filing
 */
export async function deleteConversationByTaxFilingId(taxFilingId) {
  try {
    await TaxFilingConversation.deleteOne({ taxFilingId });
    logger.info('Tax filing conversation deleted', { taxFilingId });
  } catch (error) {
    logger.error('Failed to delete conversation', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

