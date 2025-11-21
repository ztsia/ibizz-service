const WorkflowStepDefinitionRepository = require('../repositories/WorkflowStepDefinitionRepository');
const UserRepository = require('../repositories/UserRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');

/**
 * Workflow Step Definition Service
 * Business logic for workflow step definition operations
 */
class WorkflowStepDefinitionService {
  constructor() {
    this.workflowStepDefinitionRepository = new WorkflowStepDefinitionRepository();
    this.userRepository = new UserRepository();
    this.auditLogRepository = new AuditLogRepository();
  }

  /**
   * Get all workflow step definitions with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated step definitions
   */
  async getAllStepDefinitions(filters = {}, options = {}) {
    try {
      return await this.workflowStepDefinitionRepository.paginate(filters, {
        ...options,
        populate: [
          { path: 'createdBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get workflow step definitions: ${error.message}`);
    }
  }

  /**
   * Get workflow step definition by ID
   * @param {string} id - Step definition ID
   * @returns {Promise<Object|null>} Step definition or null
   */
  async getStepDefinitionById(id) {
    try {
      return await this.workflowStepDefinitionRepository.findById(id, {
        populate: [
          { path: 'createdBy', select: 'firstName lastName email' },
          { path: 'updatedBy', select: 'firstName lastName email' }
        ]
      });
    } catch (error) {
      throw new Error(`Failed to get workflow step definition: ${error.message}`);
    }
  }

  /**
   * Create new workflow step definition
   * @param {Object} stepDefinitionData - Step definition data
   * @returns {Promise<Object>} Created step definition
   */
  async createStepDefinition(stepDefinitionData) {
    try {
      // Validate creator exists
      if (stepDefinitionData.createdBy) {
        const creator = await this.userRepository.findById(stepDefinitionData.createdBy);
        if (!creator) {
          throw new Error('Creator not found');
        }
      }

      // Check for duplicate step name in the same workflow type
      const existingStep = await this.workflowStepDefinitionRepository.findOne({
        stepName: stepDefinitionData.stepName,
        workflowType: stepDefinitionData.workflowType
      });

      if (existingStep) {
        throw new Error(`Step with name '${stepDefinitionData.stepName}' already exists in ${stepDefinitionData.workflowType} workflow`);
      }

      // Validate order uniqueness within workflow type
      const existingOrder = await this.workflowStepDefinitionRepository.findOne({
        workflowType: stepDefinitionData.workflowType,
        order: stepDefinitionData.order
      });

      if (existingOrder) {
        // Auto-adjust order if conflict exists
        stepDefinitionData.order = await this.getNextAvailableOrder(stepDefinitionData.workflowType);
      }

      // Set default values
      const stepDefaults = {
        isActive: true,
        version: '1.0.0',
        estimatedDuration: 0,
        isOptional: false,
        canSkip: false
      };

      // Validate step definition structure
      this.validateStepDefinitionStructure(stepDefinitionData);

      const stepDefinition = await this.workflowStepDefinitionRepository.create({
        ...stepDefaults,
        ...stepDefinitionData
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: 'CREATE_WORKFLOW_STEP_DEFINITION',
        resourceType: 'WorkflowStepDefinition',
        resourceId: stepDefinition._id,
        details: {
          stepName: stepDefinitionData.stepName,
          workflowType: stepDefinitionData.workflowType,
          stepType: stepDefinitionData.stepType,
          order: stepDefinitionData.order
        },
        performedBy: stepDefinitionData.createdBy
      });

      return stepDefinition;
    } catch (error) {
      throw new Error(`Failed to create workflow step definition: ${error.message}`);
    }
  }

  /**
   * Update workflow step definition
   * @param {string} id - Step definition ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object|null>} Updated step definition
   */
  async updateStepDefinition(id, updateData) {
    try {
      // Check if step definition exists
      const existingStepDefinition = await this.workflowStepDefinitionRepository.findById(id);
      if (!existingStepDefinition) {
        throw new Error('Workflow step definition not found');
      }

      // Validate updater exists if provided
      if (updateData.updatedBy) {
        const updater = await this.userRepository.findById(updateData.updatedBy);
        if (!updater) {
          throw new Error('Updater not found');
        }
      }

      // Check for duplicate step name if being updated
      if (updateData.stepName && updateData.stepName !== existingStepDefinition.stepName) {
        const workflowType = updateData.workflowType || existingStepDefinition.workflowType;
        const existingStep = await this.workflowStepDefinitionRepository.findOne({
          stepName: updateData.stepName,
          workflowType,
          _id: { $ne: id }
        });

        if (existingStep) {
          throw new Error(`Step with name '${updateData.stepName}' already exists in ${workflowType} workflow`);
        }
      }

      // Validate order uniqueness if being updated
      if (updateData.order && updateData.order !== existingStepDefinition.order) {
        const workflowType = updateData.workflowType || existingStepDefinition.workflowType;
        const existingOrder = await this.workflowStepDefinitionRepository.findOne({
          workflowType,
          order: updateData.order,
          _id: { $ne: id }
        });

        if (existingOrder) {
          throw new Error(`Order ${updateData.order} is already taken in ${workflowType} workflow`);
        }
      }

      // Validate step definition structure if configuration is being updated
      if (updateData.configuration || updateData.conditions || updateData.actions) {
        const mergedData = {
          ...existingStepDefinition.toObject(),
          ...updateData
        };
        this.validateStepDefinitionStructure(mergedData);
      }

      // Increment version if significant changes
      if (this.isSignificantChange(updateData)) {
        updateData.version = this.incrementVersion(existingStepDefinition.version);
      }

      const updatedStepDefinition = await this.workflowStepDefinitionRepository.update(id, updateData);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'UPDATE_WORKFLOW_STEP_DEFINITION',
        resourceType: 'WorkflowStepDefinition',
        resourceId: id,
        details: {
          updatedFields: Object.keys(updateData),
          stepName: existingStepDefinition.stepName,
          workflowType: existingStepDefinition.workflowType
        },
        performedBy: updateData.updatedBy
      });

      return updatedStepDefinition;
    } catch (error) {
      throw new Error(`Failed to update workflow step definition: ${error.message}`);
    }
  }

  /**
   * Delete workflow step definition
   * @param {string} id - Step definition ID
   * @returns {Promise<Object|null>} Deleted step definition
   */
  async deleteStepDefinition(id) {
    try {
      // Check if step definition can be deleted
      const stepDefinition = await this.workflowStepDefinitionRepository.findById(id);
      if (!stepDefinition) {
        throw new Error('Workflow step definition not found');
      }

      // Check if step definition is being used in active workflows
      const isInUse = await this.isStepDefinitionInUse(id);
      if (isInUse) {
        throw new Error('Cannot delete step definition that is currently in use by active workflows');
      }

      const deletedStepDefinition = await this.workflowStepDefinitionRepository.delete(id);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'DELETE_WORKFLOW_STEP_DEFINITION',
        resourceType: 'WorkflowStepDefinition',
        resourceId: id,
        details: {
          stepName: stepDefinition.stepName,
          workflowType: stepDefinition.workflowType,
          stepType: stepDefinition.stepType
        }
      });

      return deletedStepDefinition;
    } catch (error) {
      throw new Error(`Failed to delete workflow step definition: ${error.message}`);
    }
  }

