/**
 * User Migration Script
 * Migrates users from the legacy 'users' collection to the new 'system_users' collection.
 * 
 * This script:
 * 1. Reads all documents from the 'users' collection
 * 2. Transforms each document to match the new SystemUser schema
 * 3. Inserts the transformed documents into 'system_users'
 * 4. DOES NOT modify or delete the original 'users' collection
 * 
 * Usage: node scripts/migrate-users.js
 */

require('dotenv').config();
const mongoose = require('mongoose');

// ═══════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGODB_URL || 'mongodb://localhost:27017/ibizztax';
const SOURCE_COLLECTION = 'users';
const TARGET_COLLECTION = 'system_users';

// ═══════════════════════════════════════════════════════════════
// TRANSFORMATION FUNCTIONS
// ═══════════════════════════════════════════════════════════════

/**
 * Normalize role value to lowercase enum
 */
function normalizeRole(role) {
    if (!role) return 'client';

    const roleLower = role.toLowerCase().trim();

    if (roleLower === 'admin') return 'admin';
    if (roleLower === 'tax agent' || roleLower === 'tax_preparer') return 'tax_preparer';
    if (roleLower === 'client') return 'client';

    console.warn(`  ⚠️  Unknown role "${role}", defaulting to "client"`);
    return 'client';
}

/**
 * Determine isActive from legacy status field
 */
function normalizeStatus(doc) {
    // If isActive is explicitly set, use it
    if (typeof doc.isActive === 'boolean') {
        return doc.isActive;
    }

    // Map legacy status string
    if (doc.status) {
        return doc.status.toUpperCase() === 'ACTIVE';
    }

    // Default to true
    return true;
}

/**
 * Build the unified name field
 */
function buildName(doc) {
    // Priority 1: Use name if present
    if (doc.name && doc.name.trim()) {
        return doc.name.trim();
    }

    // Priority 2: Concatenate firstName + lastName
    const first = (doc.firstName || '').trim();
    const last = (doc.lastName || '').trim();

    if (first || last) {
        return `${first} ${last}`.trim();
    }

    // Fallback: Use email prefix
    if (doc.email) {
        return doc.email.split('@')[0];
    }

    return 'Unknown User';
}

/**
 * Get the best available last login date
 */
function getLastLogin(doc) {
    // Prefer lastLogin, fallback to lastLoginTime
    if (doc.lastLogin) {
        return doc.lastLogin instanceof Date ? doc.lastLogin : new Date(doc.lastLogin);
    }
    if (doc.lastLoginTime) {
        return doc.lastLoginTime instanceof Date ? doc.lastLoginTime : new Date(doc.lastLoginTime);
    }
    return null;
}

/**
 * Build normalized address object
 */
function buildAddress(doc) {
    const addr = doc.address || {};
    return {
        address1: addr.address1 || '',
        address2: addr.address2 || '',
        address3: addr.address3 || '',
        city: addr.city || '',
        state: addr.state || '',
        zipCode: addr.zipCode || '',
        country: addr.country || 'Malaysia'
    };
}

/**
 * Transform a legacy user document to the new schema
 */
function transformUser(doc) {
    return {
        // Preserve original _id for reference continuity
        _id: doc._id,

        // Core Identity
        name: buildName(doc),
        email: (doc.email || '').toLowerCase().trim(),

        // Authentication
        password: doc.password || null,
        legacyPasswordHash: doc.passwordHash || null,

        // Role & Status
        role: normalizeRole(doc.role),
        isActive: normalizeStatus(doc),

        // Contact
        phone: doc.contactNumber || doc.phone || null,

        // Address
        address: buildAddress(doc),

        // Tax Professional Fields
        taxAgentNo: doc.taxAgentNo || null,
        taxAgentNric: doc.taxAgentNric || null,
        position: doc.position || null,
        tin: doc.tin || null,

        // Credit System
        creditBalance: doc.creditBalance || 0,
        creditStatus: doc.creditStatus || 'active',
        lastCreditUpdate: doc.lastCreditUpdate || new Date(),

        // Audit Trails
        lastLogin: getLastLogin(doc),
        lastLoginIP: doc.lastLoginIP || null,

        // Preserve original timestamps
        createdAt: doc.createdAt || new Date(),
        updatedAt: doc.updatedAt || new Date()
    };
}

// ═══════════════════════════════════════════════════════════════
// MIGRATION EXECUTION
// ═══════════════════════════════════════════════════════════════

async function migrate() {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  USER MIGRATION SCRIPT');
    console.log('  Source: ' + SOURCE_COLLECTION);
    console.log('  Target: ' + TARGET_COLLECTION);
    console.log('═══════════════════════════════════════════════════════════════\n');

    try {
        // Connect to MongoDB
        console.log('🔌 Connecting to MongoDB...');
        await mongoose.connect(MONGO_URI);
        console.log('✅ Connected to MongoDB\n');

        const db = mongoose.connection.db;
        const sourceCollection = db.collection(SOURCE_COLLECTION);
        const targetCollection = db.collection(TARGET_COLLECTION);

        // Check if target collection already has data
        const existingCount = await targetCollection.countDocuments();
        if (existingCount > 0) {
            console.log(`⚠️  Target collection "${TARGET_COLLECTION}" already has ${existingCount} documents.`);
            console.log('   To avoid duplicates, please clear the target collection first or skip migration.\n');

            const readline = require('readline');
            const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

            const answer = await new Promise(resolve => {
                rl.question('   Continue anyway? (y/N): ', resolve);
            });
            rl.close();

            if (answer.toLowerCase() !== 'y') {
                console.log('\n❌ Migration cancelled.');
                process.exit(0);
            }
        }

        // Fetch all users from source
        console.log(`📖 Reading from "${SOURCE_COLLECTION}"...`);
        const users = await sourceCollection.find({}).toArray();
        console.log(`   Found ${users.length} users\n`);

        if (users.length === 0) {
            console.log('ℹ️  No users to migrate.');
            process.exit(0);
        }

        // Transform all users
        console.log('🔄 Transforming users...');
        const transformed = [];
        const errors = [];

        for (const user of users) {
            try {
                const newUser = transformUser(user);
                transformed.push(newUser);
                console.log(`   ✓ ${newUser.email} → "${newUser.name}" (${newUser.role})`);
            } catch (err) {
                errors.push({ email: user.email, error: err.message });
                console.log(`   ✗ ${user.email}: ${err.message}`);
            }
        }

        console.log(`\n   Transformed: ${transformed.length}/${users.length}`);
        if (errors.length > 0) {
            console.log(`   Errors: ${errors.length}`);
        }

        // Insert into target collection
        console.log(`\n📝 Inserting into "${TARGET_COLLECTION}"...`);
        const result = await targetCollection.insertMany(transformed, { ordered: false });
        console.log(`   Inserted: ${result.insertedCount} documents\n`);

        // Summary
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('  MIGRATION COMPLETE');
        console.log(`  Total Source:    ${users.length}`);
        console.log(`  Transformed:     ${transformed.length}`);
        console.log(`  Inserted:        ${result.insertedCount}`);
        console.log(`  Errors:          ${errors.length}`);
        console.log('═══════════════════════════════════════════════════════════════\n');

        if (errors.length > 0) {
            console.log('Errors encountered:');
            errors.forEach(e => console.log(`  - ${e.email}: ${e.error}`));
        }

    } catch (error) {
        console.error('\n❌ Migration failed:', error.message);
        console.error(error.stack);
        process.exit(1);
    } finally {
        await mongoose.disconnect();
        console.log('🔌 Disconnected from MongoDB');
    }
}

// Run migration
migrate();
