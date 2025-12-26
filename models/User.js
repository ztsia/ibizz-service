/**
 * User Model (Legacy Compatibility Wrapper)
 * 
 * This file now re-exports the SystemUser model from the new system_users collection.
 * All existing code importing from './models/User' will automatically use the new schema.
 * 
 * MIGRATION NOTE:
 * - The old 'users' collection is preserved but no longer used by this model.
 * - Run 'node scripts/migrate-users.js' to migrate data to 'system_users'.
 */

const SystemUser = require('./SystemUser');

module.exports = SystemUser;