  /**
   * Get step definitions by workflow type
   * @param {string} workflowType - Workflow type
   * @param {Object} filters - Additional filters
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Paginated step definitions
   */
  async getStepDefinitionsByWorkflowType(workflowType, filters = {}, options = {}) {
    try {
      const combinedFilters = { workflowType, ...filters };
      return await this.workflowStepDefinitionRepository.paginate(combinedFilters, {
        ...options,
        populate: [{ path: 'createdBy', select: 'firstName lastName' }]
      });
    } catch (error) {
      throw new Error(`Failed to get step definitions by workflow type: ${error.message}`);
    }
  }

  /**
   * Reorder workflow step definitions
   * @param {Array} stepDefinitions - Array of step definitions with new orders
   * @param {string} updatedBy - User ID who performed the reorder
   * @returns {Promise<Array>} Updated step definitions
   */
  async reorderStepDefinitions(stepDefinitions, updatedBy) {
    try {
      const updatedSteps = [];
      
      for (const stepData of stepDefinitions) {
        const { id, order } = stepData;
        
        const updatedStep = await this.workflowStepDefinitionRepository.update(id, {
          order,
          updatedBy
        });
        
        if (updatedStep) {
          updatedSteps.push(updatedStep);
        }
      }

      // Create audit log
      await this.auditLogRepository.create({
        action: 'REORDER_WORKFLOW_STEP_DEFINITIONS',
        resourceType: 'WorkflowStepDefinition',
        details: {
          reorderedSteps: stepDefinitions.length,
          stepIds: stepDefinitions.map(s => s.id)
        },
        performedBy: updatedBy
      });

      return updatedSteps;
    } catch (error) {
      throw new Error(`Failed to reorder workflow step definitions: ${error.message}`);
    }
  }

