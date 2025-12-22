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
     * @param {string[]} options.companyIds - Filter by company IDs (for dynamic tables)
     */
    static async listItems(slug, options = {}) {
        const { page = 1, limit = 10, q, soft_delete, companyIds } = options;

        console.log(`[FormLookupService] listItems called: slug=${slug}, options:`, options);

        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            console.error(`[FormLookupService] Lookup table not found: ${slug}`);
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        console.log(`[FormLookupService] Found table ${slug} with ${lookupTable.rows?.length || 0} rows`);

        let items = lookupTable.rows || [];

        console.log(`[FormLookupService] Before soft_delete filter: ${items.length} items`);
        console.log(`[FormLookupService] soft_delete option: "${soft_delete}"`);

        // Filter by soft_delete status
        // If soft_delete='true': return only deleted items
        // If soft_delete='false' or undefined: return only active items (soft_delete is false/undefined)
        if (soft_delete === 'true') {
            items = items.filter(item => item.soft_delete === true);
        } else {
            items = items.filter(item => !item.soft_delete);
        }

        console.log(`[FormLookupService] After soft_delete filter: ${items.length} items`);

        // Filter by companyIds (for dynamic tables with company-specific data)
        // If companyIds provided: Return ONLY items matching those companyIds (strict isolation)
        // If companyIds NOT provided: Return ONLY items with no companyId (global/shared items)
        if (companyIds && companyIds.length > 0) {
            console.log(`[FormLookupService] Filtering by companyIds:`, companyIds);
            items = items.filter(item => item.companyId && companyIds.includes(item.companyId));
            console.log(`[FormLookupService] After companyIds filter: ${items.length} items`);
        } else {
            // No companyIds provided - return only global items (no companyId field)
            items = items.filter(item => !item.companyId);
            console.log(`[FormLookupService] Returning global items (no companyId): ${items.length} items`);
        }

        // Simple text search if query provided (skip if q is the literal string 'undefined')
        if (q && q !== 'undefined') {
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

        // Convert to string for consistent matching (handles number/string ID mismatches)
        const itemIdStr = String(itemId);
        const item = lookupTable.rows.find(row => String(row.id) === itemIdStr);

        if (!item) {
            throw new Error('LOOKUP_ITEM_NOT_FOUND');
        }

        return item;
    }

    /**
     * Create item in lookup table using atomic $push
     */
    static async createItem(slug, itemData) {
        console.log(`[FormLookupService] createItem called for slug: ${slug}`, itemData);

        // Generate ID if not provided
        if (!itemData.id) {
            itemData.id = `${slug}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        }

        console.log(`[FormLookupService] Pushing new item to table ${slug}:`, itemData);

        // Use atomic $push to add item to rows array
        const result = await formLookupTableRepo.updateBySlug(slug, {
            $push: { rows: itemData }
        });

        if (!result) {
            console.error(`[FormLookupService] Lookup table not found for slug: ${slug}`);
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        console.log(`[FormLookupService] Successfully saved item to table ${slug}`);
        return itemData;
    }

    /**
     * Update item in lookup table using atomic $set
     */
    static async updateItem(slug, itemId, updateData) {
        // First check if item exists
        const existingItem = await this.getItem(slug, itemId);

        // Merge existing data with update data, preserving ID
        const mergedItem = {
            ...existingItem,
            ...updateData,
            id: itemId
        };

        // Use positional operator $ to update the matched array element
        const result = await formLookupTableRepo.updateOne(
            { slug, 'rows.id': itemId },
            { $set: { 'rows.$': mergedItem } }
        );

        if (!result) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        return mergedItem;
    }

    /**
     * Delete item from lookup table using atomic $pull
     */
    static async deleteItem(slug, itemId) {
        // Ensure itemId is a string for consistent matching
        const itemIdStr = String(itemId);
        
        // First verify item exists
        const existingItem = await this.getItem(slug, itemIdStr);
        
        if (!existingItem) {
            throw new Error('LOOKUP_ITEM_NOT_FOUND');
        }

        // Use updateMany to get accurate result information
        // This allows us to verify the item was actually deleted
        const updateResult = await formLookupTableRepo.updateMany(
            { slug },
            { $pull: { rows: { id: itemIdStr } } }
        );

        // Verify table exists (matchedCount > 0) and item was found and removed (modifiedCount > 0)
        if (updateResult.matchedCount === 0) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        if (updateResult.modifiedCount === 0) {
            // Item was verified to exist but couldn't be deleted
            // This can happen if the item was deleted between getItem and deleteItem calls
            // Or if there's an ID mismatch - try to verify item still exists
            const verifyItem = await this.getItem(slug, itemIdStr).catch(() => null);
            if (verifyItem) {
                // Item still exists, deletion failed - this is unexpected
                console.error(`[FormLookupService] Failed to delete item ${itemIdStr} from ${slug} - item still exists after delete attempt`);
                throw new Error('DELETE_FAILED');
            }
            // Item no longer exists, assume it was deleted (race condition)
            return { deleted: true };
        }

        return { deleted: true };
    }

    /**
     * Batch delete items from lookup table using atomic $pull
     */
    static async deleteItems(slug, itemIds) {
        // Verify table exists first
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        // Ensure all IDs are strings for consistent matching
        const itemIdStrings = itemIds.map(id => String(id));

        // Count how many of the requested items actually exist
        // Use string comparison to ensure type consistency
        const existingItemIds = lookupTable.rows
            .filter(row => {
                const rowId = String(row.id);
                return itemIdStrings.includes(rowId);
            })
            .map(row => String(row.id));
        
        const itemsToDelete = existingItemIds.length;

        if (itemsToDelete === 0) {
            return { deleted: 0 };
        }

        // Use updateMany with $pull to remove multiple items
        const updateResult = await formLookupTableRepo.updateMany(
            { slug },
            { $pull: { rows: { id: { $in: itemIdStrings } } } }
        );

        // Verify table was found
        if (updateResult.matchedCount === 0) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        // Return the number of items that were actually deleted
        // Note: modifiedCount indicates the document was modified, but we count existing items
        // to get accurate deletion count
        return { deleted: itemsToDelete };
    }

    /**
     * Bulk soft delete items (mark as deleted, keep in DB for history)
     * @param {string} slug - Lookup table slug
     * @param {string[]} itemIds - Array of item IDs to soft delete
     */
    static async bulkSoftDeleteItems(slug, itemIds) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        // Count active items before update
        const activeBeforeCount = lookupTable.rows.filter(
            row => itemIds.includes(row.id) && !row.soft_delete
        ).length;

        // Update each matching item to set soft_delete = true
        // Using $set with arrayFilters for efficient bulk update
        await formLookupTableRepo.updateOne(
            { slug },
            { $set: { 'rows.$[elem].soft_delete': true } },
            { arrayFilters: [{ 'elem.id': { $in: itemIds } }] }
        );

        return { deleted: activeBeforeCount };
    }

    /**
     * Bulk restore items (set soft_delete = false)
     * @param {string} slug - Lookup table slug
     * @param {string[]} itemIds - Array of item IDs to restore
     */
    static async bulkRestoreItems(slug, itemIds) {
        const lookupTable = await formLookupTableRepo.findBySlug(slug);

        if (!lookupTable) {
            throw new Error('LOOKUP_TABLE_NOT_FOUND');
        }

        // Count soft-deleted items before update
        const deletedBeforeCount = lookupTable.rows.filter(
            row => itemIds.includes(row.id) && row.soft_delete === true
        ).length;

        // Update each matching item to set soft_delete = false
        await formLookupTableRepo.updateOne(
            { slug },
            { $set: { 'rows.$[elem].soft_delete': false } },
            { arrayFilters: [{ 'elem.id': { $in: itemIds } }] }
        );

        return { restored: deletedBeforeCount };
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
