const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

// Migration state tracking
const MIGRATION_COLLECTION = 'migrations';

class MigrationRunner {
  constructor() {
    this.db = null;
  }

  async connect() {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is required');
    }
    
    await mongoose.connect(process.env.MONGODB_URI);
    this.db = mongoose.connection.db;
    console.log('Connected to MongoDB');
  }

  async disconnect() {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }

  async getAppliedMigrations() {
    try {
      const migrations = await this.db.collection(MIGRATION_COLLECTION)
        .find({}).sort({ appliedAt: 1 }).toArray();
      return migrations.map(m => m.name);
    } catch (error) {
      // Collection doesn't exist yet
      return [];
    }
  }

  async markMigrationApplied(name) {
    await this.db.collection(MIGRATION_COLLECTION).insertOne({
      name,
      appliedAt: new Date()
    });
  }

  async markMigrationReverted(name) {
    await this.db.collection(MIGRATION_COLLECTION).deleteOne({ name });
  }

  async runMigrations() {
    const migrationFiles = fs.readdirSync(__dirname)
      .filter(file => file.startsWith('migration-') && file.endsWith('.js'))
      .sort();

    const appliedMigrations = await this.getAppliedMigrations();
    
    for (const file of migrationFiles) {
      const migrationName = path.basename(file, '.js');
      
      if (appliedMigrations.includes(migrationName)) {
        console.log(`Migration ${migrationName} already applied, skipping`);
        continue;
      }

      console.log(`Applying migration: ${migrationName}`);
      
      try {
        const migration = require(path.join(__dirname, file));
        await migration.up(this.db);
        await this.markMigrationApplied(migrationName);
        console.log(`✓ Migration ${migrationName} applied successfully`);
      } catch (error) {
        console.error(`✗ Migration ${migrationName} failed:`, error);
        throw error;
      }
    }
  }

  async rollbackMigration(migrationName) {
    const migrationFile = path.join(__dirname, `${migrationName}.js`);
    
    if (!fs.existsSync(migrationFile)) {
      throw new Error(`Migration file not found: ${migrationName}`);
    }

    console.log(`Rolling back migration: ${migrationName}`);
    
    try {
      const migration = require(migrationFile);
      await migration.down(this.db);
      await this.markMigrationReverted(migrationName);
      console.log(`✓ Migration ${migrationName} rolled back successfully`);
    } catch (error) {
      console.error(`✗ Migration rollback ${migrationName} failed:`, error);
      throw error;
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];
  const migrationName = process.argv[3];
  
  const runner = new MigrationRunner();
  
  try {
    await runner.connect();
    
    switch (command) {
      case 'up':
        await runner.runMigrations();
        break;
      case 'down':
        if (!migrationName) {
          console.error('Migration name required for rollback');
          process.exit(1);
        }
        await runner.rollbackMigration(migrationName);
        break;
      case 'status':
        const applied = await runner.getAppliedMigrations();
        console.log('Applied migrations:');
        applied.forEach(name => console.log(`  ✓ ${name}`));
        break;
      default:
        console.log('Usage:');
        console.log('  node run-migrations.js up          # Run all pending migrations');
        console.log('  node run-migrations.js down <name> # Rollback specific migration');
        console.log('  node run-migrations.js status      # Show migration status');
    }
  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  } finally {
    await runner.disconnect();
  }
}

if (require.main === module) {
  main();
}

module.exports = MigrationRunner;
