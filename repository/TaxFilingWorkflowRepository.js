import { TaxFilingWorkflow } from '../models/TaxFilingWorkflow.js';
import { logger } from '../logger.js';

/**
 * Get workflow for a tax filing
 */
export async function getWorkflowByTaxFilingId(taxFilingId) {
  try {
    const workflow = await TaxFilingWorkflow.findOne({
      taxFilingId,
    }).lean();
    return workflow;
  } catch (error) {
    logger.error('Failed to get workflow by tax filing ID', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Create or update workflow for a tax filing
 */
export async function upsertWorkflow(taxFilingId, workflowData) {
  try {
    const workflow = await TaxFilingWorkflow.findOneAndUpdate(
      { taxFilingId },
      workflowData,
      {
        upsert: true,
        new: true,
      },
    );
    logger.info('Tax filing workflow upserted', {
      taxFilingId,
      workflowId: workflow._id,
    });
    return workflow;
  } catch (error) {
    logger.error('Failed to upsert workflow', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Update specific workflow fields
 */
export async function updateWorkflowFields(taxFilingId, updates) {
  try {
    const workflow = await TaxFilingWorkflow.findOneAndUpdate(
      { taxFilingId },
      { $set: updates },
      {
        upsert: true,
        new: true,
      },
    );
    return workflow;
  } catch (error) {
    logger.error('Failed to update workflow fields', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Add or update a workflow step
 */
export async function upsertWorkflowStep(taxFilingId, step) {
  try {
    const workflow = await TaxFilingWorkflow.findOne({ taxFilingId });
    if (!workflow) {
      // Create workflow if it doesn't exist
      return await upsertWorkflow(taxFilingId, {
        workflowSteps: [step],
      });
    }

    // Update existing step or add new one
    const stepIndex = workflow.workflowSteps.findIndex(
      (s) => s.id === step.id,
    );
    if (stepIndex >= 0) {
      workflow.workflowSteps[stepIndex] = step;
    } else {
      workflow.workflowSteps.push(step);
    }

    await workflow.save();
    return workflow;
  } catch (error) {
    logger.error('Failed to upsert workflow step', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

/**
 * Delete workflow for a tax filing
 */
export async function deleteWorkflowByTaxFilingId(taxFilingId) {
  try {
    await TaxFilingWorkflow.deleteOne({ taxFilingId });
    logger.info('Tax filing workflow deleted', { taxFilingId });
  } catch (error) {
    logger.error('Failed to delete workflow', {
      taxFilingId,
      error,
    });
    throw error;
  }
}

