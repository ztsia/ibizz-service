const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const crypto = require('crypto');

// Configuration
const CONFIG = {
  modelsDir: path.join(__dirname, '../src/models'),
  migrationsDir: path.join(__dirname, '../migrations'),
  schemaHistoryFile: path.join(__dirname, '../migrations/.schema-history.json'),
  migrationTemplate: path.join(__dirname, '../migrations/migration-template.js')
};

// Ensure directories exist
function ensureDirectories() {
  if (!fs.existsSync(CONFIG.migrationsDir)) {
    fs.mkdirSync(CONFIG.migrationsDir, { recursive: true });
  }
}

// Load all models and extract schemas
function loadModels() {
  const models = {};
  const modelFiles = fs.readdirSync(CONFIG.modelsDir)
    .filter(file => file.endsWith('.js'));

  for (const file of modelFiles) {
    const modelPath = path.join(CONFIG.modelsDir, file);
    const modelName = path.basename(file, '.js');
    
    try {
      // Clear require cache to get fresh model
      delete require.cache[require.resolve(modelPath)];
      const model = require(modelPath);
      
      if (model && model.schema) {
        models[modelName] = extractSchemaDefinition(model.schema);
      }
    } catch (error) {
      console.warn(`Warning: Could not load model ${file}:`, error.message);
    }
  }
  
  return models;
}

// Extract schema definition from Mongoose schema
function extractSchemaDefinition(schema) {
  const definition = {
    fields: {},
    indexes: [],
    virtuals: [],
    methods: [],
    statics: [],
    middleware: []
  };

  // Extract field definitions
  for (const [fieldName, fieldDef] of Object.entries(schema.paths)) {
    if (fieldName === '_id' || fieldName === '__v') continue;
    
    definition.fields[fieldName] = {
      type: getFieldType(fieldDef),
      required: fieldDef.isRequired || false,
      default: fieldDef.defaultValue,
      enum: fieldDef.enumValues,
      ref: fieldDef.options?.ref,
      unique: fieldDef._index?.unique || false,
      index: !!fieldDef._index
    };
  }

  // Extract indexes
  if (schema._indexes) {
    definition.indexes = schema._indexes.map(index => ({
      fields: index[0],
      options: index[1] || {}
    }));
  }

  // Extract virtuals
  for (const [virtualName, virtual] of Object.entries(schema.virtuals)) {
    if (virtualName === 'id') continue;
    definition.virtuals.push({
      name: virtualName,
      getter: !!virtual.getters.length,
      setter: !!virtual.setters.length
    });
  }

  // Extract methods and statics
  definition.methods = Object.keys(schema.methods);
  definition.statics = Object.keys(schema.statics);

  return definition;
}

// Get field type string
function getFieldType(fieldDef) {
  if (fieldDef.instance) {
    return fieldDef.instance;
  }
  if (fieldDef.schema) {
    return 'Subdocument';
  }
  if (Array.isArray(fieldDef.options?.type)) {
    return `Array<${getFieldType({ instance: fieldDef.options.type[0]?.name || 'Mixed' })}>`;
  }
  return fieldDef.options?.type?.name || 'Mixed';
}

// Load previous schema history
function loadSchemaHistory() {
  if (!fs.existsSync(CONFIG.schemaHistoryFile)) {
    return {};
  }
  
  try {
    return JSON.parse(fs.readFileSync(CONFIG.schemaHistoryFile, 'utf8'));
  } catch (error) {
    console.warn('Warning: Could not load schema history:', error.message);
    return {};
  }
}

// Save schema history
function saveSchemaHistory(schemas) {
  fs.writeFileSync(CONFIG.schemaHistoryFile, JSON.stringify(schemas, null, 2));
}

