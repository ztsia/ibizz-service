const mongoose = require('mongoose');

const taxFormSchema = new mongoose.Schema({
  formName: {
    type: String,
    required: true,
    trim: true
  },
  formCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true
  },
  formVersion: {
    type: String,
    required: true,
    default: '1.0'
  },
  description: {
    type: String,
    trim: true
  },
  taxYear: {
    type: Number,
    required: true
  },
  formType: {
    type: String,
    enum: ['individual', 'corporate', 'partnership'],
    required: true
  },
  formSchema: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  workflowDefinitionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkflowDefinition'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
taxFormSchema.index({ formCode: 1 });
taxFormSchema.index({ taxYear: 1, formType: 1 });
taxFormSchema.index({ isActive: 1 });
taxFormSchema.index({ formType: 1 });

// Virtual for form identifier
taxFormSchema.virtual('formIdentifier').get(function() {
  return `${this.formCode} v${this.formVersion} (${this.taxYear})`;
});

// Virtual for form display name
taxFormSchema.virtual('displayName').get(function() {
  return `${this.formName} (${this.formCode})`;
});

// Pre-populate workflow definition
taxFormSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'workflowDefinitionId',
    select: 'workflowName workflowVersion workflowType'
  });
  next();
});

// Method to get form fields
taxFormSchema.methods.getFormFields = async function() {
  const FormField = require('./FormField');
  return await FormField.find({ taxFormId: this._id })
    .sort({ displayOrder: 1 });
};

