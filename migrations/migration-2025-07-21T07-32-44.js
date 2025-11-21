/**
 * Migration: migration-2025-07-21T07-32-44
 * Generated: 2025-07-21T07:32:44.389Z
 * 
 * Changes detected:
 * - CREATE_COLLECTION: Client
 * - CREATE_COLLECTION: ClientDocument
 * - CREATE_COLLECTION: User
 * - CREATE_COLLECTION: UserActionLog
 */

module.exports = {
  async up(db) {
    console.log('Running migration: migration-2025-07-21T07-32-44');
    
    // Create collection: Client
    await db.createCollection('clients');
    // Create collection: ClientDocument
    await db.createCollection('clientdocuments');
    // Create collection: User
    await db.createCollection('users');
    // Create collection: UserActionLog
    await db.createCollection('useractionlogs');
    
    console.log('Migration migration-2025-07-21T07-32-44 completed successfully');
  },

  async down(db) {
    console.log('Rolling back migration: migration-2025-07-21T07-32-44');
    
    await db.collection('useractionlogs').drop();
    // Drop collection: UserActionLog
    await db.collection('users').drop();
    // Drop collection: User
    await db.collection('clientdocuments').drop();
    // Drop collection: ClientDocument
    await db.collection('clients').drop();
    // Drop collection: Client
    
    console.log('Migration migration-2025-07-21T07-32-44 rolled back successfully');
  }
};