// Compare schemas and detect changes
function detectChanges(currentSchemas, previousSchemas) {
  const changes = [];

  // Check for new models
  for (const modelName of Object.keys(currentSchemas)) {
    if (!previousSchemas[modelName]) {
      changes.push({
        type: 'CREATE_COLLECTION',
        model: modelName,
        schema: currentSchemas[modelName]
      });
      continue;
    }

    // Check for field changes
    const currentFields = currentSchemas[modelName].fields;
    const previousFields = previousSchemas[modelName].fields;

    // New fields
    for (const [fieldName, fieldDef] of Object.entries(currentFields)) {
      if (!previousFields[fieldName]) {
        changes.push({
          type: 'ADD_FIELD',
          model: modelName,
          field: fieldName,
          definition: fieldDef
        });
      } else if (JSON.stringify(fieldDef) !== JSON.stringify(previousFields[fieldName])) {
        changes.push({
          type: 'MODIFY_FIELD',
          model: modelName,
          field: fieldName,
          oldDefinition: previousFields[fieldName],
          newDefinition: fieldDef
        });
      }
    }

    // Removed fields
    for (const fieldName of Object.keys(previousFields)) {
      if (!currentFields[fieldName]) {
        changes.push({
          type: 'REMOVE_FIELD',
          model: modelName,
          field: fieldName,
          definition: previousFields[fieldName]
        });
      }
    }

    // Index changes
    const currentIndexes = currentSchemas[modelName].indexes;
    const previousIndexes = previousSchemas[modelName].indexes || [];
    
    // New indexes
    for (const index of currentIndexes) {
      const exists = previousIndexes.some(prev => 
        JSON.stringify(prev.fields) === JSON.stringify(index.fields)
      );
      if (!exists) {
        changes.push({
          type: 'ADD_INDEX',
          model: modelName,
          index: index
        });
      }
    }

    // Removed indexes
    for (const index of previousIndexes) {
      const exists = currentIndexes.some(curr => 
        JSON.stringify(curr.fields) === JSON.stringify(index.fields)
      );
      if (!exists) {
        changes.push({
          type: 'REMOVE_INDEX',
          model: modelName,
          index: index
        });
      }
    }
  }

  // Check for removed models
  for (const modelName of Object.keys(previousSchemas)) {
    if (!currentSchemas[modelName]) {
      changes.push({
        type: 'DROP_COLLECTION',
        model: modelName,
        schema: previousSchemas[modelName]
      });
    }
  }

  return changes;
}