// Method to validate form data
taxFormSchema.methods.validateFormData = function(formData) {
  const errors = [];
  const warnings = [];
  
  if (!this.formSchema || !this.formSchema.fields) {
    return { isValid: true, errors, warnings };
  }
  
  for (const [fieldName, fieldSchema] of Object.entries(this.formSchema.fields)) {
    const value = formData[fieldName];
    
    // Check required fields
    if (fieldSchema.required && (!value || value === '')) {
      errors.push(`${fieldName} is required`);
      continue;
    }
    
    // Skip validation if field is empty and not required
    if (!value || value === '') {
      continue;
    }
    
    // Check data type
    if (fieldSchema.type) {
      switch (fieldSchema.type) {
        case 'number':
          if (isNaN(value)) {
            errors.push(`${fieldName} must be a number`);
          }
          break;
        case 'email':
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(value)) {
            errors.push(`${fieldName} must be a valid email`);
          }
          break;
        case 'date':
          if (isNaN(Date.parse(value))) {
            errors.push(`${fieldName} must be a valid date`);
          }
          break;
      }
    }
    
    // Check minimum value
    if (fieldSchema.minValue && parseFloat(value) < fieldSchema.minValue) {
      errors.push(`${fieldName} must be at least ${fieldSchema.minValue}`);
    }
    
    // Check maximum value
    if (fieldSchema.maxValue && parseFloat(value) > fieldSchema.maxValue) {
      errors.push(`${fieldName} must not exceed ${fieldSchema.maxValue}`);
    }
    
    // Check pattern
    if (fieldSchema.pattern && !new RegExp(fieldSchema.pattern).test(value)) {
      errors.push(`${fieldName} format is invalid`);
    }
    
    // Check enum values
    if (fieldSchema.enum && !fieldSchema.enum.includes(value)) {
      errors.push(`${fieldName} must be one of: ${fieldSchema.enum.join(', ')}`);
    }
    
    // Add warnings for unusual values
    if (fieldSchema.warningThreshold) {
      if (parseFloat(value) > fieldSchema.warningThreshold) {
        warnings.push(`${fieldName} value (${value}) is unusually high`);
      }
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Method to calculate form completion percentage
taxFormSchema.methods.calculateCompletion = async function(formData) {
  const FormField = require('./FormField');
  const requiredFields = await FormField.find({
    taxFormId: this._id,
    isRequired: true
  });
  
  if (requiredFields.length === 0) {
    return 100;
  }
  
  const completedFields = requiredFields.filter(field => {
    const value = formData[field.fieldName];
    return value && value !== '';
  });
  
  return Math.round((completedFields.length / requiredFields.length) * 100);
};

// Method to get form sections
taxFormSchema.methods.getFormSections = async function() {
  const FormField = require('./FormField');
  const fields = await FormField.find({ taxFormId: this._id })
    .sort({ displayOrder: 1 });
  
  const sections = {};
  
  fields.forEach(field => {
    const sectionName = field.sectionName || 'General';
    if (!sections[sectionName]) {
      sections[sectionName] = [];
    }
    sections[sectionName].push(field);
  });
  
  return sections;
};

// Method to clone form for new tax year
taxFormSchema.methods.cloneForTaxYear = async function(newTaxYear) {
  const FormField = require('./FormField');
  
  // Create new form
  const newForm = new this.constructor({
    formName: this.formName,
    formCode: this.formCode,
    formVersion: this.formVersion,
    description: this.description,
    taxYear: newTaxYear,
    formType: this.formType,
    formSchema: this.formSchema,
    workflowDefinitionId: this.workflowDefinitionId
  });
  
  await newForm.save();
  
  // Clone form fields
  const originalFields = await FormField.find({ taxFormId: this._id });
  
  for (const field of originalFields) {
    const newField = new FormField({
      taxFormId: newForm._id,
      fieldName: field.fieldName,
      fieldCode: field.fieldCode,
      fieldType: field.fieldType,
      fieldDescription: field.fieldDescription,
      validationRules: field.validationRules,
      isRequired: field.isRequired,
      displayOrder: field.displayOrder,
      sectionName: field.sectionName,
      workflowStepId: field.workflowStepId
    });
    
    await newField.save();
  }
  
  return newForm;
};

// Method to export form structure
taxFormSchema.methods.exportStructure = async function() {
  const FormField = require('./FormField');
  const fields = await FormField.find({ taxFormId: this._id })
    .sort({ displayOrder: 1 });
  
  return {
    form: {
      formName: this.formName,
      formCode: this.formCode,
      formVersion: this.formVersion,
      description: this.description,
      taxYear: this.taxYear,
      formType: this.formType,
      formSchema: this.formSchema
    },
    fields: fields.map(field => ({
      fieldName: field.fieldName,
      fieldCode: field.fieldCode,
      fieldType: field.fieldType,
      fieldDescription: field.fieldDescription,
      validationRules: field.validationRules,
      isRequired: field.isRequired,
      displayOrder: field.displayOrder,
      sectionName: field.sectionName,
      workflowStepId: field.workflowStepId
    }))
  };
};

// Static method to get active forms for tax year
taxFormSchema.statics.getActiveFormsForTaxYear = function(taxYear, formType) {
  const query = {
    taxYear,
    isActive: true
  };
  
  if (formType) query.formType = formType;
  
  return this.find(query).sort({ formName: 1 });
};

// Static method to get latest version of form
taxFormSchema.statics.getLatestVersion = function(formCode, taxYear) {
  return this.findOne({
    formCode,
    taxYear,
    isActive: true
  }).sort({ formVersion: -1 });
};

// Static method to get forms by type
taxFormSchema.statics.getByType = function(formType, options = {}) {
  const { taxYear, isActive = true } = options;
  const query = { formType, isActive };
  
  if (taxYear) query.taxYear = taxYear;
  
  return this.find(query).sort({ taxYear: -1, formName: 1 });
};

// Static method to search forms
taxFormSchema.statics.searchForms = function(searchTerm, options = {}) {
  const { taxYear, formType, isActive = true } = options;
  
  const query = {
    isActive,
    $or: [
      { formName: { $regex: searchTerm, $options: 'i' } },
      { formCode: { $regex: searchTerm, $options: 'i' } },
      { description: { $regex: searchTerm, $options: 'i' } }
    ]
  };
  
  if (taxYear) query.taxYear = taxYear;
  if (formType) query.formType = formType;
  
  return this.find(query).sort({ taxYear: -1, formName: 1 });
};

// Static method to get form statistics
taxFormSchema.statics.getFormStats = function() {
  return this.aggregate([
    {
      $group: {
        _id: {
          formType: '$formType',
          taxYear: '$taxYear'
        },
        totalForms: { $sum: 1 },
        activeForms: {
          $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
        }
      }
    },
    {
      $group: {
        _id: '$_id.formType',
        years: {
          $push: {
            taxYear: '$_id.taxYear',
            totalForms: '$totalForms',
            activeForms: '$activeForms'
          }
        },
        totalFormsAllYears: { $sum: '$totalForms' },
        activeFormsAllYears: { $sum: '$activeForms' }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

module.exports = mongoose.model('TaxForm', taxFormSchema);