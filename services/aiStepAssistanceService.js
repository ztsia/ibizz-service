const AiStepAssistanceRepository = require('../../repositories/AiStepAssistanceRepository');
const UserRepository = require('../repositories/UserRepository');
// const WorkflowInstanceRepository = require('../repositories/WorkflowInstanceRepository'); // Commented out - repository not found
// const WorkflowStepDefinitionRepository = require('../repositories/WorkflowStepDefinitionRepository'); // Commented out - repository not found
const AuditLogRepository = require('../repositories/AuditLogRepository');

/**
 * AI Step Assistance Service
 * Business logic for AI-powered step assistance operations
 */
class AiStepAssistanceService {
  constructor() {
    this.aiStepAssistanceRepository = new AiStepAssistanceRepository();
    this.userRepository = new UserRepository();
    // this.workflowInstanceRepository = new WorkflowInstanceRepository(); // Commented out - repository not found
    // this.workflowStepDefinitionRepository = new WorkflowStepDefinitionRepository(); // Commented out - repository not found
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all AI step assistances with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated assistances
   */
  async getAllAssistances(filters = {}, options = {}) {
    try {
      return await this.aiStepAssistanceRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'workflowId', select: 'workflowName workflowType status' },
          { path: 'stepId', select: 'stepName stepType order' },
          { path: 'requestedBy', select: 'firstName lastName email' },
          { path: 'processedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get AI step assistances: ${error.message}`);
    }
  }

  /**
   * Get AI step assistance by ID
   * @param {string} id - Assistance ID
   * @returns {Promise<Object|null>} Assistance or null
   */
  async getAssistanceById(id) {
    try {
      return await this.aiStepAssistanceRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'workflowId', select: 'workflowName workflowType status' },
          { path: 'stepId', select: 'stepName stepType order configuration' },
          { path: 'requestedBy', select: 'firstName lastName email' },
          { path: 'processedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get AI step assistance: ${error.message}`);
    }
  }

  /**
   * Create new AI step assistance
   * @param {Object} assistanceData - Assistance data
   * @returns {Promise<Object>} Created assistance
   */
  async createAssistance(assistanceData) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(assistanceData.userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Validate workflow exists if provided
      if (assistanceData.workflowId) {
        const workflow = await this.workflowInstanceRepository.findById(assistanceData.workflowId);
        if (!workflow) {
          throw new Error('Workflow not found');
        }
      }

      // Validate step exists if provided
      if (assistanceData.stepId) {
        const step = await this.workflowStepDefinitionRepository.findById(assistanceData.stepId);
        if (!step) {
          throw new Error('Workflow step not found');
        }
      }

      // Validate requester exists if provided
      if (assistanceData.requestedBy) {
        const requester = await this.userRepository.findById(assistanceData.requestedBy);
        if (!requester) {
          throw new Error('Requester not found');
        }
      }

      // Set default values
      const assistanceDefaults = {
        status: 'pending',
        priority: 'medium',
        confidence: 0,
        processingTime: 0,
        modelVersion: '1.0.0'
      };

      // Validate assistance data
      this.validateAssistanceData(assistanceData);

      // Generate assistance reference
      const reference = await this.generateAssistanceReference();

      const assistance = await this.aiStepAssistanceRepository.create({
        ...assistanceDefaults,
        ...assistanceData,
        reference
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'CREATE_AI_STEP_ASSISTANCE',
        resourceType: 'AiStepAssistance',
        resourceId: assistance._id,
        details: {
          assistanceType: assistanceData.assistanceType,
          userId: assistanceData.userId,
          workflowId: assistanceData.workflowId,
          stepId: assistanceData.stepId,
          reference
        },
        performedBy: assistanceData.requestedBy
      });

      // Auto-process if configured
      if (this.shouldAutoProcess(assistanceData.assistanceType)) {
        await this.processAssistance(assistance._id, assistanceData.requestedBy);
      }

      return assistance;
    } catch (error) {
      throw new Error(`Failed to create AI step assistance: ${error.message}`);
    }
  }