// Generate migration script
function generateMigrationScript(changes) {
  if (changes.length === 0) {
    return null;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const migrationName = `migration-${timestamp}`;
  const migrationFile = path.join(CONFIG.migrationsDir, `${migrationName}.js`);

  let upOperations = [];
  let downOperations = [];

  for (const change of changes) {
    switch (change.type) {
      case 'CREATE_COLLECTION':
        upOperations.push(`    // Create collection: ${change.model}`);
        upOperations.push(`    await db.createCollection('${change.model.toLowerCase()}s');`);
        downOperations.unshift(`    // Drop collection: ${change.model}`);
        downOperations.unshift(`    await db.collection('${change.model.toLowerCase()}s').drop();`);
        break;

      case 'DROP_COLLECTION':
        upOperations.push(`    // Drop collection: ${change.model}`);
        upOperations.push(`    await db.collection('${change.model.toLowerCase()}s').drop();`);
        downOperations.unshift(`    // Recreate collection: ${change.model}`);
        downOperations.unshift(`    await db.createCollection('${change.model.toLowerCase()}s');`);
        break;

      case 'ADD_FIELD':
        const defaultValue = change.definition.default !== undefined ? 
          JSON.stringify(change.definition.default) : 'null';
        upOperations.push(`    // Add field: ${change.model}.${change.field}`);
        upOperations.push(`    await db.collection('${change.model.toLowerCase()}s').updateMany({}, {`);
        upOperations.push(`      $set: { '${change.field}': ${defaultValue} }`);
        upOperations.push(`    });`);
        downOperations.unshift(`    // Remove field: ${change.model}.${change.field}`);
        downOperations.unshift(`    await db.collection('${change.model.toLowerCase()}s').updateMany({}, {`);
        downOperations.unshift(`      $unset: { '${change.field}': '' }`);
        downOperations.unshift(`    });`);
        break;

      case 'REMOVE_FIELD':
        upOperations.push(`    // Remove field: ${change.model}.${change.field}`);
        upOperations.push(`    await db.collection('${change.model.toLowerCase()}s').updateMany({}, {`);
        upOperations.push(`      $unset: { '${change.field}': '' }`);
        upOperations.push(`    });`);
        downOperations.unshift(`    // Add field back: ${change.model}.${change.field}`);
        const restoreDefault = change.definition.default !== undefined ? 
          JSON.stringify(change.definition.default) : 'null';
        downOperations.unshift(`    await db.collection('${change.model.toLowerCase()}s').updateMany({}, {`);
        downOperations.unshift(`      $set: { '${change.field}': ${restoreDefault} }`);
        downOperations.unshift(`    });`);
        break;

      case 'ADD_INDEX':
        upOperations.push(`    // Add index: ${change.model}`);
        upOperations.push(`    await db.collection('${change.model.toLowerCase()}s').createIndex(`);
        upOperations.push(`      ${JSON.stringify(change.index.fields)},`);
        upOperations.push(`      ${JSON.stringify(change.index.options)}`);
        upOperations.push(`    );`);
        downOperations.unshift(`    // Remove index: ${change.model}`);
        downOperations.unshift(`    await db.collection('${change.model.toLowerCase()}s').dropIndex(`);
        downOperations.unshift(`      ${JSON.stringify(change.index.fields)}`);
        downOperations.unshift(`    );`);
        break;

      case 'REMOVE_INDEX':
        upOperations.push(`    // Remove index: ${change.model}`);
        upOperations.push(`    await db.collection('${change.model.toLowerCase()}s').dropIndex(`);
        upOperations.push(`      ${JSON.stringify(change.index.fields)}`);
        upOperations.push(`    );`);
        downOperations.unshift(`    // Add index back: ${change.model}`);
        downOperations.unshift(`    await db.collection('${change.model.toLowerCase()}s').createIndex(`);
        downOperations.unshift(`      ${JSON.stringify(change.index.fields)},`);
        downOperations.unshift(`      ${JSON.stringify(change.index.options)}`);
        downOperations.unshift(`    );`);
        break;

      case 'MODIFY_FIELD':
        upOperations.push(`    // Modify field: ${change.model}.${change.field}`);
        upOperations.push(`    // Note: Field type/constraint changes may require manual data transformation`);
        upOperations.push(`    // Old: ${JSON.stringify(change.oldDefinition)}`);
        upOperations.push(`    // New: ${JSON.stringify(change.newDefinition)}`);
        break;
    }
  }

  const migrationContent = `/**
 * Migration: ${migrationName}
 * Generated: ${new Date().toISOString()}
 * 
 * Changes detected:
${changes.map(c => ` * - ${c.type}: ${c.model}${c.field ? '.' + c.field : ''}`).join('\n')}
 */

module.exports = {
  async up(db) {
    console.log('Running migration: ${migrationName}');
    
${upOperations.join('\n')}
    
    console.log('Migration ${migrationName} completed successfully');
  },

  async down(db) {
    console.log('Rolling back migration: ${migrationName}');
    
${downOperations.join('\n')}
    
    console.log('Migration ${migrationName} rolled back successfully');
  }
};
`;

  fs.writeFileSync(migrationFile, migrationContent);
  return { file: migrationFile, name: migrationName, changes };
}

// Create migration runner script
function createMigrationRunner() {
  const runnerPath = path.join(CONFIG.migrationsDir, 'run-migrations.js');
  
  if (fs.existsSync(runnerPath)) {
    return;
  }

  const runnerContent = `const fs = require('fs');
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
        console.log(\`Migration \${migrationName} already applied, skipping\`);
        continue;
      }

      console.log(\`Applying migration: \${migrationName}\`);
      
      try {
        const migration = require(path.join(__dirname, file));
        await migration.up(this.db);
        await this.markMigrationApplied(migrationName);
        console.log(\`✓ Migration \${migrationName} applied successfully\`);
      } catch (error) {
        console.error(\`✗ Migration \${migrationName} failed:\`, error);
        throw error;
      }
    }
  }

  async rollbackMigration(migrationName) {
    const migrationFile = path.join(__dirname, \`\${migrationName}.js\`);
    
    if (!fs.existsSync(migrationFile)) {
      throw new Error(\`Migration file not found: \${migrationName}\`);
    }

    console.log(\`Rolling back migration: \${migrationName}\`);
    
    try {
      const migration = require(migrationFile);
      await migration.down(this.db);
      await this.markMigrationReverted(migrationName);
      console.log(\`✓ Migration \${migrationName} rolled back successfully\`);
    } catch (error) {
      console.error(\`✗ Migration rollback \${migrationName} failed:\`, error);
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
        applied.forEach(name => console.log(\`  ✓ \${name}\`));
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
`;

  fs.writeFileSync(runnerPath, runnerContent);
}

// Main function
async function main() {
  console.log('🔍 MongoDB Auto-Migration Generator');
  console.log('=====================================');
  
  try {
    ensureDirectories();
    createMigrationRunner();
    
    console.log('📊 Loading current models...');
    const currentSchemas = loadModels();
    console.log(`Found ${Object.keys(currentSchemas).length} models:`, Object.keys(currentSchemas).join(', '));
    
    console.log('📚 Loading schema history...');
    const previousSchemas = loadSchemaHistory();
    
    console.log('🔍 Detecting changes...');
    const changes = detectChanges(currentSchemas, previousSchemas);
    
    if (changes.length === 0) {
      console.log('✅ No schema changes detected.');
      return;
    }
    
    console.log(`📝 Found ${changes.length} changes:`);
    changes.forEach(change => {
      console.log(`  - ${change.type}: ${change.model}${change.field ? '.' + change.field : ''}`);
    });
    
    console.log('🚀 Generating migration script...');
    const migration = generateMigrationScript(changes);
    
    if (migration) {
      console.log(`✅ Migration generated: ${migration.name}`);
      console.log(`📁 File: ${migration.file}`);
      
      // Save current schemas as new history
      saveSchemaHistory(currentSchemas);
      
      console.log('\n📋 Next steps:');
      console.log('1. Review the generated migration file');
      console.log('2. Test the migration on a development database');
      console.log('3. Run migrations with: npm run migrate:up');
      console.log('4. Check status with: npm run migrate:status');
    }
    
  } catch (error) {
    console.error('❌ Error generating migrations:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  loadModels,
  detectChanges,
  generateMigrationScript
};