  /**
   * Clone workflow step definition
   * @param {string} id - Step definition ID to clone
   * @param {string} newName - New name for cloned step
   * @param {string} newWorkflowType - New workflow type (optional)
   * @param {string} createdBy - User ID who performed the clone
   * @returns {Promise<Object|null>} Cloned step definition
   */
  async cloneStepDefinition(id, newName, newWorkflowType, createdBy) {
    try {
      const originalStep = await this.workflowStepDefinitionRepository.findById(id);
      if (!originalStep) {
        throw new Error('Original workflow step definition not found');
      }

      const workflowType = newWorkflowType || originalStep.workflowType;
      
      // Check for duplicate name in target workflow type
      const existingStep = await this.workflowStepDefinitionRepository.findOne({
        stepName: newName,
        workflowType
      });

      if (existingStep) {
        throw new Error(`Step with name '${newName}' already exists in ${workflowType} workflow`);
      }

      // Get next available order for the target workflow type
      const nextOrder = await this.getNextAvailableOrder(workflowType);

      // Create cloned step definition
      const clonedData = {
        stepName: newName,
        workflowType,
        stepType: originalStep.stepType,
        description: `${originalStep.description} (Cloned)`,
        order: nextOrder,
        configuration: originalStep.configuration,
        conditions: originalStep.conditions,
        actions: originalStep.actions,
        estimatedDuration: originalStep.estimatedDuration,
        isOptional: originalStep.isOptional,
        canSkip: originalStep.canSkip,
        isActive: true,
        version: '1.0.0',
        createdBy
      };

      const clonedStepDefinition = await this.workflowStepDefinitionRepository.create(clonedData);

      // Create audit log
      await this.auditLogRepository.create({
        action: 'CLONE_WORKFLOW_STEP_DEFINITION',
        resourceType: 'WorkflowStepDefinition',
        resourceId: clonedStepDefinition._id,
        details: {
          originalStepId: id,
          originalStepName: originalStep.stepName,
          newStepName: newName,
          newWorkflowType: workflowType
        },
        performedBy: createdBy
      });

      return clonedStepDefinition;
    } catch (error) {
      throw new Error(`Failed to clone workflow step definition: ${error.message}`);
    }
  }

  /**
   * Toggle step definition status (active/inactive)
   * @param {string} id - Step definition ID
   * @param {string} updatedBy - User ID who performed the toggle
   * @returns {Promise<Object|null>} Updated step definition
   */
  async toggleStepDefinitionStatus(id, updatedBy) {
    try {
      const stepDefinition = await this.workflowStepDefinitionRepository.findById(id);
      if (!stepDefinition) {
        throw new Error('Workflow step definition not found');
      }

      const newStatus = !stepDefinition.isActive;
      
      // If deactivating, check if it's being used in active workflows
      if (!newStatus) {
        const isInUse = await this.isStepDefinitionInUse(id);
        if (isInUse) {
          throw new Error('Cannot deactivate step definition that is currently in use by active workflows');
        }
      }

      const updatedStepDefinition = await this.workflowStepDefinitionRepository.update(id, {
        isActive: newStatus,
        updatedBy
      });

      // Create audit log
      await this.auditLogRepository.create({
        action: newStatus ? 'ACTIVATE_WORKFLOW_STEP_DEFINITION' : 'DEACTIVATE_WORKFLOW_STEP_DEFINITION',
        resourceType: 'WorkflowStepDefinition',
        resourceId: id,
        details: {
          stepName: stepDefinition.stepName,
          workflowType: stepDefinition.workflowType,
          newStatus
        },
        performedBy: updatedBy
      });

      return updatedStepDefinition;
    } catch (error) {
      throw new Error(`Failed to toggle workflow step definition status: ${error.message}`);
    }
  }

