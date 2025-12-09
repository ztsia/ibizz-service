const FormLookupTableRepository = require('../repositories/FormLookupTableRepository');

// Initialize repository
const formLookupTableRepo = new FormLookupTableRepository();

/**
 * Form Lookup Service
 * Business logic for form lookup tables
 */
class FormLookupService {
    /**
     * List items from a lookup table
     * @param {string} slug - Lookup table slug
     * @param {object} options - Query options
     * @param {number} options.page - Page number (default: 1)
     * @param {number} options.limit - Items per page (default: 10)
     * @param {string} options.q - Search query
     * @param {string} options.soft_delete - Filter by soft_delete status ('true' for deleted, 'false'/undefined for active)
     */
    static async listItems(slug, options = {}) {
        const { page = 1, limit = 10, q, soft_delete } = options;

        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        let items = lookupTable.rows || [];

        // Filter by soft_delete status
        // If soft_delete='true': return only deleted items
        // If soft_delete='false' or undefined: return only active items (soft_delete is false/undefined)
        if (soft_delete === 'true') {
            items = items.filter(item => item.soft_delete === true);
        } else {
            items = items.filter(item => !item.soft_delete);
        }

        // Simple text search if query provided
        if (q) {
            const query = q.toLowerCase();
            items = items.filter(item => {
                return Object.values(item).some(value => {
                    return typeof value === 'string' && value.toLowerCase().includes(query);
                });
            });
        }

        const total = items.length;
        const skip = (page - 1) * limit;
        const paginatedItems = items.slice(skip, skip + limit);

        return {
            items: paginatedItems,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        };
    }

    /**
     * Get single item from lookup table
     */
    static async getItem(slug, itemId) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        const item = lookupTable.rows.find(row => row.id === itemId);

        if (!item) {
            throw new Error('LOOKUP_ITEM_NOT_FOUND');
        }

        return item;
    }

    /**
     * Create item in lookup table
     */
    static async createItem(slug, itemData) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        // Generate ID if not provided
        if (!itemData.id) {
            itemData.id = `${slug}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        }

        lookupTable.rows.push(itemData);
        await lookupTable.save();

        return itemData;
    }

    /**
     * Update item in lookup table
     */
    static async updateItem(slug, itemId, updateData) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        const itemIndex = lookupTable.rows.findIndex(row => row.id === itemId);

        if (itemIndex === -1) {
            throw new Error('LOOKUP_ITEM_NOT_FOUND');
        }

        // Update item while preserving ID
        lookupTable.rows[itemIndex] = {
            ...lookupTable.rows[itemIndex],
            ...updateData,
            id: itemId
        };

        await lookupTable.save();

        return lookupTable.rows[itemIndex];
    }

    /**
     * Delete item from lookup table
     */
    static async deleteItem(slug, itemId) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        const initialLength = lookupTable.rows.length;
        lookupTable.rows = lookupTable.rows.filter(row => row.id !== itemId);

        if (lookupTable.rows.length === initialLength) {
            throw new Error('LOOKUP_ITEM_NOT_FOUND');
        }

        await lookupTable.save();

        return { deleted: true };
    }

    /**
     * Batch delete items from lookup table
     */
    static async deleteItems(slug, itemIds) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        const initialLength = lookupTable.rows.length;
        lookupTable.rows = lookupTable.rows.filter(row => !itemIds.includes(row.id));

        const deletedCount = initialLength - lookupTable.rows.length;

        await lookupTable.save();

        return { deleted: deletedCount };
    }

    /**
     * Get table columns/schema
     */
    static async getTableColumns(slug) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        return {
            slug: lookupTable.slug,
            title: lookupTable.title,
            columns_schema: lookupTable.columns_schema || []
        };
    }
}

module.exports = FormLookupService;
