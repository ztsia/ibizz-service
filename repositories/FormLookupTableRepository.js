const BaseRepository = require('./BaseRepository');
const FormLookupTable = require('../models/FormLookupTable');

/**
 * Form Lookup Table Repository
 * Handles all database operations for FormLookupTable model
 */
class FormLookupTableRepository extends BaseRepository {
    constructor() {
        super(FormLookupTable);
    }

    /**
     * Find lookup table by slug
     * @param {string} slug - Lookup table slug
     * @returns {Promise<Object|null>} Lookup table or null
     */
    async findBySlug(slug) {
        try {
            return await this.findOne({ slug });
        } catch (error) {
            throw new Error(`Failed to find lookup table by slug: ${error.message}`);
        }
    }

    /**
     * Update lookup table by slug
     * @param {string} slug - Lookup table slug
     * @param {Object} updateData - Update data
     * @param {Object} options - Update options
     * @returns {Promise<Object|null>} Updated lookup table or null
     */
    async updateBySlug(slug, updateData, options = {}) {
        try {
            return await this.updateOne({ slug }, updateData, options);
        } catch (error) {
            throw new Error(`Failed to update lookup table by slug: ${error.message}`);
        }
    }

    /**
     * Delete lookup table by slug
     * @param {string} slug - Lookup table slug
     * @returns {Promise<Object|null>} Deleted lookup table or null
     */
    async deleteBySlug(slug) {
        try {
            return await this.deleteOne({ slug });
        } catch (error) {
            throw new Error(`Failed to delete lookup table by slug: ${error.message}`);
        }
    }
}

module.exports = FormLookupTableRepository;