  /**
   * Get step definition templates
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Array>} Step definition templates
   */
  async getStepDefinitionTemplates(filters = {}) {
    try {
      // This would typically come from a templates collection
      // For now, we'll return predefined templates
      const templates = [
        {
          id: 'template_1',
          name: 'Document Upload Step',
          category: 'document_processing',
          stepType: 'manual',
          description: 'Step for users to upload required documents',
          configuration: {
            allowedFileTypes: ['.pdf', '.jpg', '.png'],
            maxFileSize: '10MB',
            requiredDocuments: []
          },
          estimatedDuration: 300 // 5 minutes
        },
        {
          id: 'template_2',
          name: 'Approval Step',
          category: 'approval',
          stepType: 'approval',
          description: 'Step for manager/admin approval',
          configuration: {
            approverRoles: ['manager', 'admin'],
            requiresComment: false,
            autoApproveAfter: null
          },
          estimatedDuration: 1440 // 24 hours
        },
        {
          id: 'template_3',
          name: 'Email Notification Step',
          category: 'notification',
          stepType: 'automated',
          description: 'Step to send email notifications',
          configuration: {
            emailTemplate: 'default',
            recipients: [],
            includeAttachments: false
          },
          estimatedDuration: 5 // 5 seconds
        },
        {
          id: 'template_4',
          name: 'Tax Calculation Step',
          category: 'tax_filing',
          stepType: 'automated',
          description: 'Step to calculate tax amounts',
          configuration: {
            calculationMethod: 'standard',
            includeDeductions: true,
            taxYear: new Date().getFullYear()
          },
          estimatedDuration: 60 // 1 minute
        },
        {
          id: 'template_5',
          name: 'LHDN Integration Step',
          category: 'integration',
          stepType: 'automated',
          description: 'Step to submit data to LHDN',
          configuration: {
            endpoint: 'submission',
            retryAttempts: 3,
            timeout: 30000
          },
          estimatedDuration: 120 // 2 minutes
        }
      ];

      // Apply filters
      let filteredTemplates = templates;
      if (filters.category) {
        filteredTemplates = templates.filter(t => t.category === filters.category);
      }
      if (filters.stepType) {
        filteredTemplates = filteredTemplates.filter(t => t.stepType === filters.stepType);
      }

      return filteredTemplates;
    } catch (error) {
      throw new Error(`Failed to get step definition templates: ${error.message}`);
    }
  }

  /**
   * Create step definition from template
   * @param {string} templateId - Template ID
   * @param {Object} stepDefinitionData - Step definition data
   * @returns {Promise<Object>} Created step definition
   */
  async createStepDefinitionFromTemplate(templateId, stepDefinitionData) {
    try {
      // Get template
      const templates = await this.getStepDefinitionTemplates();
      const template = templates.find(t => t.id === templateId);
      
      if (!template) {
        throw new Error('Step definition template not found');
      }

      // Merge template data with provided data
      const mergedData = {
        stepName: stepDefinitionData.stepName,
        workflowType: stepDefinitionData.workflowType,
        stepType: template.stepType,
        description: stepDefinitionData.description || template.description,
        order: stepDefinitionData.order,
        configuration: {
          ...template.configuration,
          ...(stepDefinitionData.configuration || {})
        },
        estimatedDuration: stepDefinitionData.estimatedDuration || template.estimatedDuration,
        templateId,
        ...stepDefinitionData
      };

      return await this.createStepDefinition(mergedData);
    } catch (error) {
      throw new Error(`Failed to create step definition from template: ${error.message}`);
    }
  }