  /**
   * Update AI step assistance
   * @param {string} id - Assistance ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated assistance
   */
  async updateAssistance(id, updateData) {
    try {
      // Check if assistance exists
      const existingAssistance = await this.aiStepAssistanceRepository.findById(id);
      if (!existingAssistance) {
        throw new Error('AI step assistance not found');
      }

      // Check if assistance can be updated
      if (existingAssistance.status === 'completed' && updateData.query) {
        throw new Error('Cannot update query of completed assistance');
      }

      // Validate user exists if being updated
      if (updateData.userId) {
        const user = await this.userRepository.findById(updateData.userId);
        if (!user) {
          throw new Error('User not found');
        }
      }

      // Validate workflow exists if being updated
      if (updateData.workflowId) {
        const workflow = await this.workflowInstanceRepository.findById(updateData.workflowId);
        if (!workflow) {
          throw new Error('Workflow not found');
        }
      }

      // Validate step exists if being updated
      if (updateData.stepId) {
        const step = await this.workflowStepDefinitionRepository.findById(updateData.stepId);
        if (!step) {
          throw new Error('Workflow step not found');
        }
      }

      // Validate updater exists if provided
      if (updateData.updatedBy) {
        const updater = await this.userRepository.findById(updateData.updatedBy);
        if (!updater) {
          throw new Error('Updater not found');
        }
      }

      // Validate assistance data if being updated
      if (updateData.query || updateData.assistanceType || updateData.context) {
        const mergedData = {
          ...existingAssistance.toObject(),
          ...updateData
        };
        this.validateAssistanceData(mergedData);
      }

      const updatedAssistance = await this.aiStepAssistanceRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'UPDATE_AI_STEP_ASSISTANCE',
        resourceType: 'AiStepAssistance',
        resourceId: id,
        details: {
          updatedFields: Object.keys(updateData),
          reference: existingAssistance.reference
        },
        performedBy: updateData.updatedBy
      });

