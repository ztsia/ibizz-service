const mongoose = require('mongoose');

const formFieldSchema = new mongoose.Schema({
  taxFormId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxForm',
    required: true
  },
  fieldName: {
    type: String,
    required: true,
    trim: true
  },
  fieldCode: {
    type: String,
    required: true,
    trim: true
  },
  fieldType: {
    type: String,
    required: true,
    enum: ['text', 'number', 'email', 'date', 'select', 'checkbox', 'textarea', 'currency', 'percentage']
  },
  fieldDescription: {
    type: String,
    trim: true
  },
  validationRules: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  isRequired: {
    type: Boolean,
    default: false
  },
  displayOrder: {
    type: Number,
    required: true
  },
  sectionName: {
    type: String,
    trim: true,
    default: 'General'
  },
  workflowStepId: {
    type: String
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound index for unique field within form
formFieldSchema.index({ taxFormId: 1, fieldCode: 1 }, { unique: true });
formFieldSchema.index({ taxFormId: 1, displayOrder: 1 });
formFieldSchema.index({ sectionName: 1 });
formFieldSchema.index({ isRequired: 1 });
formFieldSchema.index({ fieldType: 1 });
formFieldSchema.index({ workflowStepId: 1 });

// Virtual for field identifier
formFieldSchema.virtual('fieldIdentifier').get(function() {
  return `${this.taxFormId}-${this.fieldCode}`;
});

// Virtual for display label
formFieldSchema.virtual('displayLabel').get(function() {
  let label = this.fieldName;
  if (this.isRequired) {
    label += ' *';
  }
  return label;
});

// Virtual for validation summary
formFieldSchema.virtual('validationSummary').get(function() {
  const rules = this.validationRules || {};
  const summary = [];
  
  if (this.isRequired) summary.push('Required');
  if (rules.minLength) summary.push(`Min length: ${rules.minLength}`);
  if (rules.maxLength) summary.push(`Max length: ${rules.maxLength}`);
  if (rules.minValue) summary.push(`Min value: ${rules.minValue}`);
  if (rules.maxValue) summary.push(`Max value: ${rules.maxValue}`);
  if (rules.pattern) summary.push('Pattern validation');
  
  return summary.join(', ');
});

// Pre-populate tax form data
formFieldSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'taxFormId',
    select: 'formName formCode taxYear formType'
  });
  next();
});

