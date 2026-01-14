const BaseRepository = require('./BaseRepository');
const TaxFiling = require('../models/TaxFiling');

/**
 * Tax Filing Repository
 * Handles all database operations for TaxFiling model
 */
class TaxFilingRepository extends BaseRepository {
  constructor() {
    super(TaxFiling);
  }

  /**
   * Find a document by ID with aggregation-based client population
   * @param {string|ObjectId} id - The document ID
   * @param {Object} options - Query options (select, populate, lean, etc.)
   * @returns {Promise<Object|null>} The found document or null
   * @throws {Error} If query fails
   */
  async findById(id, options = {}) {
    try {
      // Check if clientId needs to be populated using aggregation
      const needsClientAggregation = options.populate &&
        options.populate.some(p =>
          (typeof p === 'object' && p.path === 'clientId') ||
          (typeof p === 'string' && p === 'clientId')
        );

      if (needsClientAggregation) {
        // Use aggregation to handle clientId population with string to ObjectId conversion
        const mongoose = require('mongoose');
        const objectId = typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id;

        // Extract clientId populate options
        const clientPopulate = options.populate.find(p =>
          (typeof p === 'object' && p.path === 'clientId') ||
          (typeof p === 'string' && p === 'clientId')
        );
        const clientSelect = typeof clientPopulate === 'object' && clientPopulate.select
          ? clientPopulate.select.split(' ').filter(s => s)
          : ['company'];

        // Build aggregation pipeline
        const pipeline = [
          // Match by ID
          { $match: { _id: objectId } },
          // Convert string clientId to ObjectId for lookup
          {
            $addFields: {
              clientIdObjectId: {
                $cond: {
                  if: { $eq: [{ $type: '$clientId' }, 'string'] },
                  then: { $toObjectId: '$clientId' },
                  else: '$clientId'
                }
              }
            }
          },
          // Lookup client
          {
            $lookup: {
              from: 'clients',
              localField: 'clientIdObjectId',
              foreignField: '_id',
              as: 'clientId_populated'
            }
          },
          // Unwind the populated client
          {
            $unwind: {
              path: '$clientId_populated',
              preserveNullAndEmptyArrays: true
            }
          }
        ];

        // Add other populate lookups if needed
        const otherPopulates = options.populate.filter(p => {
          const path = typeof p === 'object' ? p.path : p;
          return path !== 'clientId';
        });

        otherPopulates.forEach(pop => {
          const path = typeof pop === 'object' ? pop.path : pop;

          // Determine collection name from path
          let collectionName = '';
          if (path === 'userId') collectionName = 'users';
          else if (path === 'taxFormId') collectionName = 'taxforms';
          else if (path === 'workflowInstanceId') collectionName = 'workflowinstances';
          else collectionName = path.toLowerCase() + 's';

          if (collectionName) {
            pipeline.push({
              $lookup: {
                from: collectionName,
                localField: path,
                foreignField: '_id',
                as: `${path}_populated`
              }
            });
            pipeline.push({
              $unwind: {
                path: `$${path}_populated`,
                preserveNullAndEmptyArrays: true
              }
            });
          }
        });

        // Build projection for clientId
        const clientProjection = {
          _id: '$clientId_populated._id'
        };
        clientSelect.forEach(field => {
          clientProjection[field] = `$clientId_populated.${field}`;
        });

        // Build projection for other populated fields
        const populatedFields = {
          clientId: clientProjection
        };

        otherPopulates.forEach(pop => {
          const path = typeof pop === 'object' ? pop.path : pop;
          const select = typeof pop === 'object' && pop.select
            ? pop.select.split(' ').filter(s => s)
            : [];

          const pathProjection = {
            _id: `$${path}_populated._id`
          };

          if (select.length > 0) {
            select.forEach(field => {
              pathProjection[field] = `$${path}_populated.${field}`;
            });
          } else {
            // If no select specified, use the entire populated document
            Object.keys(pathProjection).forEach(key => delete pathProjection[key]);
            populatedFields[path] = `$${path}_populated`;
            return;
          }

          populatedFields[path] = pathProjection;
        });

        // Build exclusion list for temporary fields
        const excludeFields = {
          clientIdObjectId: 0,
          clientId_populated: 0
        };
        otherPopulates.forEach(pop => {
          const path = typeof pop === 'object' ? pop.path : pop;
          excludeFields[`${path}_populated`] = 0;
        });

        // Final projection - merge populated fields with all original fields
        pipeline.push({
          $replaceRoot: {
            newRoot: {
              $mergeObjects: [
                '$$ROOT',
                populatedFields
              ]
            }
          }
        });

        // Remove temporary fields
        pipeline.push({
          $project: excludeFields
        });

        const result = await this.aggregate(pipeline);
        return result && result.length > 0 ? result[0] : null;
      } else {
        // Fall back to base implementation if no clientId population needed
        return await super.findById(id, options);
      }
    } catch (error) {
      throw new Error(`Failed to find ${this.model.modelName} by ID: ${error.message}`);
    }
  }

