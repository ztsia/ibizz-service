# MongoDB Auto-Migration System

A comprehensive auto-migration system for MongoDB that automatically detects schema changes in your Mongoose models and generates migration scripts to keep your database in sync.

## Overview

The MongoDB Auto-Migration System provides:

- **Automatic Schema Detection**: Analyzes your Mongoose models to extract schema definitions
- **Change Detection**: Compares current schemas with previous versions to identify changes
- **Migration Generation**: Creates executable migration scripts for detected changes
- **Migration Management**: Provides tools to run, rollback, and track migrations
- **Version Control**: Maintains schema history for accurate change detection

## Features

### Supported Operations

- ✅ **Collection Management**
  - Create new collections
  - Drop existing collections

- ✅ **Field Operations**
  - Add new fields with default values
  - Remove existing fields
  - Detect field type/constraint modifications

- ✅ **Index Management**
  - Create new indexes
  - Drop existing indexes
  - Detect index changes

- ✅ **Schema Tracking**
  - Track field types, constraints, and defaults
  - Monitor virtual fields and methods
  - Version control for schema changes

## Installation & Setup

### Prerequisites

- Node.js >= 16.0.0
- MongoDB database
- Mongoose ODM
- Environment variables configured (`.env` file)

### Environment Configuration

Ensure your `.env` file contains:

```env
MONGODB_URI=mongodb://localhost:27017/your-database
# or for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database
```

## Usage

### 1. Generate Migration Scripts

Detect schema changes and generate migration scripts:

```bash
# Using npm scripts
npm run generate-migrations

# Or directly
node scripts/generate-migrations.js
```

**Output Example:**
```
🔍 MongoDB Auto-Migration Generator
=====================================
📊 Loading current models...
Found 4 models: Client, ClientDocument, User, UserActionLog
📚 Loading schema history...
🔍 Detecting changes...
📝 Found 2 changes:
  - ADD_FIELD: User.lastLoginAt
  - ADD_INDEX: Client
🚀 Generating migration script...
✅ Migration generated: migration-2025-07-21T07-32-44
📁 File: /path/to/migrations/migration-2025-07-21T07-32-44.js
```

### 2. Run Migrations

Apply pending migrations to your database:

```bash
# Run all pending migrations
npm run migrate:up

# Or directly
node migrations/run-migrations.js up
```

### 3. Check Migration Status

View applied migrations:

```bash
# Check migration status
npm run migrate:status

# Or directly
node migrations/run-migrations.js status
```

**Output Example:**
```
Applied migrations:
  ✓ migration-2025-07-21T07-30-15
  ✓ migration-2025-07-21T07-32-44
```

### 4. Rollback Migrations

Rollback a specific migration:

```bash
# Rollback specific migration
npm run migrate:down migration-2025-07-21T07-32-44

# Or directly
node migrations/run-migrations.js down migration-2025-07-21T07-32-44
```

## Generated Files Structure

```
project-root/
├── migrations/
│   ├── .schema-history.json          # Schema version history
│   ├── run-migrations.js             # Migration runner script
│   ├── migration-2025-07-21T07-30-15.js
│   └── migration-2025-07-21T07-32-44.js
├── scripts/
│   └── generate-migrations.js        # Migration generator
└── src/
    └── models/                       # Your Mongoose models
        ├── User.js
        ├── Client.js
        └── ...
```

## Migration File Example

```javascript
/**
 * Migration: migration-2025-07-21T07-32-44
 * Generated: 2025-07-21T07:32:44.389Z
 * 
 * Changes detected:
 * - ADD_FIELD: User.lastLoginAt
 * - ADD_INDEX: Client.email
 */

module.exports = {
  async up(db) {
    console.log('Running migration: migration-2025-07-21T07-32-44');
    
    // Add field: User.lastLoginAt
    await db.collection('users').updateMany({}, {
      $set: { 'lastLoginAt': null }
    });
    
    // Add index: Client.email
    await db.collection('clients').createIndex(
      {"email": 1},
      {"unique": true}
    );
    
    console.log('Migration migration-2025-07-21T07-32-44 completed successfully');
  },

  async down(db) {
    console.log('Rolling back migration: migration-2025-07-21T07-32-44');
    
    // Remove index: Client.email
    await db.collection('clients').dropIndex(
      {"email": 1}
    );
    
    // Remove field: User.lastLoginAt
    await db.collection('users').updateMany({}, {
      $unset: { 'lastLoginAt': '' }
    });
    
    console.log('Migration migration-2025-07-21T07-32-44 rolled back successfully');
  }
};
```

