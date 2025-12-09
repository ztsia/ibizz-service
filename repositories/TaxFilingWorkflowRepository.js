const BaseRepository = require('./BaseRepository');
const TaxFilingWorkflow = require('../models/TaxFilingWorkflow');

/**
 * Tax Filing Workflow Repository
 * Handles all database operations for TaxFilingWorkflow model
 */
class TaxFilingWorkflowRepository extends BaseRepository {
  constructor() {
    super(TaxFilingWorkflow);
  }

  /**
   * Get workflow for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} options - Query options
   * @returns {Promise<Object|null>} Workflow document or null
   */
  async getWorkflowByTaxFilingId(taxFilingId, options = {}) {
    try {
      return await this.findOne({ taxFilingId }, { lean: true, ...options });
    } catch (error) {
      throw new Error(`Failed to get workflow by tax filing ID: ${error.message}`);
    }
  }

  /**
   * Create or update workflow for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} workflowData - Workflow data
   * @returns {Promise<Object>} Created or updated workflow
   */
  async upsertWorkflow(taxFilingId, workflowData) {
    try {
      // Use $set operator to ensure all fields are properly updated
      return await this.updateOne(
        { taxFilingId },
        {
          $set: {
            ...workflowData,
            taxFilingId,
          },
        },
        {
          upsert: true,
          new: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to upsert workflow: ${error.message}`);
    }
  }

  /**
   * Update specific workflow fields
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<Object>} Updated workflow
   */
  async updateWorkflowFields(taxFilingId, updates) {
    try {
      return await this.updateOne(
        { taxFilingId },
        { $set: updates },
        {
          upsert: true,
          new: true,
        }
      );
    } catch (error) {
      throw new Error(`Failed to update workflow fields: ${error.message}`);
    }
  }

  /**
   * Add or update a workflow step
   * @param {string} taxFilingId - Tax filing ID
   * @param {Object} step - Workflow step data
   * @returns {Promise<Object>} Updated workflow
   */
  async upsertWorkflowStep(taxFilingId, step) {
    try {
      const workflow = await this.findOne({ taxFilingId });
      if (!workflow) {
        return await this.upsertWorkflow(taxFilingId, {
          workflowSteps: [step],
        });
      }

      const stepIndex = workflow.workflowSteps.findIndex(
        (s) => s.id === step.id
      );
      if (stepIndex >= 0) {
        workflow.workflowSteps[stepIndex] = step;
      } else {
        workflow.workflowSteps.push(step);
      }

      await workflow.save();
      return workflow;
    } catch (error) {
      throw new Error(`Failed to upsert workflow step: ${error.message}`);
    }
  }

  /**
   * Delete workflow for a tax filing
   * @param {string} taxFilingId - Tax filing ID
   * @returns {Promise<boolean>} True if deleted
   */
  async deleteWorkflowByTaxFilingId(taxFilingId) {
    try {
      const result = await this.deleteOne({ taxFilingId });
      return !!result;
    } catch (error) {
      throw new Error(`Failed to delete workflow: ${error.message}`);
    }
  }
}

module.exports = TaxFilingWorkflowRepository;