  /**
   * Find tax filings by client ID
   * @param {string} clientId - Client ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByClientId(clientId, options = {}) {
    try {
      return await this.find({ clientId }, {
        sort: { taxYear: -1, createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find tax filings by client ID: ${error.message}`);
    }
  }

  /**
   * Find tax filings by user ID (preparer)
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByUserId(userId, options = {}) {
    try {
      return await this.find({ userId }, {
        sort: { createdAt: -1 },
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to find tax filings by user ID: ${error.message}`);
    }
  }

  /**
   * Find tax filings by tax year
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByTaxYear(taxYear, options = {}) {
    try {
      return await this.find({ taxYear }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by tax year: ${error.message}`);
    }
  }

  /**
   * Find tax filings by filing type
   * @param {string} filingType - Filing type (corporate, individual, partnership)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByFilingType(filingType, options = {}) {
    try {
      return await this.find({ filingType }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by filing type: ${error.message}`);
    }
  }

  /**
   * Find tax filings by filing status
   * @param {string} filingStatus - Filing status (draft, in_progress, review, approved, rejected, submitted)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByFilingStatus(filingStatus, options = {}) {
    try {
      return await this.find({ filingStatus }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by filing status: ${error.message}`);
    }
  }

  /**
   * Find tax filings by submission status
   * @param {string} submissionStatus - Submission status (pending, submitted, acknowledged, rejected)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findBySubmissionStatus(submissionStatus, options = {}) {
    try {
      return await this.find({ submissionStatus }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by submission status: ${error.message}`);
    }
  }

  /**
   * Find submitted tax filings
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of submitted tax filings
   */
  async findSubmittedFilings(options = {}) {
    try {
      return await this.find({ isSubmitted: true }, options);
    } catch (error) {
      throw new Error(`Failed to find submitted tax filings: ${error.message}`);
    }
  }

  /**
   * Find LHDN submitted tax filings
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of LHDN submitted tax filings
   */
  async findLhdnSubmittedFilings(options = {}) {
    try {
      return await this.find({ isLhdnSubmitted: true }, options);
    } catch (error) {
      throw new Error(`Failed to find LHDN submitted tax filings: ${error.message}`);
    }
  }

