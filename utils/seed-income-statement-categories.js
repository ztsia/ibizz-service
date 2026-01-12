#!/usr/bin/env node

/**
 * Seed Income Statement Categories into Lookup System
 * 
 * This script creates a lookup group for income statement categories (Form C G17)
 * and populates it with all G17 categories.
 * 
 * Usage:
 *   node utils/seed-income-statement-categories.js
 */

const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const LookupTable = require('../models/LookupTable');

async function seedIncomeStatementCategories() {
  console.log('🌱 Starting Income Statement Categories Seeding...\n');

  try {
    // Connect to MongoDB
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is required');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Load seed data
    const seedFilePath = path.join(__dirname, './seeds/income-statement-categories.json');
    if (!fs.existsSync(seedFilePath)) {
      throw new Error(`Seed file not found: ${seedFilePath}`);
    }

    const seedData = JSON.parse(fs.readFileSync(seedFilePath, 'utf8'));
    const lookupGroup = Array.isArray(seedData) ? seedData[0] : seedData;

    if (!lookupGroup.slug || lookupGroup.slug !== 'income-statement-categories') {
      throw new Error('Invalid seed data: expected slug "income-statement-categories"');
    }

    console.log(`📄 Seeding lookup group: ${lookupGroup.title}`);
    console.log(`   Slug: ${lookupGroup.slug}`);
    console.log(`   Categories: ${lookupGroup.rows?.length || 0}\n`);

    // Check if group already exists
    const existing = await LookupTable.findOne({ slug: lookupGroup.slug }).lean();
    
    if (existing) {
      console.log('⚠️  Lookup group already exists. Updating...');
      
      // Update existing group (preserve existing rows if any)
      const payload = {
        title: lookupGroup.title,
        category_id: lookupGroup.category_id || null,
        short_description: lookupGroup.short_description || null,
        columns_schema: lookupGroup.columns_schema || [],
        validation: lookupGroup.validation || {},
        updatedAt: new Date(),
      };

      // Only update rows if they don't exist or if explicitly requested
      const existingRowCount = Array.isArray(existing.rows) ? existing.rows.length : 0;
      if (existingRowCount === 0) {
        // No existing rows, add all seed rows
        payload.rows = (lookupGroup.rows || []).map((r) => ({
          ...r,
          id: r.id || require('crypto').randomUUID(),
        }));
        console.log(`   Adding ${payload.rows.length} categories...`);
      } else {
        // Has existing rows - merge new ones that don't exist
        const existingIds = new Set((existing.rows || []).map((r) => r.id));
        const newRows = (lookupGroup.rows || [])
          .filter((r) => !existingIds.has(r.id))
          .map((r) => ({
            ...r,
            id: r.id || require('crypto').randomUUID(),
          }));
        
        if (newRows.length > 0) {
          payload.$push = { rows: { $each: newRows } };
          console.log(`   Adding ${newRows.length} new categories (${existingRowCount} already exist)...`);
        } else {
          console.log(`   All categories already exist (${existingRowCount} total)...`);
        }
      }

      await LookupTable.findOneAndUpdate(
        { slug: lookupGroup.slug },
        existingRowCount === 0 ? { $set: payload } : { $set: payload, ...payload.$push ? { $push: payload.$push } : {} },
        { new: true }
      );

      console.log('✅ Lookup group updated successfully\n');
    } else {
      // Create new group
      const payload = {
        slug: lookupGroup.slug,
        title: lookupGroup.title,
        category_id: lookupGroup.category_id || null,
        short_description: lookupGroup.short_description || null,
        columns_schema: lookupGroup.columns_schema || [],
        validation: lookupGroup.validation || {},
        rows: (lookupGroup.rows || []).map((r) => ({
          ...r,
          id: r.id || require('crypto').randomUUID(),
        })),
      };

      await LookupTable.create(payload);
      console.log(`✅ Created lookup group with ${payload.rows.length} categories\n`);
    }

    // Verify the data
    const verified = await LookupTable.findOne({ slug: lookupGroup.slug }).lean();
    const rowCount = Array.isArray(verified?.rows) ? verified.rows.length : 0;
    
    console.log('📊 Summary:');
    console.log(`   Group: ${verified?.title || 'N/A'}`);
    console.log(`   Total Categories: ${rowCount}`);
    console.log(`   Sections:`);
    
    const sections = {};
    (verified?.rows || []).forEach((row) => {
      const section = row.section || 'unknown';
      sections[section] = (sections[section] || 0) + 1;
    });
    
    Object.entries(sections).forEach(([section, count]) => {
      console.log(`     - ${section}: ${count} categories`);
    });

    console.log('\n✨ Income Statement Categories seeding completed successfully!');

  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
  }
}

// Run if called directly
if (require.main === module) {
  seedIncomeStatementCategories();
}

module.exports = seedIncomeStatementCategories;

