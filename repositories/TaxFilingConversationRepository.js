const BaseRepository = require('./BaseRepository');
const TaxFilingConversation = require('../models/TaxFilingConversation');

/**
 * Tax Filing Conversation Repository
 * Handles all database operations for TaxFilingConversation model
 */
class TaxFilingConversationRepository extends BaseRepository {
  constructor() {
    super(TaxFilingConversation);
  }

  /**
   * Get conversation for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Conversation document or null
   */
  async getConversationByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get conversation by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update conversation for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} conversationData - Conversation data
   * @returns {Promise<Object>} Created or updated conversation
   */
  async upsertConversation(taxFilingId, conversationData) {
    try {
      // Use $set operator to ensure messages array is properly replaced
      const updateData = {
        $set: {
          ...conversationData,
          taxFilingId,
          lastMessageAt: new Date(),
          messageCount: conversationData.messages?.length || 0,
        },
      };
      
      // If messages is provided, explicitly set it to replace the entire array
      if (conversationData.messages !== undefined) {
        updateData.$set.messages = conversationData.messages;
      }
      
      return await this.updateOne(
        { taxFilingId },
        updateData,
        {
          upsert: true,
          new: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert conversation: ${error.message}`);
    }
  }

  /**
   * Add a message to conversation
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} message - Message data
   * @returns {Promise<Object>} Updated conversation
   */
  async addMessageToConversation(taxFilingId, message) {
    try {
      return await this.updateOne(
        { taxFilingId },
        {
          $push: { messages: message },
          $set: { lastMessageAt: new Date() },
          $inc: { messageCount: 1 },
        },
        {
          upsert: true,
          new: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to add message to conversation: ${error.message}`);
    }
  }

  /**
   * Add to conversation history
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} historyEntry - History entry data
   * @returns {Promise<Object>} Updated conversation
   */
  async addToConversationHistory(taxFilingId, historyEntry) {
    try {
      return await this.updateOne(
        { taxFilingId },
        {
          $push: { conversationHistory: historyEntry },
        },
        {
          upsert: true,
          new: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to add to conversation history: ${error.message}`);
    }
  }

  /**
   * Delete conversation for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteConversationByTaxFilingId(taxFilingId) {
    try {
      const result = await this.deleteOne({ taxFilingId });
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete conversation: ${error.message}`);
    }
  }
}

module.exports = TaxFilingConversationRepository;