  /**
   * Find tax filings by client and tax year
   * @param {string} clientId - Client ID
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Tax filing or null
   */
  async findByClientAndTaxYear(clientId, taxYear, options = {}) {
    try {
      return await this.findOne({ clientId, taxYear }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filing by client and tax year: ${error.message}`);
    }
  }

  /**
   * Alias for findByClientAndTaxYear for consistency
   * @param {string} clientId - Client ID
   * @param {number} taxYear - Tax year
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Tax filing or null
   */
  async findByClientAndYear(clientId, taxYear, options = {}) {
    return this.findByClientAndTaxYear(clientId, taxYear, options);
  }

  /**
   * Paginate tax filings with client population (handles string clientId to ObjectId conversion)
   * @param {Object} query - Query object
   * @param {Object} options - Pagination options (page, limit, sort, select)
   * @returns {Promise<Object>} Pagination result with docs, totalDocs, limit, page, etc.
   */
  async paginateWithClient(query = {}, options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        sort = { updatedAt: -1 },
        clientName
      } = options;

      const skip = (page - 1) * limit;

      // Build aggregation pipeline to handle string clientId to ObjectId conversion
      const pipeline = [
        // Match stage
        { $match: query },
        // Convert string clientId to ObjectId for lookup
        {
          $addFields: {
            clientIdObjectId: {
              $cond: {
                if: { $eq: [{ $type: '$clientId' }, 'string'] },
                then: { $toObjectId: '$clientId' },
                else: '$clientId'
              }
            }
          }
        },
        // Lookup client with only company field
        {
          $lookup: {
            from: 'clients',
            localField: 'clientIdObjectId',
            foreignField: '_id',
            as: 'clientId_populated'
          }
        },
        // Unwind the populated client
        {
          $unwind: {
            path: '$clientId_populated',
            preserveNullAndEmptyArrays: true
          }
        },
        // Project only needed fields
        {
          $project: {
            _id: 1,
            clientId: {
              _id: '$clientId_populated._id',
              company: '$clientId_populated.company',
              companyName: '$clientId_populated.companyName',
              displayName: '$clientId_populated.displayName',
              name: '$clientId_populated.name'
            },
            taxYear: 1,
            year: 1,
            filingType: 1,
            status: { $ifNull: ['$status', '$filingStatus', 'draft'] },
            filingStatus: 1,
            createdAt: 1,
            updatedAt: 1
          }
        },
      ];

      // Add clientName filter after $project (filter on populated client fields)
      if (clientName && clientName.trim()) {
        const regex = new RegExp(clientName.trim(), 'i');
        pipeline.push({
          $match: {
            $or: [
              { 'clientId.companyName': regex },
              { 'clientId.displayName': regex },
              { 'clientId.company': regex },
              { 'clientId.name': regex }
            ]
          }
        });
      }

      // Sort
      pipeline.push({ $sort: sort });

      // Facet for pagination
      pipeline.push({
        $facet: {
          docs: [
            { $skip: skip },
            { $limit: limit }
          ],
          total: [
            { $count: 'count' }
          ]
        }
      });

      const [result] = await this.aggregate(pipeline);
      const docs = result?.docs || [];
      const totalDocs = result?.total?.[0]?.count || 0;
      const totalPages = Math.ceil(totalDocs / limit);

      return {
        docs,
        totalDocs,
        limit,
        page,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
        pagingCounter: skip + 1
      };
    } catch (error) {
      throw new Error(`Failed to paginate tax filings with client: ${error.message}`);
    }
  }

  /**
   * Find tax filings by workflow instance
   * @param {string} workflowInstanceId - Workflow instance ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByWorkflowInstance(workflowInstanceId, options = {}) {
    try {
      return await this.find({ workflowInstanceId }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by workflow instance: ${error.message}`);
    }
  }

