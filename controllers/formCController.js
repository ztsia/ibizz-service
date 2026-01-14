const { body, param, validationResult } = require('express-validator');
const FormCService = require('../services/formCService');
const FormCPdfService = require('../services/formCPdfService');
const ApiResponse = require('../utils/apiResponse');
const { ERROR_CODES } = require('../utils/errorCodes');
const TaxFiling = require('../models/TaxFiling');
const Client = require('../models/Client');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

// Get all Form C records
const getFormCs = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const filters = {
      clientId: req.query.clientId,
      taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
      status: req.query.status,
      companyName: req.query.companyName
    };

    const pagination = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10
    };

    const result = await FormCService.getFormCRecords(
      filters, 
      pagination, 
      req.user.role, 
      req.user.id
    );

    return ApiResponse.success(res, 'Form C records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting Form C records:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get Form C by ID
const getFormC = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formC = await FormCService.getFormCById(
      req.params.id,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C retrieved successfully', formC);
  } catch (error) {
    console.error('Error getting Form C:', error);
    if (error.message === 'FORM_C_NOT_FOUND') {
      return ApiResponse.error(res, 'Form C not found', 404);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Create new Form C
const createFormC = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formCData = {
      ...req.body,
      createdBy: req.user.id
    };

    const formC = await FormCService.createFormC(formCData, req.user.role);
    return ApiResponse.success(res, 'Form C created successfully', formC, 201);
  } catch (error) {
    console.error('Error creating Form C:', error);
    if (error.message === 'DUPLICATE_FORM_C') {
      return ApiResponse.error(res, 'Form C already exists for this client and tax year', 409);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Update Form C
const updateFormC = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const updateData = {
      ...req.body,
      updatedBy: req.user.id
    };

    const formC = await FormCService.updateFormC(
      req.params.id,
      updateData,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C updated successfully', formC);
  } catch (error) {
    console.error('Error updating Form C:', error);
    if (error.message === 'FORM_C_NOT_FOUND') {
      return ApiResponse.error(res, 'Form C not found', 404);
    }
    if (error.message === 'FORM_C_SUBMITTED') {
      return ApiResponse.error(res, 'Cannot update submitted Form C', 400);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Delete Form C
const deleteFormC = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    await FormCService.deleteFormC(
      req.params.id,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C deleted successfully');
  } catch (error) {
    console.error('Error deleting Form C:', error);
    if (error.message === 'FORM_C_NOT_FOUND') {
      return ApiResponse.error(res, 'Form C not found', 404);
    }
    if (error.message === 'FORM_C_SUBMITTED') {
      return ApiResponse.error(res, 'Cannot delete submitted Form C', 400);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get Form C records by company
const getFormCsByCompany = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const pagination = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10
    };

    const result = await FormCService.getFormCsByCompany(
      req.params.companyId,
      pagination,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting Form C records by company:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get Form C records by year
const getFormCsByYear = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const pagination = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10
    };

    const result = await FormCService.getFormCsByYear(
      parseInt(req.params.taxYear),
      pagination,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C records retrieved successfully', result);
  } catch (error) {
    console.error('Error getting Form C records by year:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Validate Form C
const validateFormC = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const validationResult = await FormCService.validateFormCData(
      req.body.formId,
      req.body.formData,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C validation completed', validationResult);
  } catch (error) {
    console.error('Error validating Form C:', error);
    if (error.message === 'FORM_C_NOT_FOUND') {
      return ApiResponse.error(res, 'Form C not found', 404);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Submit Form C
const submitFormC = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formC = await FormCService.submitFormC(
      req.params.id,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C submitted successfully', formC);
  } catch (error) {
    console.error('Error submitting Form C:', error);
    if (error.message === 'FORM_C_NOT_FOUND') {
      return ApiResponse.error(res, 'Form C not found', 404);
    }
    if (error.message === 'FORM_C_ALREADY_SUBMITTED') {
      return ApiResponse.error(res, 'Form C already submitted', 400);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get Form C statistics
const getFormCStatistics = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const filters = {
      taxYear: req.query.taxYear ? parseInt(req.query.taxYear) : undefined,
      status: req.query.status,
      dateRange: {
        start: req.query['dateRange[start]'],
        end: req.query['dateRange[end]']
      }
    };

    const statistics = await FormCService.getFormCStatistics(
      filters,
      req.user.role,
      req.user.id
    );

    return ApiResponse.success(res, 'Statistics retrieved successfully', statistics);
  } catch (error) {
    console.error('Error getting Form C statistics:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Save Form C mapping data from workflow
const saveFormCMappingData = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const { taxFilingId, mappingData } = req.body;

    if (!taxFilingId) {
      return ApiResponse.error(res, 'Tax filing ID is required', 400);
    }

    if (!mappingData) {
      return ApiResponse.error(res, 'Mapping data is required', 400);
    }

    const formC = await FormCService.saveFormCMappingData(
      taxFilingId,
      mappingData,
      req.user.id
    );

    return ApiResponse.success(res, 'Form C mapping data saved successfully', formC);
  } catch (error) {
    console.error('Error saving Form C mapping data:', error);
    if (error.message === 'CLIENT_ID_AND_TAX_YEAR_REQUIRED') {
      return ApiResponse.error(res, error.message, 400);
    }
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Get Form C by tax filing ID
const getFormCByTaxFilingId = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.error(res, 'Validation failed', 400, errors.array());
    }

    const formC = await FormCService.getFormCByTaxFilingId(req.params.taxFilingId);

    if (!formC) {
      return ApiResponse.error(res, 'Form C not found', 404);
    }

    return ApiResponse.success(res, 'Form C retrieved successfully', formC);
  } catch (error) {
    console.error('Error getting Form C by tax filing ID:', error);
    return ApiResponse.error(res, 'Internal server error', 500);
  }
};

// Generate Form C PDF
const generateFormCPdf = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.validationError(res, errors.array(), 'Validation failed');
    }

    const { taxFilingId } = req.body;

    if (!taxFilingId) {
      return ApiResponse.error(res, ERROR_CODES.BAD_REQUEST, 'taxFilingId is required');
    }

    // Get Form C by tax filing ID
    let formC = await FormCService.getFormCByTaxFilingId(taxFilingId);
    
    // If Form C doesn't exist, create one automatically
    if (!formC) {
      logger.info(`📝 Form C not found for taxFilingId ${taxFilingId}, creating new Form C...`);
      
      // Get TaxFiling to extract clientId and taxYear
      const taxFiling = await TaxFiling.findById(taxFilingId).lean();
      if (!taxFiling) {
        return ApiResponse.notFound(res, 'Tax Filing');
      }

      if (!taxFiling.clientId) {
        return ApiResponse.error(res, ERROR_CODES.BAD_REQUEST, 'Tax Filing does not have an associated client');
      }

      // Extract clientId - handle both ObjectId and populated object cases
      let clientId = taxFiling.clientId;
      if (typeof clientId === 'object' && clientId !== null) {
        clientId = clientId._id || clientId.toString();
      }
      clientId = clientId.toString();
      
      const taxYear = taxFiling.taxYear;

      if (!taxYear) {
        return ApiResponse.error(res, ERROR_CODES.BAD_REQUEST, 'Tax Filing does not have a tax year');
      }

      // Fetch client separately to ensure all fields are available (similar to notesToAccountPdfService)
      const client = await Client.findById(clientId).lean();
      if (!client) {
        return ApiResponse.notFound(res, 'Client');
      }

      // Extract client information for Form C creation (similar to notesToAccountPdfService)
      const step1 = client.step1 || {};
      const companyName = client.companyName || client.name || step1.companyName || '';
      const registrationNumber = client.companyRegistrationNumber || step1.companyRegistrationNumber || '';
      const taxFileNumber = client.taxReferenceNo || step1.taxReferenceNo || '';
      
      // Get address - try multiple fields (createFormC will use businessAddress?.fullAddress || client.address)
      let businessAddress = null;
      if (client.address) {
        const addressStr = typeof client.address === 'string' ? client.address : client.address.fullAddress || '';
        if (addressStr) businessAddress = { fullAddress: addressStr };
      } else if (step1.address) {
        const addressStr = typeof step1.address === 'string' ? step1.address : step1.address.fullAddress || '';
        if (addressStr) businessAddress = { fullAddress: addressStr };
      } else if (client.registeredAddress) {
        const addressStr = typeof client.registeredAddress === 'string' ? client.registeredAddress : client.registeredAddress.fullAddress || '';
        if (addressStr) businessAddress = { fullAddress: addressStr };
      }

      // Create a new Form C with client information
      try {
        formC = await FormCService.createFormC({
          taxFilingId,
          clientId,
          taxYear,
          companyName,
          registrationNumber,
          businessAddress,
          basicParticulars: {
            companyName: companyName,
            registrationNo: registrationNumber,
            taxIdentificationNumber: taxFileNumber,
          },
        }, req.user.id);
        
        logger.info(`✅ Created new Form C with ID: ${formC._id}`);
      } catch (createError) {
        // If Form C already exists (by clientId and taxYear), try to find it by taxFilingId again
        if (createError.message === 'FORM_C_ALREADY_EXISTS') {
          formC = await FormCService.getFormCByTaxFilingId(taxFilingId);
          if (!formC) {
            // Try to find by clientId and taxYear instead
            formC = await FormCService.getFormCByClientAndYear(
              clientId,
              taxYear,
              req.user.role,
              req.user.id
            );
            if (formC) {
              // Update the taxFilingId if it's missing
              const { FormCRepository } = require('../repositories');
              const formCRepo = new FormCRepository();
              await formCRepo.update(formC._id, { taxFilingId });
              formC = await FormCService.getFormCByTaxFilingId(taxFilingId);
            }
          }
        }
        
        if (!formC) {
          throw createError;
        }
      }
    }

    if (!formC) {
      return ApiResponse.notFound(res, 'Form C', 'Failed to create or retrieve Form C');
    }

    logger.info(`📄 Generating Form C PDF for Form C ID: ${formC._id}`);

    // Generate PDF using the Form C PDF service
    const pdfBuffer = await FormCPdfService.generateFormCPdf(formC._id.toString());

    // Set response headers
    const filename = `form-c_${new Date().toISOString().split('T')[0]}.pdf`;
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);

    // Send PDF buffer
    res.send(pdfBuffer);
  } catch (error) {
    logger.error('❌ Error generating Form C PDF:', error);
    return ApiResponse.internalError(
      res,
      error.message || 'Failed to generate Form C PDF',
      process.env.NODE_ENV === 'production' ? null : error.stack
    );
  }
};

// Validation middleware
const validateFormCCreation = [
  body('clientId').isMongoId().withMessage('Invalid client ID'),
  body('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100'),
  body('companyName').notEmpty().withMessage('Company name is required'),
  body('registrationNumber').notEmpty().withMessage('Registration number is required')
];

const validateFormCUpdate = [
  param('id').isMongoId().withMessage('Invalid Form C ID'),
  body('companyName').optional().notEmpty().withMessage('Company name cannot be empty'),
  body('registrationNumber').optional().notEmpty().withMessage('Registration number cannot be empty')
];

const validateFormCId = [
  param('id').isMongoId().withMessage('Invalid Form C ID')
];

const validateCompanyId = [
  param('companyId').isMongoId().withMessage('Invalid company ID')
];

const validateTaxYear = [
  param('taxYear').isInt({ min: 2000, max: 2100 }).withMessage('Tax year must be between 2000 and 2100')
];

const validateFormCValidation = [
  body('formId').isMongoId().withMessage('Invalid form ID'),
  body('formData').isObject().withMessage('Form data must be an object')
];

module.exports = {
  createFormC,
  getFormCs,
  getFormC,
  updateFormC,
  deleteFormC,
  getFormCsByCompany,
  getFormCsByYear,
  validateFormC,
  submitFormC,
  getFormCStatistics,
  saveFormCMappingData,
  getFormCByTaxFilingId,
  generateFormCPdf,
  validateFormCCreation,
  validateFormCUpdate,
  validateFormCId,
  validateCompanyId,
  validateTaxYear,
  validateFormCValidation
};