// Method to validate field value
formFieldSchema.methods.validateValue = function(value) {
  const errors = [];
  const warnings = [];
  
  // Check if required
  if (this.isRequired && (!value || value === '')) {
    errors.push(`${this.fieldName} is required`);
    return { isValid: false, errors, warnings };
  }
  
  // Skip further validation if value is empty and not required
  if (!value || value === '') {
    return { isValid: true, errors, warnings };
  }
  
  const rules = this.validationRules || {};
  
  // Type-specific validation
  switch (this.fieldType) {
    case 'number':
    case 'currency':
    case 'percentage':
      if (isNaN(value)) {
        errors.push(`${this.fieldName} must be a number`);
      } else {
        const numValue = parseFloat(value);
        if (rules.minValue !== undefined && numValue < rules.minValue) {
          errors.push(`${this.fieldName} must be at least ${rules.minValue}`);
        }
        if (rules.maxValue !== undefined && numValue > rules.maxValue) {
          errors.push(`${this.fieldName} must not exceed ${rules.maxValue}`);
        }
        if (rules.warningThreshold && numValue > rules.warningThreshold) {
          warnings.push(`${this.fieldName} value (${value}) is unusually high`);
        }
      }
      break;
      
    case 'email':
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        errors.push(`${this.fieldName} must be a valid email address`);
      }
      break;
      
    case 'date':
      if (isNaN(Date.parse(value))) {
        errors.push(`${this.fieldName} must be a valid date`);
      } else {
        const dateValue = new Date(value);
        if (rules.minDate && dateValue < new Date(rules.minDate)) {
          errors.push(`${this.fieldName} must be after ${rules.minDate}`);
        }
        if (rules.maxDate && dateValue > new Date(rules.maxDate)) {
          errors.push(`${this.fieldName} must be before ${rules.maxDate}`);
        }
      }
      break;
      
    case 'text':
    case 'textarea':
      if (rules.minLength && value.length < rules.minLength) {
        errors.push(`${this.fieldName} must be at least ${rules.minLength} characters`);
      }
      if (rules.maxLength && value.length > rules.maxLength) {
        errors.push(`${this.fieldName} must not exceed ${rules.maxLength} characters`);
      }
      break;
  }
  
  // Pattern validation
  if (rules.pattern && !new RegExp(rules.pattern).test(value)) {
    errors.push(`${this.fieldName} format is invalid`);
  }
  
  // Enum validation for select fields
  if (this.fieldType === 'select' && rules.options && !rules.options.includes(value)) {
    errors.push(`${this.fieldName} must be one of: ${rules.options.join(', ')}`);
  }
  
  // Custom validation function
  if (rules.customValidation && typeof rules.customValidation === 'function') {
    try {
      const customResult = rules.customValidation(value);
      if (customResult !== true) {
        errors.push(customResult || `${this.fieldName} failed custom validation`);
      }
    } catch (error) {
      errors.push(`${this.fieldName} validation error: ${error.message}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Method to format value for display
formFieldSchema.methods.formatValue = function(value) {
  if (!value || value === '') {
    return '';
  }
  
  switch (this.fieldType) {
    case 'currency':
      const numValue = parseFloat(value);
      return isNaN(numValue) ? value : `RM ${numValue.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
      
    case 'percentage':
      const pctValue = parseFloat(value);
      return isNaN(pctValue) ? value : `${pctValue}%`;
      
    case 'date':
      const dateValue = new Date(value);
      return isNaN(dateValue.getTime()) ? value : dateValue.toLocaleDateString('en-MY');
      
    case 'number':
      const numberValue = parseFloat(value);
      return isNaN(numberValue) ? value : numberValue.toLocaleString('en-MY');
      
    default:
      return value;
  }
};

// Method to get field configuration for UI
formFieldSchema.methods.getUIConfig = function() {
  const config = {
    fieldName: this.fieldName,
    fieldCode: this.fieldCode,
    fieldType: this.fieldType,
    fieldDescription: this.fieldDescription,
    isRequired: this.isRequired,
    displayOrder: this.displayOrder,
    sectionName: this.sectionName,
    validationRules: this.validationRules || {}
  };
  
  // Add type-specific configurations
  switch (this.fieldType) {
    case 'select':
      config.options = this.validationRules.options || [];
      break;
      
    case 'number':
    case 'currency':
    case 'percentage':
      config.min = this.validationRules.minValue;
      config.max = this.validationRules.maxValue;
      config.step = this.validationRules.step || (this.fieldType === 'currency' ? 0.01 : 1);
      break;
      
    case 'text':
    case 'textarea':
      config.minLength = this.validationRules.minLength;
      config.maxLength = this.validationRules.maxLength;
      config.pattern = this.validationRules.pattern;
      break;
      
    case 'date':
      config.minDate = this.validationRules.minDate;
      config.maxDate = this.validationRules.maxDate;
      break;
  }
  
  return config;
};

// Method to check if field belongs to workflow step
formFieldSchema.methods.belongsToStep = function(stepId) {
  return this.workflowStepId === stepId;
};

// Static method to get fields by form
formFieldSchema.statics.getByForm = function(taxFormId, options = {}) {
  const { sectionName, isRequired, workflowStepId } = options;
  const query = { taxFormId };
  
  if (sectionName) query.sectionName = sectionName;
  if (isRequired !== undefined) query.isRequired = isRequired;
  if (workflowStepId) query.workflowStepId = workflowStepId;
  
  return this.find(query).sort({ displayOrder: 1 });
};

// Static method to get fields by section
formFieldSchema.statics.getBySection = function(taxFormId, sectionName) {
  return this.find({ taxFormId, sectionName })
    .sort({ displayOrder: 1 });
};

// Static method to get required fields
formFieldSchema.statics.getRequiredFields = function(taxFormId) {
  return this.find({ taxFormId, isRequired: true })
    .sort({ displayOrder: 1 });
};

// Static method to get fields by workflow step
formFieldSchema.statics.getByWorkflowStep = function(taxFormId, workflowStepId) {
  return this.find({ taxFormId, workflowStepId })
    .sort({ displayOrder: 1 });
};

// Static method to get field by code
formFieldSchema.statics.getByCode = function(taxFormId, fieldCode) {
  return this.findOne({ taxFormId, fieldCode });
};

// Static method to validate form data
formFieldSchema.statics.validateFormData = async function(taxFormId, formData) {
  const fields = await this.find({ taxFormId });
  const errors = [];
  const warnings = [];
  
  for (const field of fields) {
    const value = formData[field.fieldCode];
    const validation = field.validateValue(value);
    
    if (!validation.isValid) {
      errors.push(...validation.errors);
    }
    
    warnings.push(...validation.warnings);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get form sections
formFieldSchema.statics.getFormSections = async function(taxFormId) {
  const fields = await this.find({ taxFormId })
    .sort({ displayOrder: 1 });
  
  const sections = {};
  
  fields.forEach(field => {
    const sectionName = field.sectionName || 'General';
    if (!sections[sectionName]) {
      sections[sectionName] = {
        name: sectionName,
        fields: [],
        requiredCount: 0,
        totalCount: 0
      };
    }
    
    sections[sectionName].fields.push(field);
    sections[sectionName].totalCount++;
    
    if (field.isRequired) {
      sections[sectionName].requiredCount++;
    }
  });
  
  return sections;
};

// Static method to reorder fields
formFieldSchema.statics.reorderFields = async function(taxFormId, fieldOrders) {
  const bulkOps = fieldOrders.map(({ fieldId, displayOrder }) => ({
    updateOne: {
      filter: { _id: fieldId, taxFormId },
      update: { displayOrder }
    }
  }));
  
  return await this.bulkWrite(bulkOps);
};

module.exports = mongoose.model('FormField', formFieldSchema);