  /**
   * Validate step definition
   * @param {string} id - Step definition ID
   * @returns {Promise<Object|null>} Validation result
   */
  async validateStepDefinition(id) {
    try {
      const stepDefinition = await this.workflowStepDefinitionRepository.findById(id);
      if (!stepDefinition) {
        return null;
      }

      const validationResult = {
        isValid: true,
        errors: [],
        warnings: []
      };

      // Validate required fields
      if (!stepDefinition.stepName) {
        validationResult.errors.push('Step name is required');
        validationResult.isValid = false;
      }

      if (!stepDefinition.workflowType) {
        validationResult.errors.push('Workflow type is required');
        validationResult.isValid = false;
      }

      if (!stepDefinition.stepType) {
        validationResult.errors.push('Step type is required');
        validationResult.isValid = false;
      }

      // Validate configuration based on step type
      const configValidation = this.validateStepConfiguration(stepDefinition);
      validationResult.errors.push(...configValidation.errors);
      validationResult.warnings.push(...configValidation.warnings);
      
      if (configValidation.errors.length > 0) {
        validationResult.isValid = false;
      }

      // Check for order conflicts
      const orderConflict = await this.workflowStepDefinitionRepository.findOne({
        workflowType: stepDefinition.workflowType,
        order: stepDefinition.order,
        _id: { $ne: id }
      });

      if (orderConflict) {
        validationResult.errors.push(`Order ${stepDefinition.order} conflicts with step '${orderConflict.stepName}'`);
        validationResult.isValid = false;
      }

      return validationResult;
    } catch (error) {
      throw new Error(`Failed to validate step definition: ${error.message}`);
    }
  }

  /**
   * Get step definition statistics
   * @param {Object} filters - Filter criteria
   * @param {string} groupBy - Group by field
   * @returns {Promise<Object>} Statistics
   */
  async getStepDefinitionStats(filters = {}, groupBy = 'workflowType') {
    try {
      // Group by specified field
      const groupPipeline = [
        { $match: filters },
        {
          $group: {
            _id: `$${groupBy}`,
            count: { $sum: 1 },
            activeCount: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            avgEstimatedDuration: { $avg: '$estimatedDuration' },
            stepTypes: { $addToSet: '$stepType' }
          }
        },
        { $sort: { count: -1 } }
      ];

      const groupStats = await this.workflowStepDefinitionRepository.aggregate(groupPipeline);

      // Overall statistics
      const overallPipeline = [
        { $match: filters },
        {
          $group: {
            _id: null,
            totalSteps: { $sum: 1 },
            activeSteps: {
              $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
            },
            inactiveSteps: {
              $sum: { $cond: [{ $eq: ['$isActive', false] }, 1, 0] }
            },
            avgEstimatedDuration: { $avg: '$estimatedDuration' },
            totalEstimatedDuration: { $sum: '$estimatedDuration' },
            uniqueWorkflowTypes: { $addToSet: '$workflowType' },
            uniqueStepTypes: { $addToSet: '$stepType' }
          }
        }
      ];

      const overallStats = await this.workflowStepDefinitionRepository.aggregate(overallPipeline);

      // Step type distribution
      const stepTypePipeline = [
        { $match: filters },
        {
          $group: {
            _id: '$stepType',
            count: { $sum: 1 },
            avgDuration: { $avg: '$estimatedDuration' }
          }
        },
        { $sort: { count: -1 } }
      ];

      const stepTypeStats = await this.workflowStepDefinitionRepository.aggregate(stepTypePipeline);

      return {
        groupStats,
        overallStats: overallStats[0] || {
          totalSteps: 0,
          activeSteps: 0,
          inactiveSteps: 0,
          avgEstimatedDuration: 0,
          totalEstimatedDuration: 0,
          uniqueWorkflowTypes: [],
          uniqueStepTypes: []
        },
        stepTypeStats,
        groupBy
      };
    } catch (error) {
      throw new Error(`Failed to get step definition statistics: ${error.message}`);
    }
  }

