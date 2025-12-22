/**
 * Migration Script: Create TaxFilingWithholdingTax Collection
 * 
 * This script initializes the TaxFilingWithholdingTax collection in MongoDB
 * with all necessary indexes for optimal query performance.
 * 
 * Usage:
 *   node migrations/create-withholding-tax-collection.js
 */

const mongoose = require('mongoose');
require('dotenv').config();

// Import the model to ensure schema is registered
const TaxFilingWithholdingTax = require('../models/TaxFilingWithholdingTax');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ibizztax';

/**
 * Create the collection and indexes
 */
async function createWithholdingTaxCollection() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    console.log(`   URI: ${MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@')}`);
    
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    
    console.log('✅ Connected to MongoDB\n');

    const db = mongoose.connection.db;
    const collectionName = 'taxfilingwithholdingtaxes';

    // Check if collection already exists
    const collections = await db.listCollections({ name: collectionName }).toArray();
    
    if (collections.length > 0) {
      console.log(`⚠️  Collection '${collectionName}' already exists`);
      console.log('   Proceeding to create/update indexes...\n');
    } else {
      console.log(`📦 Creating collection '${collectionName}'...`);
      await db.createCollection(collectionName);
      console.log('✅ Collection created successfully\n');
    }

    // Create indexes using the model
    console.log('🔍 Creating indexes...');
    
    const indexOperations = [
      {
        name: 'taxFilingId_unique',
        keys: { taxFilingId: 1 },
        options: { unique: true, name: 'taxFilingId_1_unique' }
      },
      {
        name: 'clientId_taxYear',
        keys: { clientId: 1, taxYear: 1 },
        options: { name: 'clientId_1_taxYear_1' }
      },
      {
        name: 'userId_taxYear',
        keys: { userId: 1, taxYear: 1 },
        options: { name: 'userId_1_taxYear_1' }
      },
      {
        name: 'lhdnReferenceNumber',
        keys: { 'submissionDetails.lhdnReferenceNumber': 1 },
        options: { name: 'submissionDetails_lhdnReferenceNumber_1', sparse: true }
      },
      {
        name: 'overallStatus',
        keys: { overallStatus: 1 },
        options: { name: 'overallStatus_1' }
      },
      {
        name: 'createdAt',
        keys: { createdAt: -1 },
        options: { name: 'createdAt_-1' }
      },
      {
        name: 'selectedFormTypes',
        keys: { selectedFormTypes: 1 },
        options: { name: 'selectedFormTypes_1' }
      },
      {
        name: 'clientId',
        keys: { clientId: 1 },
        options: { name: 'clientId_1' }
      },
      {
        name: 'taxYear',
        keys: { taxYear: 1 },
        options: { name: 'taxYear_1' }
      }
    ];

    for (const indexOp of indexOperations) {
      try {
        await db.collection(collectionName).createIndex(indexOp.keys, indexOp.options);
        console.log(`   ✓ Created index: ${indexOp.name}`);
      } catch (error) {
        if (error.code === 85 || error.codeName === 'IndexOptionsConflict') {
          console.log(`   ⚠️  Index '${indexOp.name}' already exists with different options`);
        } else if (error.code === 86 || error.codeName === 'IndexKeySpecsConflict') {
          console.log(`   ⚠️  Index '${indexOp.name}' already exists`);
        } else {
          console.error(`   ✗ Error creating index '${indexOp.name}':`, error.message);
        }
      }
    }

    console.log('\n📊 Listing all indexes on the collection:');
    const indexes = await db.collection(collectionName).indexes();
    indexes.forEach((index, i) => {
      console.log(`   ${i + 1}. ${index.name}`);
      console.log(`      Keys: ${JSON.stringify(index.key)}`);
      if (index.unique) console.log(`      Unique: true`);
      if (index.sparse) console.log(`      Sparse: true`);
    });

    // Get collection stats
    console.log('\n📈 Collection Statistics:');
    const stats = await db.collection(collectionName).stats();
    console.log(`   Documents: ${stats.count}`);
    console.log(`   Size: ${(stats.size / 1024).toFixed(2)} KB`);
    console.log(`   Storage Size: ${(stats.storageSize / 1024).toFixed(2)} KB`);
    console.log(`   Indexes: ${stats.nindexes}`);
    console.log(`   Index Size: ${(stats.totalIndexSize / 1024).toFixed(2)} KB`);

    console.log('\n✅ Migration completed successfully!');
    console.log(`\n📝 Collection '${collectionName}' is ready to use with all indexes created.\n`);

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Disconnected from MongoDB');
  }
}

/**
 * Rollback function - drops the collection
 */
async function rollback() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    
    console.log('✅ Connected to MongoDB\n');

    const db = mongoose.connection.db;
    const collectionName = 'taxfilingwithholdingtaxes';

    // Check if collection exists
    const collections = await db.listCollections({ name: collectionName }).toArray();
    
    if (collections.length === 0) {
      console.log(`⚠️  Collection '${collectionName}' does not exist. Nothing to rollback.`);
    } else {
      console.log(`🗑️  Dropping collection '${collectionName}'...`);
      await db.collection(collectionName).drop();
      console.log('✅ Collection dropped successfully');
    }

  } catch (error) {
    console.error('\n❌ Rollback failed:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Disconnected from MongoDB');
  }
}

// Run the migration
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.includes('--rollback')) {
    console.log('🔄 Running rollback...\n');
    rollback()
      .then(() => process.exit(0))
      .catch((error) => {
        console.error(error);
        process.exit(1);
      });
  } else {
    console.log('🚀 Starting migration...\n');
    createWithholdingTaxCollection()
      .then(() => process.exit(0))
      .catch((error) => {
        console.error(error);
        process.exit(1);
      });
  }
}

module.exports = {
  createWithholdingTaxCollection,
  rollback
};

