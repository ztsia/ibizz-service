const mongoose = require('mongoose');

/**
 * Base Repository class providing common CRUD operations for all models
 * All model-specific repositories should extend this class
 */
class BaseRepository {
  /**
   * Constructor
   * @param {mongoose.Model} model - The Mongoose model to operate on
   */
  constructor(model) {
    this.model = model;
  }

  /**
   * Create a new document
   * @param {Object} data - The data to create the document with
   * @param {Object} options - Additional options for creation
   * @returns {Promise<Object>} The created document
   * @throws {Error} If creation fails
   */
  async create(data, options = {}) {
    try {
      const document = new this.model(data);
      return await document.save(options);
    } catch (error) {
      throw new Error(`Failed to create ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Create multiple documents
   * @param {Array<Object>} dataArray - Array of data objects to create
   * @param {Object} options - Additional options for creation
   * @returns {Promise<Array<Object>>} Array of created documents
   * @throws {Error} If creation fails
   */
  async createMany(dataArray, options = {}) {
    try {
      return await this.model.insertMany(dataArray, options);
    } catch (error) {
      throw new Error(`Failed to create multiple ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Find a document by ID
   * @param {string|ObjectId} id - The document ID
   * @param {Object} options - Query options (select, populate, lean, etc.)
   * @param {boolean} options.lean - Use lean() for better performance (default: true for read operations)
   * @returns {Promise<Object|null>} The found document or null
   * @throws {Error} If query fails
   */
  async findById(id, options = {}) {
    try {
      // Default to lean() for read operations unless explicitly disabled
      const useLean = options.lean !== false;
      
      let query = this.model.findById(id);
      
      if (options.select) {
        query = query.select(options.select);
      }
      
      if (options.populate) {
        query = query.populate(options.populate);
      }
      
      if (useLean) {
        query = query.lean();
      }
      
      return await query.exec();
    } catch (error) {
      throw new Error(`Failed to find ${this.model.modelName} by ID: ${error.message}`);
    }
  }

  /**
   * Find one document by query
   * @param {Object} query - The query object
   * @param {Object} options - Query options (select, populate, lean, etc.)
   * @param {boolean} options.lean - Use lean() for better performance (default: true for read operations)
   * @returns {Promise<Object|null>} The found document or null
   * @throws {Error} If query fails
   */
  async findOne(query = {}, options = {}) {
    try {
      // Default to lean() for read operations unless explicitly disabled
      const useLean = options.lean !== false;
      
      let mongoQuery = this.model.findOne(query);
      
      if (options.select) {
        mongoQuery = mongoQuery.select(options.select);
      }
      
      if (options.populate) {
        mongoQuery = mongoQuery.populate(options.populate);
      }
      
      if (options.sort) {
        mongoQuery = mongoQuery.sort(options.sort);
      }
      
      if (useLean) {
        mongoQuery = mongoQuery.lean();
      }
      
      return await mongoQuery.exec();
    } catch (error) {
      throw new Error(`Failed to find one ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Find multiple documents
   * @param {Object} query - The query object
   * @param {Object} options - Query options (select, populate, sort, limit, skip, lean, etc.)
   * @param {boolean} options.lean - Use lean() for better performance (default: true for read operations)
   * @returns {Promise<Array<Object>>} Array of found documents
   * @throws {Error} If query fails
   */
  async find(query = {}, options = {}) {
    try {
      // Default to lean() for read operations unless explicitly disabled
      const useLean = options.lean !== false;
      
      let mongoQuery = this.model.find(query);
      
      if (options.select) {
        mongoQuery = mongoQuery.select(options.select);
      }
      
      if (options.populate) {
        mongoQuery = mongoQuery.populate(options.populate);
      }
      
      if (options.sort) {
        mongoQuery = mongoQuery.sort(options.sort);
      }
      
      if (options.limit) {
        mongoQuery = mongoQuery.limit(options.limit);
      }
      
      if (options.skip) {
        mongoQuery = mongoQuery.skip(options.skip);
      }
      
      if (useLean) {
        mongoQuery = mongoQuery.lean();
      }
      
      return await mongoQuery.exec();
    } catch (error) {
      throw new Error(`Failed to find ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Find all documents (alias for find with no query)
   * @param {Object} options - Query options
   * @returns {Promise<Array<Object>>} Array of all documents
   */
  async findAll(options = {}) {
    return this.find({}, options);
  }

  /**
   * Update a document by ID
   * @param {string|ObjectId} id - The document ID
   * @param {Object} updateData - The data to update
   * @param {Object} options - Update options
   * @returns {Promise<Object|null>} The updated document or null
   * @throws {Error} If update fails
   */
  async update(id, updateData, options = {}) {
    try {
      const defaultOptions = { new: true, runValidators: true };
      const mergedOptions = { ...defaultOptions, ...options };
      
      return await this.model.findByIdAndUpdate(id, updateData, mergedOptions);
    } catch (error) {
      throw new Error(`Failed to update ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Update one document by query
   * @param {Object} query - The query object
   * @param {Object} updateData - The data to update
   * @param {Object} options - Update options
   * @returns {Promise<Object|null>} The updated document or null
   * @throws {Error} If update fails
   */
  async updateOne(query, updateData, options = {}) {
    try {
      const defaultOptions = { new: true, runValidators: true };
      const mergedOptions = { ...defaultOptions, ...options };
      
      return await this.model.findOneAndUpdate(query, updateData, mergedOptions);
    } catch (error) {
      throw new Error(`Failed to update one ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Update multiple documents
   * @param {Object} query - The query object
   * @param {Object} updateData - The data to update
   * @param {Object} options - Update options
   * @returns {Promise<Object>} Update result with matchedCount, modifiedCount, etc.
   * @throws {Error} If update fails
   */
  async updateMany(query, updateData, options = {}) {
    try {
      const defaultOptions = { runValidators: true };
      const mergedOptions = { ...defaultOptions, ...options };
      
      return await this.model.updateMany(query, updateData, mergedOptions);
    } catch (error) {
      throw new Error(`Failed to update many ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Delete a document by ID
   * @param {string|ObjectId} id - The document ID
   * @param {Object} options - Delete options
   * @returns {Promise<Object|null>} The deleted document or null
   * @throws {Error} If deletion fails
   */
  async delete(id, options = {}) {
    try {
      return await this.model.findByIdAndDelete(id, options);
    } catch (error) {
      throw new Error(`Failed to delete ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Delete one document by query
   * @param {Object} query - The query object
   * @param {Object} options - Delete options
   * @returns {Promise<Object|null>} The deleted document or null
   * @throws {Error} If deletion fails
   */
  async deleteOne(query, options = {}) {
    try {
      return await this.model.findOneAndDelete(query, options);
    } catch (error) {
      throw new Error(`Failed to delete one ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Delete multiple documents
   * @param {Object} query - The query object
   * @param {Object} options - Delete options
   * @returns {Promise<Object>} Delete result with deletedCount
   * @throws {Error} If deletion fails
   */
  async deleteMany(query, options = {}) {
    try {
      return await this.model.deleteMany(query, options);
    } catch (error) {
      throw new Error(`Failed to delete many ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Count documents matching query
   * @param {Object} query - The query object
   * @returns {Promise<number>} Count of matching documents
   * @throws {Error} If count fails
   */
  async count(query = {}) {
    try {
      return await this.model.countDocuments(query);
    } catch (error) {
      throw new Error(`Failed to count ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Check if document exists
   * @param {Object} query - The query object
   * @returns {Promise<boolean>} True if document exists, false otherwise
   * @throws {Error} If query fails
   */
  async exists(query) {
    try {
      const result = await this.model.exists(query);
      return !!result;
    } catch (error) {
      throw new Error(`Failed to check existence of ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Paginate documents
   * @param {Object} query - The query object
   * @param {Object} options - Pagination options (page, limit, sort, select, populate)
   * @returns {Promise<Object>} Pagination result with docs, totalDocs, limit, page, etc.
   * @throws {Error} If pagination fails
   */
  async paginate(query = {}, options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        sort = { createdAt: -1 },
        select,
        populate,
        lean = false
      } = options;

      const skip = (page - 1) * limit;
      
      // Build the query
      let mongoQuery = this.model.find(query);
      
      if (select) {
        mongoQuery = mongoQuery.select(select);
      }
      
      if (populate) {
        mongoQuery = mongoQuery.populate(populate);
      }
      
      if (sort) {
        mongoQuery = mongoQuery.sort(sort);
      }
      
      if (lean) {
        mongoQuery = mongoQuery.lean();
      }
      
      // Execute query with pagination
      const [docs, totalDocs] = await Promise.all([
        mongoQuery.skip(skip).limit(limit).exec(),
        this.model.countDocuments(query)
      ]);
      
      const totalPages = Math.ceil(totalDocs / limit);
      const hasNextPage = page < totalPages;
      const hasPrevPage = page > 1;
      
      return {
        docs,
        totalDocs,
        limit,
        page,
        totalPages,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null,
        pagingCounter: skip + 1
      };
    } catch (error) {
      throw new Error(`Failed to paginate ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Aggregate documents
   * @param {Array} pipeline - Aggregation pipeline
   * @param {Object} options - Aggregation options
   * @returns {Promise<Array>} Aggregation result
   * @throws {Error} If aggregation fails
   */
  async aggregate(pipeline, options = {}) {
    try {
      return await this.model.aggregate(pipeline, options);
    } catch (error) {
      throw new Error(`Failed to aggregate ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Get distinct values for a field
   * @param {string} field - The field to get distinct values for
   * @param {Object} query - The query object
   * @returns {Promise<Array>} Array of distinct values
   * @throws {Error} If query fails
   */
  async distinct(field, query = {}) {
    try {
      return await this.model.distinct(field, query);
    } catch (error) {
      throw new Error(`Failed to get distinct ${field} from ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Bulk write operations
   * @param {Array} operations - Array of bulk operations
   * @param {Object} options - Bulk write options
   * @returns {Promise<Object>} Bulk write result
   * @throws {Error} If bulk write fails
   */
  async bulkWrite(operations, options = {}) {
    try {
      return await this.model.bulkWrite(operations, options);
    } catch (error) {
      throw new Error(`Failed to bulk write ${this.model.modelName}: ${error.message}`);
    }
  }

  /**
   * Get the model name
   * @returns {string} The model name
   */
  getModelName() {
    return this.model.modelName;
  }

  /**
   * Get the model
   * @returns {mongoose.Model} The Mongoose model
   */
  getModel() {
    return this.model;
  }
}

module.exports = BaseRepository;