  /**
   * Export step definitions
   * @param {Object} filters - Filter criteria
   * @param {string} format - Export format
   * @returns {Promise<Object|null>} Export data
   */
  async exportStepDefinitions(filters = {}, format = 'json') {
    try {
      const stepDefinitions = await this.workflowStepDefinitionRepository.find(filters, {
        populate: [{ path: 'createdBy', select: 'firstName lastName email' }],
        sort: { workflowType: 1, order: 1 }
      });

      if (!stepDefinitions || stepDefinitions.length === 0) {
        return null;
      }

      const exportData = await this.generateExportData(stepDefinitions, format);
      const filename = `workflow_step_definitions_${new Date().toISOString().split('T')[0]}.${format}`;
      const contentType = this.getContentType(format);

      return {
        filename,
        contentType,
        buffer: Buffer.from(exportData, 'utf8')
      };
    } catch (error) {
      throw new Error(`Failed to export step definitions: ${error.message}`);
    }
  }

  /**
   * Get next available order for workflow type
   * @param {string} workflowType - Workflow type
   * @returns {Promise<number>} Next available order
   */
  async getNextAvailableOrder(workflowType) {
    try {
      const lastStep = await this.workflowStepDefinitionRepository.findOne(
        { workflowType },
        { sort: { order: -1 } }
      );
      
      return lastStep ? lastStep.order + 1 : 1;
    } catch (error) {
      throw new Error(`Failed to get next available order: ${error.message}`);
    }
  }

  /**
   * Check if step definition is in use
   * @param {string} stepDefinitionId - Step definition ID
   * @returns {Promise<boolean>} Is in use
   */
  async isStepDefinitionInUse(stepDefinitionId) {
    try {
      // This would check against workflow instances, workflow executions, etc.
      // For now, we'll return false as a placeholder
      return false;
    } catch (error) {
      throw new Error(`Failed to check if step definition is in use: ${error.message}`);
    }
  }

  /**
   * Validate step definition structure
   * @param {Object} stepDefinitionData - Step definition data
   */
  validateStepDefinitionStructure(stepDefinitionData) {
    // Validate workflow type
    const validWorkflowTypes = ['tax_filing', 'document_processing', 'approval', 'notification', 'integration'];
    if (!validWorkflowTypes.includes(stepDefinitionData.workflowType)) {
      throw new Error('Invalid workflow type');
    }

    // Validate step type
    const validStepTypes = ['manual', 'automated', 'approval', 'notification', 'integration', 'conditional'];
    if (!validStepTypes.includes(stepDefinitionData.stepType)) {
      throw new Error('Invalid step type');
    }

    // Validate order
    if (stepDefinitionData.order && stepDefinitionData.order < 1) {
      throw new Error('Order must be a positive integer');
    }

    // Validate configuration based on step type
    if (stepDefinitionData.configuration) {
      this.validateStepTypeConfiguration(stepDefinitionData.stepType, stepDefinitionData.configuration);
    }
  }

  /**
   * Validate step type specific configuration
   * @param {string} stepType - Step type
   * @param {Object} configuration - Configuration object
   */
  validateStepTypeConfiguration(stepType, configuration) {
    switch (stepType) {
      case 'approval':
        if (!configuration.approverRoles || !Array.isArray(configuration.approverRoles)) {
          throw new Error('Approval step requires approverRoles array');
        }
        break;
      case 'notification':
        if (!configuration.recipients || !Array.isArray(configuration.recipients)) {
          throw new Error('Notification step requires recipients array');
        }
        break;
      case 'integration':
        if (!configuration.endpoint) {
          throw new Error('Integration step requires endpoint configuration');
        }
        break;
      case 'conditional':
        if (!configuration.conditions) {
          throw new Error('Conditional step requires conditions configuration');
        }
        break;
    }
  }

  /**
   * Validate step configuration
   * @param {Object} stepDefinition - Step definition
   * @returns {Object} Validation result
   */
  validateStepConfiguration(stepDefinition) {
    const result = {
      errors: [],
      warnings: []
    };

    if (!stepDefinition.configuration) {
      result.warnings.push('No configuration provided for step');
      return result;
    }

    try {
      this.validateStepTypeConfiguration(stepDefinition.stepType, stepDefinition.configuration);
    } catch (error) {
      result.errors.push(error.message);
    }

    // Additional validations based on step type
    if (stepDefinition.stepType === 'automated' && stepDefinition.estimatedDuration > 3600) {
      result.warnings.push('Automated step has unusually long estimated duration');
    }

    if (stepDefinition.stepType === 'manual' && stepDefinition.estimatedDuration < 60) {
      result.warnings.push('Manual step has unusually short estimated duration');
    }

    return result;
  }

