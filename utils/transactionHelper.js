/**
 * Transaction Helper Utility
 * Provides helper functions for MongoDB transactions
 */

const mongoose = require('mongoose');

/**
 * Execute a function within a MongoDB transaction
 * @param {Function} callback - Async function to execute within transaction
 * @param {Object} options - Transaction options
 * @returns {Promise} Result of the callback function
 */
async function withTransaction(callback, options = {}) {
  const session = await mongoose.startSession();
  
  try {
    session.startTransaction(options);
    
    // Execute callback with session
    const result = await callback(session);
    
    // Commit transaction if successful
    await session.commitTransaction();
    
    return result;
  } catch (error) {
    // Abort transaction on error
    await session.abortTransaction();
    throw error;
  } finally {
    // Always end session
    session.endSession();
  }
}

/**
 * Execute multiple operations in a transaction
 * @param {Array<Function>} operations - Array of async functions to execute
 * @param {Object} options - Transaction options
 * @returns {Promise<Array>} Results of all operations
 */
async function executeInTransaction(operations, options = {}) {
  return withTransaction(async (session) => {
    const results = [];
    for (const operation of operations) {
      const result = await operation(session);
      results.push(result);
    }
    return results;
  }, options);
}

/**
 * Retry transaction on transient errors
 * @param {Function} callback - Async function to execute within transaction
 * @param {number} maxRetries - Maximum number of retries (default: 3)
 * @param {Object} options - Transaction options
 * @returns {Promise} Result of the callback function
 */
async function withTransactionRetry(callback, maxRetries = 3, options = {}) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await withTransaction(callback, options);
    } catch (error) {
      lastError = error;
      
      // Check if error is transient (e.g., WriteConflict)
      const isTransient = error.code === 112 || // WriteConflict
                         error.code === 251 || // NoSuchTransaction
                         error.message?.includes('WriteConflict') ||
                         error.message?.includes('TransientTransactionError');
      
      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      
      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 100));
    }
  }
  
  throw lastError;
}

module.exports = {
  withTransaction,
  executeInTransaction,
  withTransactionRetry
};