## Workflow Recommendations

### Development Workflow

1. **Make Model Changes**: Modify your Mongoose models as needed
2. **Generate Migration**: Run `npm run generate-migrations`
3. **Review Migration**: Check the generated migration file
4. **Test Migration**: Test on development database first
5. **Apply Migration**: Run `npm run migrate:up`
6. **Commit Changes**: Commit both model changes and migration files

### Production Deployment

1. **Deploy Code**: Deploy your application with new models and migrations
2. **Run Migrations**: Execute `npm run migrate:up` on production
3. **Verify Status**: Check `npm run migrate:status` to confirm
4. **Monitor**: Watch for any migration-related issues

### Team Collaboration

- **Version Control**: Always commit migration files with model changes
- **Sequential Migrations**: Ensure migrations are applied in chronological order
- **Communication**: Coordinate schema changes with team members
- **Testing**: Test migrations on staging environments before production

## Advanced Features

### Schema History Tracking

The system maintains a `.schema-history.json` file that tracks:

- Field definitions and types
- Index configurations
- Virtual fields and methods
- Schema timestamps

### Change Detection Algorithm

The system detects:

1. **New Models**: Creates collection creation migrations
2. **Removed Models**: Creates collection drop migrations
3. **Field Changes**: Compares field definitions for additions, removals, and modifications
4. **Index Changes**: Tracks index additions and removals
5. **Type Changes**: Identifies field type modifications (requires manual review)

### Migration State Management

Migrations are tracked in a `migrations` collection with:

- Migration name and timestamp
- Application date
- Status tracking

## Troubleshooting

### Common Issues

**Issue**: "Cannot overwrite model once compiled"
```
Solution: This is a warning that can be ignored. The system handles model recompilation.
```

**Issue**: Migration fails with connection error
```
Solution: Ensure MONGODB_URI is correctly set in your .env file
```

**Issue**: No changes detected when expected
```
Solution: Check if .schema-history.json exists and contains previous schema data
```

**Issue**: Migration fails during execution
```
Solution: Review the migration file and test on development database first
```

### Best Practices

1. **Backup Database**: Always backup before running migrations in production
2. **Test First**: Test migrations on development/staging environments
3. **Review Generated Code**: Always review generated migration scripts
4. **Incremental Changes**: Make small, incremental schema changes
5. **Documentation**: Document complex migrations with comments

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Database Migration

on:
  push:
    branches: [main]

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '16'
      - name: Install dependencies
        run: npm install
      - name: Run migrations
        env:
          MONGODB_URI: ${{ secrets.MONGODB_URI }}
        run: npm run migrate:up
```

### Docker Integration

```dockerfile
# Add to your Dockerfile
COPY migrations/ ./migrations/
RUN npm run migrate:up
```

## API Reference

### Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `generate-migrations` | `npm run generate-migrations` | Generate migration scripts |
| `migrate:up` | `npm run migrate:up` | Run pending migrations |
| `migrate:down` | `npm run migrate:down <name>` | Rollback specific migration |
| `migrate:status` | `npm run migrate:status` | Show migration status |

### Configuration

The system can be configured by modifying `scripts/generate-migrations.js`:

```javascript
const CONFIG = {
  modelsDir: path.join(__dirname, '../src/models'),
  migrationsDir: path.join(__dirname, '../migrations'),
  schemaHistoryFile: path.join(__dirname, '../migrations/.schema-history.json')
};
```

## Contributing

To contribute to the migration system:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This migration system is part of the iBizzTax service and follows the same license terms.

---

**Note**: This auto-migration system is specifically designed for the iBizzTax service architecture and may require modifications for use in other projects.