  /**
   * Check if update is significant (requires version increment)
   * @param {Object} updateData - Update data
   * @returns {boolean} Is significant change
   */
  isSignificantChange(updateData) {
    const significantFields = ['stepType', 'configuration', 'conditions', 'actions'];
    return significantFields.some(field => updateData.hasOwnProperty(field));
  }

  /**
   * Increment version number
   * @param {string} currentVersion - Current version
   * @returns {string} New version
   */
  incrementVersion(currentVersion) {
    const parts = currentVersion.split('.');
    const patch = parseInt(parts[2] || '0') + 1;
    return `${parts[0]}.${parts[1]}.${patch}`;
  }

  /**
   * Generate export data
   * @param {Array} stepDefinitions - Step definitions to export
   * @param {string} format - Export format
   * @returns {Promise<string>} Export data
   */
  async generateExportData(stepDefinitions, format) {
    switch (format) {
      case 'csv':
        return this.convertToCSV(stepDefinitions);
      case 'json':
        return JSON.stringify(stepDefinitions, null, 2);
      case 'xml':
        return this.convertToXML(stepDefinitions);
      default:
        return JSON.stringify(stepDefinitions, null, 2);
    }
  }

  /**
   * Convert step definitions to CSV format
   * @param {Array} stepDefinitions - Step definitions to convert
   * @returns {string} CSV data
   */
  convertToCSV(stepDefinitions) {
    const headers = [
      'Step Name',
      'Workflow Type',
      'Step Type',
      'Order',
      'Description',
      'Is Active',
      'Is Optional',
      'Can Skip',
      'Estimated Duration',
      'Version',
      'Created By'
    ];

    const csvRows = [headers.join(',')];

    stepDefinitions.forEach(step => {
      const row = [
        step.stepName,
        step.workflowType,
        step.stepType,
        step.order,
        step.description || '',
        step.isActive,
        step.isOptional,
        step.canSkip,
        step.estimatedDuration,
        step.version,
        step.createdBy ? `${step.createdBy.firstName} ${step.createdBy.lastName}` : ''
      ];
      csvRows.push(row.map(field => `"${field}"`).join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * Convert step definitions to XML format
   * @param {Array} stepDefinitions - Step definitions to convert
   * @returns {string} XML data
   */
  convertToXML(stepDefinitions) {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<workflowStepDefinitions>\n';
    
    stepDefinitions.forEach(step => {
      xml += '  <stepDefinition>\n';
      xml += `    <stepName>${step.stepName}</stepName>\n`;
      xml += `    <workflowType>${step.workflowType}</workflowType>\n`;
      xml += `    <stepType>${step.stepType}</stepType>\n`;
      xml += `    <order>${step.order}</order>\n`;
      xml += `    <description>${step.description || ''}</description>\n`;
      xml += `    <isActive>${step.isActive}</isActive>\n`;
      xml += `    <isOptional>${step.isOptional}</isOptional>\n`;
      xml += `    <canSkip>${step.canSkip}</canSkip>\n`;
      xml += `    <estimatedDuration>${step.estimatedDuration}</estimatedDuration>\n`;
      xml += `    <version>${step.version}</version>\n`;
      xml += `    <configuration>${JSON.stringify(step.configuration || {})}</configuration>\n`;
      xml += '  </stepDefinition>\n';
    });
    
    xml += '</workflowStepDefinitions>';
    return xml;
  }

  /**
   * Get content type for format
   * @param {string} format - File format
   * @returns {string} Content type
   */
  getContentType(format) {
    const contentTypes = {
      'json': 'application/json',
      'csv': 'text/csv',
      'xml': 'application/xml'
    };
    return contentTypes[format] || 'application/octet-stream';
  }
}

module.exports = WorkflowStepDefinitionService;