  /**
   * Find tax filings with progress above threshold
   * @param {number} threshold - Progress threshold (0-100)
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByProgressThreshold(threshold, options = {}) {
    try {
      return await this.find({ progressPercentage: { $gte: threshold } }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by progress threshold: ${error.message}`);
    }
  }

  /**
   * Find overdue tax filings
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of overdue tax filings
   */
  async findOverdueFilings(options = {}) {
    try {
      const currentDate = new Date();
      // Assuming April 30th is the deadline for previous year's filing
      const currentYear = currentDate.getFullYear();
      const deadline = new Date(currentYear, 3, 30); // April 30th

      return await this.find({
        taxYear: { $lt: currentYear },
        filingStatus: { $nin: ['submitted', 'approved'] },
        createdAt: { $lt: deadline }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find overdue tax filings: ${error.message}`);
    }
  }

  /**
   * Find tax filings by LHDN reference number
   * @param {string} lhdnReferenceNumber - LHDN reference number
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Tax filing or null
   */
  async findByLhdnReference(lhdnReferenceNumber, options = {}) {
    try {
      return await this.findOne({ lhdnReferenceNumber }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filing by LHDN reference: ${error.message}`);
    }
  }

  /**
   * Update filing status
   * @param {string} filingId - Tax filing ID
   * @param {string} status - New filing status
   * @returns {Promise<Object>} Updated tax filing
   */
  async updateFilingStatus(filingId, status) {
    try {
      return await this.update(filingId, { filingStatus: status });
    } catch (error) {
      throw new Error(`Failed to update filing status: ${error.message}`);
    }
  }

  /**
   * Update submission status
   * @param {string} filingId - Tax filing ID
   * @param {string} status - New submission status
   * @returns {Promise<Object>} Updated tax filing
   */
  async updateSubmissionStatus(filingId, status) {
    try {
      const updateData = { submissionStatus: status };

      if (status === 'submitted') {
        updateData.submissionDate = new Date();
        updateData.isSubmitted = true;
      }

      return await this.update(filingId, updateData);
    } catch (error) {
      throw new Error(`Failed to update submission status: ${error.message}`);
    }
  }

  /**
   * Update LHDN submission details
   * @param {string} filingId - Tax filing ID
   * @param {string} lhdnReferenceNumber - LHDN reference number
   * @param {string} status - Submission status
   * @returns {Promise<Object>} Updated tax filing
   */
  async updateLhdnSubmission(filingId, lhdnReferenceNumber, status = 'submitted') {
    try {
      return await this.update(filingId, {
        lhdnReferenceNumber,
        lhdnSubmissionDate: new Date(),
        isLhdnSubmitted: true,
        submissionStatus: status
      });
    } catch (error) {
      throw new Error(`Failed to update LHDN submission: ${error.message}`);
    }
  }

  /**
   * Update progress percentage
   * @param {string} filingId - Tax filing ID
   * @param {number} progressPercentage - Progress percentage (0-100)
   * @returns {Promise<Object>} Updated tax filing
   */
  async updateProgress(filingId, progressPercentage) {
    try {
      return await this.update(filingId, { progressPercentage });
    } catch (error) {
      throw new Error(`Failed to update progress: ${error.message}`);
    }
  }

  /**
   * Update form data
   * @param {string} filingId - Tax filing ID
   * @param {Object} formData - Form data to update
   * @returns {Promise<Object>} Updated tax filing
   */
  async updateFormData(filingId, formData) {
    try {
      return await this.update(filingId, {
        $set: { 'formData': { ...formData } }
      });
    } catch (error) {
      throw new Error(`Failed to update form data: ${error.message}`);
    }
  }

  /**
   * Calculate and update tax amounts
   * @param {string} filingId - Tax filing ID
   * @returns {Promise<Object>} Updated tax filing with calculated amounts
   */
  async calculateTaxAmounts(filingId) {
    try {
      const filing = await this.findById(filingId);
      if (!filing) {
        throw new Error('Tax filing not found');
      }

      // Use the model's calculation method
      const taxLiability = filing.calculateTaxLiability();

      return await this.update(filingId, {
        taxLiability,
        refundAmount: Math.max(0, filing.totalDeductions - taxLiability)
      });
    } catch (error) {
      throw new Error(`Failed to calculate tax amounts: ${error.message}`);
    }
  }

  /**
   * Get tax filing statistics
   * @param {Object} filters - Optional filters (taxYear, filingType, etc.)
   * @returns {Promise<Object>} Tax filing statistics
   */
  async getStatistics(filters = {}) {
    try {
      const matchStage = { ...filters };

      const stats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalFilings: { $sum: 1 },
            draftFilings: {
              $sum: { $cond: [{ $eq: ['$filingStatus', 'draft'] }, 1, 0] }
            },
            inProgressFilings: {
              $sum: { $cond: [{ $eq: ['$filingStatus', 'in_progress'] }, 1, 0] }
            },
            submittedFilings: {
              $sum: { $cond: [{ $eq: ['$filingStatus', 'submitted'] }, 1, 0] }
            },
            lhdnSubmittedFilings: {
              $sum: { $cond: [{ $eq: ['$isLhdnSubmitted', true] }, 1, 0] }
            },
            totalTaxLiability: { $sum: '$taxLiability' },
            totalRefunds: { $sum: '$refundAmount' },
            avgProgress: { $avg: '$progressPercentage' }
          }
        }
      ]);

      const filingTypeStats = await this.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$filingType',
            count: { $sum: 1 },
            avgTaxLiability: { $avg: '$taxLiability' }
          }
        }
      ]);

      // Compute UI status from composite fields (overall, not grouped by form type)
      const statusStats = await this.aggregate([
        { $match: matchStage },
        {
          $addFields: {
            uiStatus: {
              $switch: {
                branches: [
                  // Draft (no review stage)
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'draft'] },
                        {
                          $or: [
                            { $eq: ['$reviewStage', null] },
                            { $not: ['$reviewStage'] }
                          ]
                        }
                      ]
                    },
                    then: 'draft'
                  },
                  // Internal Review
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'review'] },
                        { $eq: ['$reviewStage', 'internal'] }
                      ]
                    },
                    then: 'internal_review'
                  },
                  // Internal Rejected
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'rejected'] },
                        { $eq: ['$reviewStage', 'internal'] }
                      ]
                    },
                    then: 'internal_rejected'
                  },
                  // Internal Approved
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'approved'] },
                        { $eq: ['$reviewStage', 'internal'] }
                      ]
                    },
                    then: 'internal_approved'
                  },
                  // Client Review
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'review'] },
                        { $eq: ['$reviewStage', 'client'] }
                      ]
                    },
                    then: 'client_review'
                  },
                  // Client Rejected
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'rejected'] },
                        { $eq: ['$reviewStage', 'client'] }
                      ]
                    },
                    then: 'client_rejected'
                  },
                  // Client Approved
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'approved'] },
                        { $eq: ['$reviewStage', 'client'] }
                      ]
                    },
                    then: 'client_approved'
                  },
                  // Submitted to LHDN
                  {
                    case: { $eq: ['$filingStatus', 'submitted'] },
                    then: 'submitted'
                  },
                  // Fallback for legacy in_progress status
                  {
                    case: { $eq: ['$filingStatus', 'in_progress'] },
                    then: 'internal_review'
                  }
                ],
                default: 'draft'
              }
            }
          }
        },
        {
          $group: {
            _id: '$uiStatus',
            count: { $sum: 1 }
          }
        }
      ]);

      // Compute UI status from composite fields grouped by filing type (for pie charts)
      const statusByFormType = await this.aggregate([
        { $match: matchStage },
        {
          $addFields: {
            uiStatus: {
              $switch: {
                branches: [
                  // Draft (no review stage)
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'draft'] },
                        {
                          $or: [
                            { $eq: ['$reviewStage', null] },
                            { $not: ['$reviewStage'] }
                          ]
                        }
                      ]
                    },
                    then: 'draft'
                  },
                  // Internal Review
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'review'] },
                        { $eq: ['$reviewStage', 'internal'] }
                      ]
                    },
                    then: 'internal_review'
                  },
                  // Internal Rejected
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'rejected'] },
                        { $eq: ['$reviewStage', 'internal'] }
                      ]
                    },
                    then: 'internal_rejected'
                  },
                  // Internal Approved
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'approved'] },
                        { $eq: ['$reviewStage', 'internal'] }
                      ]
                    },
                    then: 'internal_approved'
                  },
                  // Client Review
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'review'] },
                        { $eq: ['$reviewStage', 'client'] }
                      ]
                    },
                    then: 'client_review'
                  },
                  // Client Rejected
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'rejected'] },
                        { $eq: ['$reviewStage', 'client'] }
                      ]
                    },
                    then: 'client_rejected'
                  },
                  // Client Approved
                  {
                    case: {
                      $and: [
                        { $eq: ['$filingStatus', 'approved'] },
                        { $eq: ['$reviewStage', 'client'] }
                      ]
                    },
                    then: 'client_approved'
                  },
                  // Submitted to LHDN
                  {
                    case: { $eq: ['$filingStatus', 'submitted'] },
                    then: 'submitted'
                  },
                  // Fallback for legacy in_progress status
                  {
                    case: { $eq: ['$filingStatus', 'in_progress'] },
                    then: 'internal_review'
                  }
                ],
                default: 'draft'
              }
            }
          }
        },
        {
          $group: {
            _id: {
              filingType: '$filingType',
              uiStatus: '$uiStatus'
            },
            count: { $sum: 1 }
          }
        }
      ]);

      return {
        summary: stats[0] || {
          totalFilings: 0,
          draftFilings: 0,
          inProgressFilings: 0,
          submittedFilings: 0,
          lhdnSubmittedFilings: 0,
          totalTaxLiability: 0,
          totalRefunds: 0,
          avgProgress: 0
        },
        filingTypeDistribution: filingTypeStats,
        statusDistribution: statusStats,
        statusByFormType: statusByFormType
      };
    } catch (error) {
      throw new Error(`Failed to get tax filing statistics: ${error.message}`);
    }
  }

  /**
   * Alias for getStatistics (for backward compatibility)
   * @param {Object} filters - Optional filters (taxYear, filingType, etc.)
   * @returns {Promise<Object>} Tax filing statistics
   */
  async getTaxFilingStats(filters = {}) {
    return this.getStatistics(filters);
  }

  /**
   * Get filings by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of tax filings
   */
  async findByDateRange(startDate, endDate, options = {}) {
    try {
      return await this.find({
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      }, options);
    } catch (error) {
      throw new Error(`Failed to find tax filings by date range: ${error.message}`);
    }
  }

  /**
   * Search tax filings
   * @param {string} searchTerm - Search term
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of matching tax filings
   */
  async searchFilings(searchTerm, options = {}) {
    try {
      const regex = new RegExp(searchTerm, 'i');
      return await this.find({
        $or: [
          { lhdnReferenceNumber: regex },
          { currentWorkflowStep: regex }
        ]
      }, {
        populate: [
          { path: 'clientId', select: 'company name email contactEmail' },
          { path: 'userId', select: 'firstName lastName email' }
        ],
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to search tax filings: ${error.message}`);
    }
  }

  /**
   * Get recent filings for a user
   * @param {string} userId - User ID
   * @param {number} limit - Number of recent filings to return
   * @returns {Promise<Array>} Array of recent tax filings
   */
  async getRecentFilings(userId, limit = 10) {
    try {
      return await this.find({ userId }, {
        sort: { updatedAt: -1 },
        limit,
        populate: [
          { path: 'clientId', select: 'company name email contactEmail' },
          { path: 'taxFormId', select: 'formName formCode' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get recent filings: ${error.message}`);
    }
  }

  /**
   * Get upcoming due dates across all filings
   * @param {number} limit - Maximum number of due dates to return
   * @returns {Promise<Array>} Array of due date items with filing and client info
   */
  async getUpcomingDueDates(limit = 10) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Get all due date fields and flatten them
      const pipeline = [
        // Only get filings that have due dates and are not yet submitted
        {
          $match: {
            filingStatus: { $nin: ['submitted'] },
            $or: [
              { 'dueDates.formC': { $gte: today } },
              { 'dueDates.cp204Original': { $gte: today } },
              { 'dueDates.cp204Revision6': { $gte: today } },
              { 'dueDates.cp204Revision9': { $gte: today } },
              { 'dueDates.cp204Revision11': { $gte: today } }
            ]
          }
        },
        // Lookup client info
        {
          $lookup: {
            from: 'clients',
            localField: 'clientId',
            foreignField: '_id',
            as: 'client'
          }
        },
        { $unwind: { path: '$client', preserveNullAndEmptyArrays: true } },
        // Project and create due date entries
        {
          $project: {
            taxFilingId: '$_id',
            clientId: '$clientId',
            clientName: { $ifNull: ['$client.companyName', '$client.displayName', '$client.name', 'Unknown Client'] },
            filingType: '$filingType',
            taxYear: '$taxYear',
            dueDates: '$dueDates'
          }
        }
      ];

      const filings = await this.aggregate(pipeline);

      // Flatten due dates into individual entries
      const dueDateEntries = [];
      const dueDateTypes = [
        { key: 'formC', label: 'Form C', forTypes: ['Form C'] },
        { key: 'cp204Original', label: 'CP204 Original Estimate', forTypes: ['CP204'] },
        { key: 'cp204Revision6', label: 'CP204 6th Month Revision', forTypes: ['CP204'] },
        { key: 'cp204Revision9', label: 'CP204 9th Month Revision', forTypes: ['CP204'] },
        { key: 'cp204Revision11', label: 'CP204 11th Month Revision', forTypes: ['CP204'] }
      ];

      filings.forEach(filing => {
        if (!filing.dueDates) return;

        dueDateTypes.forEach(dueType => {
          const dueDate = filing.dueDates[dueType.key];
          if (!dueDate || new Date(dueDate) < today) return;

          // Only include relevant due dates for the filing type
          if (!dueType.forTypes.includes(filing.filingType)) return;

          const dueDateObj = new Date(dueDate);
          const daysRemaining = Math.ceil((dueDateObj - today) / (1000 * 60 * 60 * 24));

          dueDateEntries.push({
            id: `${filing.taxFilingId}_${dueType.key}`,
            taxFilingId: filing.taxFilingId,
            clientId: filing.clientId,
            clientName: filing.clientName,
            filingType: filing.filingType,
            taxYear: filing.taxYear,
            dueType: dueType.key,
            dueTypeLabel: dueType.label,
            dueDate: dueDateObj,
            daysRemaining
          });
        });
      });

      // Sort by due date (closest first) and limit
      dueDateEntries.sort((a, b) => a.dueDate - b.dueDate);
      return dueDateEntries.slice(0, limit);
    } catch (error) {
      throw new Error(`Failed to get upcoming due dates: ${error.message}`);
    }
  }

  /**
   * Get due dates that are due soon (within specified days)
   * @param {number} daysAhead - Number of days to look ahead (default 30)
   * @returns {Promise<Array>} Array of due date items due within the specified period
   */
  async getDueSoon(daysAhead = 30) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const futureDate = new Date(today);
      futureDate.setDate(futureDate.getDate() + daysAhead);

      const pipeline = [
        {
          $match: {
            filingStatus: { $nin: ['submitted'] },
            $or: [
              { 'dueDates.formC': { $gte: today, $lte: futureDate } },
              { 'dueDates.cp204Original': { $gte: today, $lte: futureDate } },
              { 'dueDates.cp204Revision6': { $gte: today, $lte: futureDate } },
              { 'dueDates.cp204Revision9': { $gte: today, $lte: futureDate } },
              { 'dueDates.cp204Revision11': { $gte: today, $lte: futureDate } }
            ]
          }
        },
        {
          $lookup: {
            from: 'clients',
            localField: 'clientId',
            foreignField: '_id',
            as: 'client'
          }
        },
        { $unwind: { path: '$client', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            taxFilingId: '$_id',
            clientId: '$clientId',
            clientName: { $ifNull: ['$client.companyName', '$client.displayName', '$client.name', 'Unknown Client'] },
            filingType: '$filingType',
            taxYear: '$taxYear',
            dueDates: '$dueDates'
          }
        }
      ];

      const filings = await this.aggregate(pipeline);

      // Flatten and filter due dates
      const dueDateEntries = [];
      const dueDateTypes = [
        { key: 'formC', label: 'Form C', forTypes: ['Form C'] },
        { key: 'cp204Original', label: 'CP204 Original Estimate', forTypes: ['CP204'] },
        { key: 'cp204Revision6', label: 'CP204 6th Month Revision', forTypes: ['CP204'] },
        { key: 'cp204Revision9', label: 'CP204 9th Month Revision', forTypes: ['CP204'] },
        { key: 'cp204Revision11', label: 'CP204 11th Month Revision', forTypes: ['CP204'] }
      ];

      filings.forEach(filing => {
        if (!filing.dueDates) return;

        dueDateTypes.forEach(dueType => {
          const dueDate = filing.dueDates[dueType.key];
          if (!dueDate) return;

          const dueDateObj = new Date(dueDate);
          if (dueDateObj < today || dueDateObj > futureDate) return;

          // Only include relevant due dates for the filing type
          if (!dueType.forTypes.includes(filing.filingType)) return;

          const daysRemaining = Math.ceil((dueDateObj - today) / (1000 * 60 * 60 * 24));

          dueDateEntries.push({
            id: `${filing.taxFilingId}_${dueType.key}`,
            taxFilingId: filing.taxFilingId,
            clientId: filing.clientId,
            clientName: filing.clientName,
            filingType: filing.filingType,
            taxYear: filing.taxYear,
            dueType: dueType.key,
            dueTypeLabel: dueType.label,
            dueDate: dueDateObj,
            daysRemaining
          });
        });
      });

      // Sort by due date (closest first)
      dueDateEntries.sort((a, b) => a.dueDate - b.dueDate);
      return dueDateEntries;
    } catch (error) {
      throw new Error(`Failed to get due soon items: ${error.message}`);
    }
  }

  /**
   * Get due dates for a specific calendar month
   * @param {number} year - Year
   * @param {number} month - Month (1-12)
   * @returns {Promise<Array>} Array of due date items for the month
   */
  async getDueDatesByMonth(year, month) {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59, 999);

      const pipeline = [
        {
          $match: {
            $or: [
              { 'dueDates.formC': { $gte: startDate, $lte: endDate } },
              { 'dueDates.cp204Original': { $gte: startDate, $lte: endDate } },
              { 'dueDates.cp204Revision6': { $gte: startDate, $lte: endDate } },
              { 'dueDates.cp204Revision9': { $gte: startDate, $lte: endDate } },
              { 'dueDates.cp204Revision11': { $gte: startDate, $lte: endDate } }
            ]
          }
        },
        {
          $lookup: {
            from: 'clients',
            localField: 'clientId',
            foreignField: '_id',
            as: 'client'
          }
        },
        { $unwind: { path: '$client', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            taxFilingId: '$_id',
            clientId: '$clientId',
            clientName: { $ifNull: ['$client.companyName', '$client.displayName', '$client.name', 'Unknown Client'] },
            filingType: '$filingType',
            taxYear: '$taxYear',
            filingStatus: '$filingStatus',
            dueDates: '$dueDates'
          }
        }
      ];

      const filings = await this.aggregate(pipeline);

      // Flatten due dates
      const dueDateEntries = [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const dueDateTypes = [
        { key: 'formC', label: 'Form C', forTypes: ['Form C'], color: '#3B82F6' },
        { key: 'cp204Original', label: 'CP204 Original', forTypes: ['CP204'], color: '#10B981' },
        { key: 'cp204Revision6', label: 'CP204 6th Month', forTypes: ['CP204'], color: '#F59E0B' },
        { key: 'cp204Revision9', label: 'CP204 9th Month', forTypes: ['CP204'], color: '#F97316' },
        { key: 'cp204Revision11', label: 'CP204 11th Month', forTypes: ['CP204'], color: '#EF4444' }
      ];

      filings.forEach(filing => {
        if (!filing.dueDates) return;

        dueDateTypes.forEach(dueType => {
          const dueDate = filing.dueDates[dueType.key];
          if (!dueDate) return;

          const dueDateObj = new Date(dueDate);
          if (dueDateObj < startDate || dueDateObj > endDate) return;

          // Only include relevant due dates for the filing type
          if (!dueType.forTypes.includes(filing.filingType)) return;

          const daysRemaining = Math.ceil((dueDateObj - today) / (1000 * 60 * 60 * 24));

          dueDateEntries.push({
            id: `${filing.taxFilingId}_${dueType.key}`,
            taxFilingId: filing.taxFilingId,
            clientId: filing.clientId,
            clientName: filing.clientName,
            filingType: filing.filingType,
            filingStatus: filing.filingStatus,
            taxYear: filing.taxYear,
            dueType: dueType.key,
            dueTypeLabel: dueType.label,
            dueDate: dueDateObj,
            dateString: dueDateObj.toISOString().split('T')[0],
            daysRemaining,
            color: dueType.color
          });
        });
      });

      // Sort by due date
      dueDateEntries.sort((a, b) => a.dueDate - b.dueDate);
      return dueDateEntries;
    } catch (error) {
      throw new Error(`Failed to get due dates by month: ${error.message}`);
    }
  }

  /**
   * Update due dates for a tax filing
   * @param {string} filingId - Tax filing ID
   * @param {Object} dueDates - Due dates object
   * @param {Object} basisPeriod - Basis period object { start, end }
   * @returns {Promise<Object>} Updated tax filing
   */
  async updateDueDates(filingId, dueDates, basisPeriod = null) {
    try {
      const updateData = { dueDates };
      if (basisPeriod) {
        updateData.basisPeriod = basisPeriod;
      }
      return await this.update(filingId, updateData);
    } catch (error) {
      throw new Error(`Failed to update due dates: ${error.message}`);
    }
  }
}

module.exports = TaxFilingRepository;