      return updatedAssistance;
    } catch (error) {
      throw new Error(`Failed to update AI step assistance: ${error.message}`);
    }
  }

  /**
   * Delete AI step assistance
   * @param {string} id - Assistance ID
   * @returns {Promise<Object|null>} Deleted assistance
   */
  async deleteAssistance(id) {
    try {
      // Check if assistance can be deleted
      const assistance = await this.aiStepAssistanceRepository.findById(id);
      if (!assistance) {
        throw new Error('AI step assistance not found');
      }

      if (assistance.status === 'processing') {
        throw new Error('Cannot delete assistance that is currently being processed');
      }

      const deletedAssistance = await this.aiStepAssistanceRepository.delete(id);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'DELETE_AI_STEP_ASSISTANCE',
        resourceType: 'AiStepAssistance',
        resourceId: id,
        details: {
          assistanceType: assistance.assistanceType,
          reference: assistance.reference
        }
      });

      return deletedAssistance;
    } catch (error) {
      throw new Error(`Failed to delete AI step assistance: ${error.message}`);
    }
  }

  /**
   * Get assistances by user
   * @param {string} userId - User ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated assistances
   */
  async getAssistancesByUser(userId, filters = {}, options = {}) {
    try {
      // Validate user exists
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const combinedFilters = { userId, ...filters };
      return await this.aiStepAssistanceRepository.paginate(combinedFilters, {
        ...options,
        populate: [
          { path: 'workflowId', select: 'workflowName workflowType' },
          { path: 'stepId', select: 'stepName stepType' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get user assistances: ${error.message}`);
    }
  }

  /**
   * Get assistances by workflow
   * @param {string} workflowId - Workflow ID
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated assistances
   */
  async getAssistancesByWorkflow(workflowId, filters = {}, options = {}) {
    try {
      // Validate workflow exists
      const workflow = await this.workflowInstanceRepository.findById(workflowId);
      if (!workflow) {
        throw new Error('Workflow not found');
      }

      const combinedFilters = { workflowId, ...filters };
      return await this.aiStepAssistanceRepository.paginate(combinedFilters, {
        ...options,
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'stepId', select: 'stepName stepType' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get workflow assistances: ${error.message}`);
    }
  }

  /**
   * Request AI assistance
   * @param {string} id - Assistance ID
   * @param {string} query - Assistance query
   * @param {Object} context - Additional context
   * @param {string} requestedBy - User ID who requested
   * @returns {Promise<Object|null>} Updated assistance
   */
  async requestAssistance(id, query, context, requestedBy) {
    try {
      const assistance = await this.aiStepAssistanceRepository.findById(id);
      if (!assistance) {
        throw new Error('AI step assistance not found');
      }

      if (assistance.status === 'processing') {
        throw new Error('Assistance is already being processed');
      }

      // Update assistance with new query and context
      const updateData = {
        query,
        context: { ...assistance.context, ...context },
        status: 'pending',
        requestedAt: new Date(),
        requestedBy
      };

      const updatedAssistance = await this.aiStepAssistanceRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'REQUEST_AI_ASSISTANCE',
        resourceType: 'AiStepAssistance',
        resourceId: id,
        details: {
          query,
          reference: assistance.reference
        },
        performedBy: requestedBy
      });

      // Process the assistance
      await this.processAssistance(id, requestedBy);

      return updatedAssistance;
    } catch (error) {
      throw new Error(`Failed to request AI assistance: ${error.message}`);
    }
  }

  /**
   * Get AI suggestions
   * @param {string} stepType - Step type
   * @param {Object} currentData - Current step data
   * @param {Object} context - Additional context
   * @param {string} requestedBy - User ID who requested
   * @returns {Promise<Object>} AI suggestions
   */
  async getAISuggestions(stepType, currentData, context, requestedBy) {
    try {
      const startTime = Date.now();
      
      // Generate suggestions based on step type
      const suggestions = await this.generateSuggestions(stepType, currentData, context);
      
      const processingTime = Date.now() - startTime;
      
      // Create assistance record for tracking
      const assistanceData = {
        assistanceType: 'suggestion',
        userId: requestedBy,
        query: `Generate suggestions for ${stepType}`,
        context: { stepType, currentData, ...context },
        response: suggestions,
        status: 'completed',
        confidence: suggestions.confidence || 0.8,
        processingTime,
        requestedBy
      };

      const assistance = await this.createAssistance(assistanceData);

      return {
        assistanceId: assistance._id,
        suggestions: suggestions.items,
        confidence: suggestions.confidence,
        processingTime,
        metadata: suggestions.metadata
      };
    } catch (error) {
      throw new Error(`Failed to get AI suggestions: ${error.message}`);
    }
  }

  /**
   * Validate data with AI
   * @param {Object} data - Data to validate
   * @param {string} validationType - Type of validation
   * @param {Array} rules - Validation rules
   * @param {string} requestedBy - User ID who requested
   * @returns {Promise<Object>} Validation result
   */
  async validateWithAI(data, validationType, rules, requestedBy) {
    try {
      const startTime = Date.now();
      
      // Perform AI validation
      const validation = await this.performAIValidation(data, validationType, rules);
      
      const processingTime = Date.now() - startTime;
      
      // Create assistance record for tracking
      const assistanceData = {
        assistanceType: 'validation',
        userId: requestedBy,
        query: `Validate ${validationType} data`,
        context: { validationType, rules, dataKeys: Object.keys(data) },
        response: validation,
        status: 'completed',
        confidence: validation.confidence || 0.9,
        processingTime,
        requestedBy
      };

      const assistance = await this.createAssistance(assistanceData);

      return {
        assistanceId: assistance._id,
        isValid: validation.isValid,
        errors: validation.errors,
        warnings: validation.warnings,
        suggestions: validation.suggestions,
        confidence: validation.confidence,
        processingTime
      };
    } catch (error) {
      throw new Error(`Failed to validate with AI: ${error.message}`);
    }
  }

  /**
   * Generate AI recommendations
   * @param {string} workflowId - Workflow ID
   * @param {string} stepId - Step ID
   * @param {Object} userProfile - User profile data
   * @param {Object} historicalData - Historical data
   * @param {string} requestedBy - User ID who requested
   * @returns {Promise<Object>} AI recommendations
   */
  async generateRecommendations(workflowId, stepId, userProfile, historicalData, requestedBy) {
    try {
      const startTime = Date.now();
      
      // Get workflow and step context
      const workflow = await this.workflowInstanceRepository.findById(workflowId);
      const step = stepId ? await this.workflowStepDefinitionRepository.findById(stepId) : null;
      
      // Generate recommendations
      const recommendations = await this.generateAIRecommendations(
        workflow,
        step,
        userProfile,
        historicalData
      );
      
      const processingTime = Date.now() - startTime;
      
      // Create assistance record for tracking
      const assistanceData = {
        assistanceType: 'recommendation',
        userId: requestedBy,
        workflowId,
        stepId,
        query: 'Generate workflow recommendations',
        context: { userProfile, historicalDataKeys: Object.keys(historicalData || {}) },
        response: recommendations,
        status: 'completed',
        confidence: recommendations.confidence || 0.85,
        processingTime,
        requestedBy
      };

      const assistance = await this.createAssistance(assistanceData);

      return {
        assistanceId: assistance._id,
        recommendations: recommendations.items,
        priority: recommendations.priority,
        confidence: recommendations.confidence,
        processingTime,
        reasoning: recommendations.reasoning
      };
    } catch (error) {
      throw new Error(`Failed to generate AI recommendations: ${error.message}`);
    }
  }

  /**
   * Process AI assistance
   * @param {string} id - Assistance ID
   * @param {string} processedBy - User ID who processed
   * @returns {Promise<Object|null>} Updated assistance
   */
  async processAssistance(id, processedBy) {
    try {
      const assistance = await this.aiStepAssistanceRepository.findById(id, {
        populate: [
          { path: 'userId', select: 'firstName lastName email' },
          { path: 'workflowId', select: 'workflowName workflowType' },
          { path: 'stepId', select: 'stepName stepType configuration' }
        ]
      });
      
      if (!assistance) {
        throw new Error('AI step assistance not found');
      }

      if (assistance.status === 'completed') {
        return assistance; // Already processed
      }

      if (assistance.status === 'processing') {
        throw new Error('Assistance is already being processed');
      }

      // Update status to processing
      await this.aiStepAssistanceRepository.update(id, {
        status: 'processing',
        processingStartedAt: new Date(),
        processedBy
      });

      try {
        const startTime = Date.now();
        
        // Process based on assistance type
        const response = await this.processAssistanceByType(assistance);
        
        const processingTime = Date.now() - startTime;
        
        // Update assistance with results
        const updateData = {
          status: 'completed',
          response,
          confidence: response.confidence || 0.8,
          processingTime,
          completedAt: new Date()
        };

        const updatedAssistance = await this.aiStepAssistanceRepository.update(id, updateData);

        // Create audit log
        await this.auditLogRepository.create({
          action: 'PROCESS_AI_ASSISTANCE',
          resourceType: 'AiStepAssistance',
          resourceId: id,
          details: {
            assistanceType: assistance.assistanceType,
            processingTime,
            confidence: response.confidence,
            reference: assistance.reference
          },
          performedBy: processedBy
        });

        return updatedAssistance;
      } catch (processingError) {
        // Update status to failed if processing fails
        await this.aiStepAssistanceRepository.update(id, {
          status: 'failed',
          errorMessage: processingError.message,
          failedAt: new Date()
        });
        
        throw processingError;
      }
    } catch (error) {
      throw new Error(`Failed to process AI assistance: ${error.message}`);
    }
  }

  /**
   * Rate AI assistance
   * @param {string} id - Assistance ID
   * @param {number} rating - Rating (1-5)
   * @param {string} feedback - Optional feedback
   * @param {string} ratedBy - User ID who rated
   * @returns {Promise<Object|null>} Updated assistance
   */
  async rateAssistance(id, rating, feedback, ratedBy) {
    try {
      const assistance = await this.aiStepAssistanceRepository.findById(id);
      if (!assistance) {
        throw new Error('AI step assistance not found');
      }

      if (assistance.status !== 'completed') {
        throw new Error('Only completed assistances can be rated');
      }

      const updateData = {
        rating,
        feedback,
        ratedAt: new Date(),
        ratedBy
      };

      const updatedAssistance = await this.aiStepAssistanceRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'RATE_AI_ASSISTANCE',
        resourceType: 'AiStepAssistance',
        resourceId: id,
        details: {
          rating,
          hasFeedback: !!feedback,
          reference: assistance.reference
        },
        performedBy: ratedBy
      });

      return updatedAssistance;
    } catch (error) {
      throw new Error(`Failed to rate AI assistance: ${error.message}`);
    }
  }

  /**
   * Get AI assistance statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field (hour, day, week, month)
   * @returns {Promise<Object>} Statistics
   */
  async getAssistanceStats(filters = {}, groupBy = 'day') {
    try {
      // Status distribution
      const statusPipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgProcessingTime: { $avg: '$processingTime' },
            avgConfidence: { $avg: '$confidence' }
          }
        }
      ];

      const statusStats = await this.aiStepAssistanceRepository.aggregate(statusPipeline);

      // Assistance type distribution
      const typePipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$assistanceType',
            count: { $sum: 1 },
            avgRating: { $avg: '$rating' },
            successRate: {
              $avg: {
                $cond: [{ $eq: ['$status', 'completed'] }, 1, 0]
              }
            }
          }
        }
      ];

      const typeStats = await this.aiStepAssistanceRepository.aggregate(typePipeline);

      // Time-based statistics
      const timeGrouping = this.getTimeGrouping(groupBy);
      const timePipeline = [
        { $match: filters },
        {
          $group: {
            _id: timeGrouping,
            count: { $sum: 1 },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            failedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
            },
            avgProcessingTime: { $avg: '$processingTime' },
            avgConfidence: { $avg: '$confidence' },
            avgRating: { $avg: '$rating' }
          }
        },
        { $sort: { '_id': 1 } }
      ];

      const timeStats = await this.aiStepAssistanceRepository.aggregate(timePipeline);

      // Calculate success rates
      const enhancedTimeStats = timeStats.map(stat => ({
        ...stat,
        successRate: stat.count > 0 ? (stat.completedCount / stat.count) * 100 : 0
      }));

      return {
        statusStats,
        typeStats,
        timeStats: enhancedTimeStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get assistance statistics: ${error.message}`);
    }
  }

  /**
   * Get AI model performance
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Object>} Model performance metrics
   */
  async getModelPerformance(filters = {}) {
    try {
      const pipeline = [
        { $match: { ...filters, status: 'completed' } },
        {
          $group: {
            _id: '$assistanceType',
            totalRequests: { $sum: 1 },
            avgProcessingTime: { $avg: '$processingTime' },
            avgConfidence: { $avg: '$confidence' },
            avgRating: { $avg: '$rating' },
            ratedCount: {
              $sum: { $cond: [{ $ne: ['$rating', null] }, 1, 0] }
            },
            highConfidenceCount: {
              $sum: { $cond: [{ $gte: ['$confidence', 0.8] }, 1, 0] }
            },
            highRatingCount: {
              $sum: { $cond: [{ $gte: ['$rating', 4] }, 1, 0] }
            }
          }
        },
        {
          $addFields: {
            ratingCoverage: {
              $cond: [
                { $gt: ['$totalRequests', 0] },
                { $divide: ['$ratedCount', '$totalRequests'] },
                0
              ]
            },
            highConfidenceRate: {
              $cond: [
                { $gt: ['$totalRequests', 0] },
                { $divide: ['$highConfidenceCount', '$totalRequests'] },
                0
              ]
            },
            highRatingRate: {
              $cond: [
                { $gt: ['$ratedCount', 0] },
                { $divide: ['$highRatingCount', '$ratedCount'] },
                0
              ]
            }
          }
        }
      ];

      const performanceStats = await this.aiStepAssistanceRepository.aggregate(pipeline);

      // Overall performance metrics
      const overallPipeline = [
        { $match: { ...filters, status: 'completed' } },
        {
          $group: {
            _id: null,
            totalRequests: { $sum: 1 },
            avgProcessingTime: { $avg: '$processingTime' },
            avgConfidence: { $avg: '$confidence' },
            avgRating: { $avg: '$rating' },
            uniqueUsers: { $addToSet: '$userId' },
            uniqueWorkflows: { $addToSet: '$workflowId' }
          }
        },
        {
          $addFields: {
            uniqueUserCount: { $size: '$uniqueUsers' },
            uniqueWorkflowCount: { $size: '$uniqueWorkflows' }
          }
        }
      ];

      const overallStats = await this.aiStepAssistanceRepository.aggregate(overallPipeline);

      return {
        performanceByType: performanceStats,
        overall: overallStats[0] || {
          totalRequests: 0,
          avgProcessingTime: 0,
          avgConfidence: 0,
          avgRating: 0,
          uniqueUserCount: 0,
          uniqueWorkflowCount: 0
        }
      };
    } catch (error) {
      throw new Error(`Failed to get model performance: ${error.message}`);
    }
  }

  /**
   * Train AI model
   * @param {string} modelType - Model type to train
   * @param {Array} trainingData - Training data
   * @param {Object} parameters - Training parameters
   * @param {string} trainedBy - User ID who initiated training
   * @returns {Promise<Object>} Training result
   */
  async trainModel(modelType, trainingData, parameters, trainedBy) {
    try {
      // Validate training data
      if (!Array.isArray(trainingData) || trainingData.length === 0) {
        throw new Error('Training data must be a non-empty array');
      }

      // Here you would integrate with ML training pipeline
      // For now, we'll simulate the training process
      const trainingResult = await this.simulateModelTraining(modelType, trainingData, parameters);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'TRAIN_AI_MODEL',
        resourceType: 'AiModel',
        details: {
          modelType,
          trainingDataSize: trainingData.length,
          parameters,
          trainingResult
        },
        performedBy: trainedBy
      });

      return trainingResult;
    } catch (error) {
      throw new Error(`Failed to train AI model: ${error.message}`);
    }
  }

  /**
   * Generate assistance reference
   * @returns {Promise<string>} Reference number
   */
  async generateAssistanceReference() {
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `AI${timestamp}${random}`;
  }

  /**
   * Validate assistance data
   * @param {Object} assistanceData - Assistance data to validate
   */
  validateAssistanceData(assistanceData) {
    if (!assistanceData.assistanceType) {
      throw new Error('Assistance type is required');
    }

    const validTypes = ['suggestion', 'validation', 'recommendation', 'completion', 'explanation'];
    if (!validTypes.includes(assistanceData.assistanceType)) {
      throw new Error('Invalid assistance type');
    }

    if (!assistanceData.query) {
      throw new Error('Query is required');
    }

    const validPriorities = ['low', 'medium', 'high', 'urgent'];
    if (assistanceData.priority && !validPriorities.includes(assistanceData.priority)) {
      throw new Error('Invalid priority level');
    }
  }

  /**
   * Check if assistance should be auto-processed
   * @param {string} assistanceType - Assistance type
   * @returns {boolean} Should auto-process
   */
  shouldAutoProcess(assistanceType) {
    // Auto-process certain types of assistance
    const autoProcessTypes = ['suggestion', 'validation'];
    return autoProcessTypes.includes(assistanceType);
  }

  /**
   * Process assistance by type
   * @param {Object} assistance - Assistance object
   * @returns {Promise<Object>} Processing result
   */
  async processAssistanceByType(assistance) {
    try {
      switch (assistance.assistanceType) {
        case 'suggestion':
          return await this.processSuggestionAssistance(assistance);
        case 'validation':
          return await this.processValidationAssistance(assistance);
        case 'recommendation':
          return await this.processRecommendationAssistance(assistance);
        case 'completion':
          return await this.processCompletionAssistance(assistance);
        case 'explanation':
          return await this.processExplanationAssistance(assistance);
        default:
          throw new Error(`Unsupported assistance type: ${assistance.assistanceType}`);
      }
    } catch (error) {
      throw new Error(`Failed to process assistance by type: ${error.message}`);
    }
  }

  /**
   * Process suggestion assistance
   * @param {Object} assistance - Assistance object
   * @returns {Promise<Object>} Suggestion result
   */
  async processSuggestionAssistance(assistance) {
    // Simulate AI suggestion processing
    const suggestions = await this.generateSuggestions(
      assistance.stepId?.stepType || 'general',
      assistance.context?.currentData || {},
      assistance.context || {}
    );

    return {
      type: 'suggestion',
      suggestions: suggestions.items,
      confidence: suggestions.confidence,
      reasoning: suggestions.reasoning,
      metadata: suggestions.metadata
    };
  }

  /**
   * Process validation assistance
   * @param {Object} assistance - Assistance object
   * @returns {Promise<Object>} Validation result
   */
  async processValidationAssistance(assistance) {
    // Simulate AI validation processing
    const validation = await this.performAIValidation(
      assistance.context?.data || {},
      assistance.context?.validationType || 'general',
      assistance.context?.rules || []
    );

    return {
      type: 'validation',
      isValid: validation.isValid,
      errors: validation.errors,
      warnings: validation.warnings,
      suggestions: validation.suggestions,
      confidence: validation.confidence
    };
  }

  /**
   * Process recommendation assistance
   * @param {Object} assistance - Assistance object
   * @returns {Promise<Object>} Recommendation result
   */
  async processRecommendationAssistance(assistance) {
    // Simulate AI recommendation processing
    const recommendations = await this.generateAIRecommendations(
      assistance.workflowId,
      assistance.stepId,
      assistance.context?.userProfile || {},
      assistance.context?.historicalData || {}
    );

    return {
      type: 'recommendation',
      recommendations: recommendations.items,
      priority: recommendations.priority,
      confidence: recommendations.confidence,
      reasoning: recommendations.reasoning
    };
  }

  /**
   * Process completion assistance
   * @param {Object} assistance - Assistance object
   * @returns {Promise<Object>} Completion result
   */
  async processCompletionAssistance(assistance) {
    // Simulate AI completion processing
    await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate processing time

    return {
      type: 'completion',
      completion: `Based on your query "${assistance.query}", here is the completed content...`,
      confidence: 0.85,
      alternatives: [
        'Alternative completion 1',
        'Alternative completion 2'
      ]
    };
  }

  /**
   * Process explanation assistance
   * @param {Object} assistance - Assistance object
   * @returns {Promise<Object>} Explanation result
   */
  async processExplanationAssistance(assistance) {
    // Simulate AI explanation processing
    await new Promise(resolve => setTimeout(resolve, 800)); // Simulate processing time

    return {
      type: 'explanation',
      explanation: `Here's an explanation for "${assistance.query}"...`,
      confidence: 0.9,
      relatedTopics: [
        'Related topic 1',
        'Related topic 2'
      ],
      sources: [
        'Source 1',
        'Source 2'
      ]
    };
  }

  /**
   * Generate suggestions
   * @param {string} stepType - Step type
   * @param {Object} currentData - Current data
   * @param {Object} context - Context
   * @returns {Promise<Object>} Suggestions
   */
  async generateSuggestions(stepType, currentData, context) {
    // Simulate AI suggestion generation
    await new Promise(resolve => setTimeout(resolve, 500)); // Simulate processing time

    const suggestions = {
      items: [
        {
          id: 1,
          title: `Suggestion 1 for ${stepType}`,
          description: 'This is a helpful suggestion based on your current data.',
          confidence: 0.9,
          priority: 'high'
        },
        {
          id: 2,
          title: `Suggestion 2 for ${stepType}`,
          description: 'Another useful suggestion to consider.',
          confidence: 0.8,
          priority: 'medium'
        }
      ],
      confidence: 0.85,
      reasoning: 'Suggestions generated based on step type and current context.',
      metadata: {
        stepType,
        dataKeys: Object.keys(currentData),
        contextKeys: Object.keys(context)
      }
    };

    return suggestions;
  }

  /**
   * Perform AI validation
   * @param {Object} data - Data to validate
   * @param {string} validationType - Validation type
   * @param {Array} rules - Validation rules
   * @returns {Promise<Object>} Validation result
   */
  async performAIValidation(data, validationType, rules) {
    // Simulate AI validation
    await new Promise(resolve => setTimeout(resolve, 300)); // Simulate processing time

    const validation = {
      isValid: Math.random() > 0.3, // 70% chance of being valid
      errors: [],
      warnings: [],
      suggestions: [],
      confidence: 0.9
    };

    // Add some sample validation results
    if (!validation.isValid) {
      validation.errors.push({
        field: 'sampleField',
        message: 'This field requires attention',
        severity: 'error'
      });
    }

    if (Math.random() > 0.5) {
      validation.warnings.push({
        field: 'anotherField',
        message: 'Consider reviewing this value',
        severity: 'warning'
      });
    }

    validation.suggestions.push({
      field: 'improvementField',
      message: 'This could be optimized',
      suggestion: 'Try using a different approach'
    });

    return validation;
  }

  /**
   * Generate AI recommendations
   * @param {Object} workflow - Workflow object
   * @param {Object} step - Step object
   * @param {Object} userProfile - User profile
   * @param {Object} historicalData - Historical data
   * @returns {Promise<Object>} Recommendations
   */
  async generateAIRecommendations(workflow, step, userProfile, historicalData) {
    // Simulate AI recommendation generation
    await new Promise(resolve => setTimeout(resolve, 700)); // Simulate processing time

    const recommendations = {
      items: [
        {
          id: 1,
          title: 'Optimize workflow efficiency',
          description: 'Based on your usage patterns, consider streamlining this process.',
          impact: 'high',
          effort: 'medium',
          confidence: 0.9
        },
        {
          id: 2,
          title: 'Improve data accuracy',
          description: 'Historical data suggests potential improvements in this area.',
          impact: 'medium',
          effort: 'low',
          confidence: 0.8
        }
      ],
      priority: 'high',
      confidence: 0.85,
      reasoning: 'Recommendations based on workflow analysis and user behavior patterns.'
    };

    return recommendations;
  }

  /**
   * Simulate model training
   * @param {string} modelType - Model type
   * @param {Array} trainingData - Training data
   * @param {Object} parameters - Training parameters
   * @returns {Promise<Object>} Training result
   */
  async simulateModelTraining(modelType, trainingData, parameters) {
    // Simulate training time based on data size
    const trainingTime = Math.min(trainingData.length * 10, 5000);
    await new Promise(resolve => setTimeout(resolve, trainingTime));

    return {
      modelType,
      trainingDataSize: trainingData.length,
      trainingTime,
      accuracy: 0.85 + Math.random() * 0.1, // 85-95% accuracy
      loss: Math.random() * 0.1, // 0-10% loss
      epochs: parameters?.epochs || 10,
      modelVersion: `${modelType}_v${Date.now()}`,
      status: 'completed',
      metrics: {
        precision: 0.88 + Math.random() * 0.1,
        recall: 0.86 + Math.random() * 0.1,
        f1Score: 0.87 + Math.random() * 0.1
      }
    };
  }

  /**
   * Get time grouping for aggregation
   * @param {string} groupBy - Group by period
   * @returns {Object} MongoDB grouping expression
   */
  getTimeGrouping(groupBy) {
    switch (groupBy) {
      case 'hour':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
          hour: { $hour: '$createdAt' }
        };
      case 'day':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
      case 'week':
        return {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' }
        };
      case 'month':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        };
      default:
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
    }
  }
}

module.exports = AiStepAssistanceService;