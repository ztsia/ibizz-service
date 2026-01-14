const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

// Import models (from parent directory's models folder)
const FormTemplate = require('../models/FormTemplate');
const FormSubmission = require('../models/FormSubmission');
const FormLookupTable = require('../models/FormLookupTable');

/**
 * Seed Form System Data
 * Imports initial data from the JSON files in seeds/
 */
async function seedFormSystem() {
    console.log('🌱 Starting Form System Seeding...');

    try {
        // Connect to MongoDB
        if (!process.env.MONGODB_URI) {
            throw new Error('MONGODB_URI environment variable is required');
        }

        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        // Load JSON files (seeds folder is a sibling of this script in utils/)
        const templatesPath = path.join(__dirname, './seeds/generic_form_template.json');
        const lookupsPath = path.join(__dirname, './seeds/form_lookup_data.json');
        const submissionsPath = path.join(__dirname, './seeds/generic_form_submission.json');

        // Clean collections
        console.log('🗑️  Cleaning existing data...');
        await FormTemplate.deleteMany({});
        await FormLookupTable.deleteMany({});
        await FormSubmission.deleteMany({});
        console.log('✅ Collections cleaned');

        // Seed Form Templates and Lookup Data
        if (fs.existsSync(templatesPath)) {
            console.log('📄 Processing form templates...');
            let content = fs.readFileSync(templatesPath, 'utf8');
            // Strip BOM if present
            if (content.charCodeAt(0) === 0xFEFF) {
                content = content.slice(1);
            }
            const templatesData = JSON.parse(content);
            const templates = Array.isArray(templatesData) ? templatesData : [templatesData];

            let templateCount = 0;
            let lookupCount = 0;

            for (const template of templates) {
                // Robustness: Auto-fix _id to id if needed
                if (!template.id && template._id) {
                    template.id = template._id;
                    delete template._id;
                }

                if (template.type === 'lookup_data') {
                    // Transform and seed as FormLookupTable
                    const lookupTable = {
                        slug: template.id,
                        title: formatTitle(template.id),
                        columns_schema: [], // Will be inferred from data structure
                        rows: template.data || []
                    };

                    await FormLookupTable.create(lookupTable);
                    lookupCount++;
                } else {
                    // Seed as FormTemplate
                    await FormTemplate.create(template);
                    templateCount++;
                }
            }

            console.log(`✅ Seeded ${templateCount} form templates`);
            console.log(`✅ Seeded ${lookupCount} lookup data from templates`);
        }

        // Seed Form Lookup Tables
        if (fs.existsSync(lookupsPath)) {
            console.log('📄 Seeding form lookup tables...');
            const lookupsData = JSON.parse(fs.readFileSync(lookupsPath, 'utf8'));
            const lookups = Array.isArray(lookupsData) ? lookupsData : [lookupsData];

            for (const lookup of lookups) {
                // Only keep fields that match the FormLookupTable schema
                const cleanedLookup = {
                    slug: lookup.slug,
                    title: lookup.title,
                    columns_schema: lookup.columns_schema || [],
                    rows: lookup.rows || []
                };
                await FormLookupTable.create(cleanedLookup);
            }
            console.log(`✅ Seeded ${lookups.length} form lookup tables from form_lookup_data.json`);
        }

        // Seed individual FormLookupTable files from formlookuptables directory
        const formLookupTablesDir = path.join(__dirname, './seeds/formlookuptables');
        if (fs.existsSync(formLookupTablesDir)) {
            console.log('📁 Scanning formlookuptables directory...');
            const files = fs.readdirSync(formLookupTablesDir).filter(file => file.endsWith('.json'));

            let individualCount = 0;
            for (const file of files) {
                const filePath = path.join(formLookupTablesDir, file);
                console.log(`   Processing ${file}...`);

                let content = fs.readFileSync(filePath, 'utf8');
                // Strip BOM if present
                if (content.charCodeAt(0) === 0xFEFF) {
                    content = content.slice(1);
                }

                const fileData = JSON.parse(content);
                const lookups = Array.isArray(fileData) ? fileData : [fileData];

                for (const lookup of lookups) {
                    // Only keep fields that match the FormLookupTable schema
                    const cleanedLookup = {
                        slug: lookup.slug,
                        title: lookup.title,
                        columns_schema: lookup.columns_schema || [],
                        rows: lookup.rows || []
                    };
                    await FormLookupTable.create(cleanedLookup);
                    individualCount++;
                }
            }
            console.log(`✅ Seeded ${individualCount} form lookup tables from ${files.length} individual files`);
        }


        // Seed Form Submissions (optional - for dev data)
        if (fs.existsSync(submissionsPath)) {
            console.log('📄 Seeding form submissions...');
            const submissionsData = JSON.parse(fs.readFileSync(submissionsPath, 'utf8'));
            const submissions = Array.isArray(submissionsData) ? submissionsData : [submissionsData];

            // Only seed if there's actual data (not just empty array or object)
            if (submissions.length > 0 && Object.keys(submissions[0] || {}).length > 0) {
                for (const submission of submissions) {
                    if (submission.submissionId) {
                        await FormSubmission.create(submission);
                    }
                }
                console.log(`✅ Seeded ${submissions.length} form submissions`);
            } else {
                console.log('⏭️  No form submissions to seed');
            }
        }

        console.log('✨ Form system seeding completed successfully!');

    } catch (error) {
        console.error('❌ Seeding error:', error);
        process.exit(1);
    } finally {
        await mongoose.disconnect();
        console.log('👋 Disconnected from MongoDB');
    }
}

/**
 * Helper function to format lookup slug into title
 */
function formatTitle(slug) {
    return slug
        .replace(/^lookup_/, '')
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

// Run seeding if called directly
if (require.main === module) {
    seedFormSystem();
}

module.exports = seedFormSystem;
