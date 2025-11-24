const mongoose = require('mongoose');

const eInvoiceSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: 'entityType'
  },
  entityType: {
    type: String,
    enum: ['Company', 'Llp', 'Partnership'],
    required: true
  },
  // Invoice Basic Information
  invoiceNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  invoiceType: {
    type: String,
    enum: [
      'standard_invoice',
      'credit_note',
      'debit_note',
      'refund_note',
      'consolidated_invoice',
      'self_billed_invoice'
    ],
    required: true
  },
  invoiceDate: {
    type: Date,
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  currency: {
    type: String,
    required: true,
    default: 'MYR'
  },
  exchangeRate: {
    type: Number,
    default: 1
  },
  // Supplier Information (Issuer)
  supplier: {
    name: { type: String, required: true },
    registrationNumber: { type: String, required: true },
    taxNumber: { type: String },
    sstNumber: { type: String },
    businessRegistrationNumber: { type: String },
    email: { type: String },
    phone: { type: String },
    address: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postcode: { type: String, required: true },
      country: { type: String, required: true, default: 'Malaysia' }
    },
    businessActivity: { type: String },
    msicCode: { type: String }
  },
  // Buyer Information
  buyer: {
    name: { type: String, required: true },
    registrationNumber: { type: String },
    taxNumber: { type: String },
    sstNumber: { type: String },
    email: { type: String },
    phone: { type: String },
    address: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postcode: { type: String, required: true },
      country: { type: String, required: true, default: 'Malaysia' }
    },
    buyerType: {
      type: String,
      enum: ['business', 'individual', 'government', 'non_resident'],
      default: 'business'
    }
  },
  // Invoice Line Items
  lineItems: [{
    lineNumber: { type: Number, required: true },
    description: { type: String, required: true },
    productCode: { type: String },
    classification: {
      type: String,
      enum: ['goods', 'services']
    },
    quantity: { type: Number, required: true, min: 0 },
    unitOfMeasure: { type: String, default: 'unit' },
    unitPrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discountRate: { type: Number, default: 0, min: 0, max: 100 },
    discountAmount: { type: Number, default: 0, min: 0 },
    netAmount: { type: Number, required: true, min: 0 },
    taxType: {
      type: String,
      enum: ['standard_rated', 'zero_rated', 'exempt', 'out_of_scope'],
      default: 'standard_rated'
    },
    taxRate: { type: Number, default: 6, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    // Additional item details
    itemDetails: {
      brand: { type: String },
      model: { type: String },
      serialNumber: { type: String },
      batchNumber: { type: String },
      expiryDate: { type: Date },
      countryOfOrigin: { type: String },
      tariffCode: { type: String }
    }
  }],
  // Invoice Totals
  totals: {
    subtotalAmount: { type: Number, required: true, min: 0 },
    totalDiscountAmount: { type: Number, default: 0, min: 0 },
    netAmount: { type: Number, required: true, min: 0 },
    totalTaxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    roundingAmount: { type: Number, default: 0 },
    finalAmount: { type: Number, required: true, min: 0 }
  },
  // Tax Breakdown
  taxBreakdown: [{
    taxType: {
      type: String,
      enum: ['SST', 'GST', 'Service_Tax', 'Sales_Tax', 'Import_Duty', 'Excise_Duty']
    },
    taxRate: { type: Number, required: true },
    taxableAmount: { type: Number, required: true },
    taxAmount: { type: Number, required: true }
  }],
  // Payment Information
  paymentInformation: {
    paymentTerms: { type: String },
    paymentMethod: {
      type: String,
      enum: ['cash', 'cheque', 'bank_transfer', 'credit_card', 'e_wallet', 'other']
    },
    bankDetails: {
      bankName: { type: String },
      accountNumber: { type: String },
      accountName: { type: String },
      swiftCode: { type: String }
    },
    paymentReference: { type: String },
    paymentStatus: {
      type: String,
      enum: ['pending', 'partial', 'paid', 'overdue', 'cancelled'],
      default: 'pending'
    },
    paidAmount: { type: Number, default: 0 },
    paidDate: { type: Date },
    outstandingAmount: { type: Number }
  },
  // LHDN e-Invoice Specific Fields
  lhdnDetails: {
    uuid: { type: String, unique: true, sparse: true },
    submissionId: { type: String },
    validationId: { type: String },
    longId: { type: String },
    internalId: { type: String },
    submissionDate: { type: Date },
    validationDate: { type: Date },
    approvalDate: { type: Date },
    rejectionDate: { type: Date },
    cancellationDate: { type: Date },
    status: {
      type: String,
      enum: [
        'draft',
        'submitted',
        'valid',
        'invalid',
        'cancelled',
        'rejected'
      ],
      default: 'draft'
    },
    statusReason: { type: String },
    qrCode: { type: String },
    digitalSignature: { type: String },
    hashValue: { type: String },
    consolidatedInvoiceId: { type: String }
  },
  // Document References
  documentReferences: [{
    documentType: {
      type: String,
      enum: ['purchase_order', 'delivery_note', 'receipt', 'contract', 'other']
    },
    documentNumber: { type: String },
    documentDate: { type: Date },
    description: { type: String }
  }],
  // Additional Charges/Discounts
  additionalCharges: [{
    chargeType: {
      type: String,
      enum: ['shipping', 'handling', 'insurance', 'packaging', 'other']
    },
    description: { type: String },
    amount: { type: Number, required: true },
    taxable: { type: Boolean, default: true },
    taxRate: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 }
  }],
  // Delivery Information
  deliveryInformation: {
    deliveryDate: { type: Date },
    deliveryAddress: {
      street: { type: String },
      city: { type: String },
      state: { type: String },
      postcode: { type: String },
      country: { type: String }
    },
    deliveryMethod: { type: String },
    trackingNumber: { type: String },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'in_transit', 'delivered', 'failed']
    }
  },
  // Workflow and Approval
  workflow: {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvalDate: { type: Date },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    submissionDate: { type: Date },
    workflowStatus: {
      type: String,
      enum: ['draft', 'pending_approval', 'approved', 'submitted', 'completed'],
      default: 'draft'
    }
  },
  // Related Invoices
  relatedInvoices: [{
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EInvoice'
    },
    relationship: {
      type: String,
      enum: ['credit_note_for', 'debit_note_for', 'consolidated_from', 'amended_by', 'cancels']
    },
    description: { type: String }
  }],
  // Attachments
  attachments: [{
    fileName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number },
    mimeType: { type: String },
    uploadDate: { type: Date, default: Date.now },
    description: { type: String },
    documentType: {
      type: String,
      enum: ['supporting_document', 'delivery_note', 'purchase_order', 'other']
    }
  }],
  // Metadata
  metadata: {
    source: {
      type: String,
      enum: ['manual', 'imported', 'api', 'system_generated'],
      default: 'manual'
    },
    template: { type: String },
    notes: { type: String },
    tags: [{ type: String }],
    customFields: { type: mongoose.Schema.Types.Mixed }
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
eInvoiceSchema.index({ clientId: 1 });
eInvoiceSchema.index({ entityId: 1, entityType: 1 });
eInvoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
eInvoiceSchema.index({ invoiceType: 1 });
eInvoiceSchema.index({ invoiceDate: 1 });
eInvoiceSchema.index({ dueDate: 1 });
eInvoiceSchema.index({ 'lhdnDetails.uuid': 1 }, { unique: true, sparse: true });
eInvoiceSchema.index({ 'lhdnDetails.status': 1 });
eInvoiceSchema.index({ 'paymentInformation.paymentStatus': 1 });
eInvoiceSchema.index({ 'workflow.workflowStatus': 1 });
eInvoiceSchema.index({ 'supplier.registrationNumber': 1 });
eInvoiceSchema.index({ 'buyer.registrationNumber': 1 });
eInvoiceSchema.index({ isActive: 1 });

// Virtual for formatted total amount
eInvoiceSchema.virtual('formattedTotalAmount').get(function() {
  return `${this.currency} ${this.totals.finalAmount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`;
});

// Virtual for invoice age
eInvoiceSchema.virtual('invoiceAge').get(function() {
  const today = new Date();
  const invoiceDate = new Date(this.invoiceDate);
  const ageInDays = Math.floor((today - invoiceDate) / (1000 * 60 * 60 * 24));
  return ageInDays;
});

// Virtual for days until due
eInvoiceSchema.virtual('daysUntilDue').get(function() {
  const today = new Date();
  const dueDate = new Date(this.dueDate);
  const daysUntilDue = Math.floor((dueDate - today) / (1000 * 60 * 60 * 24));
  return daysUntilDue;
});

// Virtual for payment status summary
eInvoiceSchema.virtual('paymentStatusSummary').get(function() {
  const payment = this.paymentInformation;
  const outstanding = this.totals.finalAmount - (payment?.paidAmount || 0);
  
  return {
    status: payment?.paymentStatus || 'pending',
    totalAmount: this.totals.finalAmount,
    paidAmount: payment?.paidAmount || 0,
    outstandingAmount: outstanding,
    isOverdue: this.daysUntilDue < 0 && outstanding > 0
  };
});

// Virtual for invoice summary
eInvoiceSchema.virtual('invoiceSummary').get(function() {
  return {
    invoiceNumber: this.invoiceNumber,
    type: this.invoiceType,
    date: this.invoiceDate,
    dueDate: this.dueDate,
    supplier: this.supplier.name,
    buyer: this.buyer.name,
    totalAmount: this.formattedTotalAmount,
    paymentStatus: this.paymentInformation?.paymentStatus || 'pending',
    lhdnStatus: this.lhdnDetails?.status || 'draft',
    workflowStatus: this.workflow?.workflowStatus || 'draft'
  };
});

// Virtual for tax summary
eInvoiceSchema.virtual('taxSummary').get(function() {
  const taxBreakdown = this.taxBreakdown || [];
  const summary = {};
  
  taxBreakdown.forEach(tax => {
    const key = `${tax.taxType}_${tax.taxRate}`;
    if (!summary[key]) {
      summary[key] = {
        taxType: tax.taxType,
        taxRate: tax.taxRate,
        taxableAmount: 0,
        taxAmount: 0
      };
    }
    summary[key].taxableAmount += tax.taxableAmount;
    summary[key].taxAmount += tax.taxAmount;
  });
  
  return Object.values(summary);
});

// Pre-populate related data
eInvoiceSchema.pre(/^find/, function(next) {
  this.populate({
    path: 'clientId',
    select: 'name contactEmail companyRegistrationNumber'
  }).populate({
    path: 'entityId',
    select: 'companyName llpName partnershipName registrationNumber'
  }).populate({
    path: 'workflow.createdBy workflow.approvedBy workflow.submittedBy',
    select: 'name email'
  });
  next();
});

// Pre-save middleware to calculate totals
eInvoiceSchema.pre('save', function(next) {
  // Calculate line item totals
  this.lineItems.forEach(item => {
    item.subtotal = item.quantity * item.unitPrice;
    item.discountAmount = item.subtotal * (item.discountRate / 100);
    item.netAmount = item.subtotal - item.discountAmount;
    item.taxAmount = item.netAmount * (item.taxRate / 100);
    item.totalAmount = item.netAmount + item.taxAmount;
  });
  
  // Calculate invoice totals
  const subtotal = this.lineItems.reduce((sum, item) => sum + item.subtotal, 0);
  const totalDiscount = this.lineItems.reduce((sum, item) => sum + item.discountAmount, 0);
  const netAmount = this.lineItems.reduce((sum, item) => sum + item.netAmount, 0);
  const totalTax = this.lineItems.reduce((sum, item) => sum + item.taxAmount, 0);
  
  // Add additional charges
  const additionalChargesTotal = this.additionalCharges.reduce((sum, charge) => {
    charge.taxAmount = charge.taxable ? charge.amount * (charge.taxRate / 100) : 0;
    return sum + charge.amount + charge.taxAmount;
  }, 0);
  
  this.totals.subtotalAmount = subtotal;
  this.totals.totalDiscountAmount = totalDiscount;
  this.totals.netAmount = netAmount;
  this.totals.totalTaxAmount = totalTax;
  this.totals.totalAmount = netAmount + totalTax + additionalChargesTotal;
  this.totals.finalAmount = this.totals.totalAmount + (this.totals.roundingAmount || 0);
  
  // Update outstanding amount
  if (this.paymentInformation) {
    this.paymentInformation.outstandingAmount = this.totals.finalAmount - (this.paymentInformation.paidAmount || 0);
  }
  
  // Generate tax breakdown
  this.taxBreakdown = [];
  const taxGroups = {};
  
  this.lineItems.forEach(item => {
    if (item.taxAmount > 0) {
      const key = `SST_${item.taxRate}`;
      if (!taxGroups[key]) {
        taxGroups[key] = {
          taxType: 'SST',
          taxRate: item.taxRate,
          taxableAmount: 0,
          taxAmount: 0
        };
      }
      taxGroups[key].taxableAmount += item.netAmount;
      taxGroups[key].taxAmount += item.taxAmount;
    }
  });
  
  this.taxBreakdown = Object.values(taxGroups);
  
  next();
});

// Method to submit to LHDN
eInvoiceSchema.methods.submitToLHDN = function() {
  this.lhdnDetails.status = 'submitted';
  this.lhdnDetails.submissionDate = new Date();
  this.workflow.workflowStatus = 'submitted';
  
  return this.save();
};

// Method to approve invoice
eInvoiceSchema.methods.approve = function(approverUserId) {
  this.workflow.approvedBy = approverUserId;
  this.workflow.approvalDate = new Date();
  this.workflow.workflowStatus = 'approved';
  
  return this.save();
};

// Method to cancel invoice
eInvoiceSchema.methods.cancel = function(reason) {
  this.lhdnDetails.status = 'cancelled';
  this.lhdnDetails.cancellationDate = new Date();
  this.lhdnDetails.statusReason = reason;
  
  return this.save();
};

// Method to record payment
eInvoiceSchema.methods.recordPayment = function(paymentData) {
  const payment = this.paymentInformation;
  payment.paidAmount = (payment.paidAmount || 0) + paymentData.amount;
  payment.paidDate = paymentData.date || new Date();
  payment.paymentReference = paymentData.reference;
  
  const outstanding = this.totals.finalAmount - payment.paidAmount;
  payment.outstandingAmount = outstanding;
  
  if (outstanding <= 0) {
    payment.paymentStatus = 'paid';
  } else if (payment.paidAmount > 0) {
    payment.paymentStatus = 'partial';
  }
  
  return this.save();
};

// Method to create credit note
eInvoiceSchema.methods.createCreditNote = function(creditData) {
  const creditNote = new this.constructor({
    ...this.toObject(),
    _id: new mongoose.Types.ObjectId(),
    invoiceNumber: creditData.invoiceNumber,
    invoiceType: 'credit_note',
    invoiceDate: creditData.date || new Date(),
    lineItems: creditData.lineItems || [],
    lhdnDetails: {
      status: 'draft'
    },
    workflow: {
      createdBy: creditData.createdBy,
      workflowStatus: 'draft'
    },
    relatedInvoices: [{
      invoiceId: this._id,
      relationship: 'credit_note_for',
      description: creditData.reason
    }]
  });
  
  creditNote.isNew = true;
  return creditNote;
};

// Method to add attachment
eInvoiceSchema.methods.addAttachment = function(attachmentData) {
  this.attachments.push({
    ...attachmentData,
    uploadDate: new Date()
  });
  
  return this.save();
};

// Method to validate invoice
eInvoiceSchema.methods.validateInvoice = function() {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!this.invoiceNumber) errors.push('Invoice number is required');
  if (!this.invoiceDate) errors.push('Invoice date is required');
  if (!this.dueDate) errors.push('Due date is required');
  if (!this.supplier.name) errors.push('Supplier name is required');
  if (!this.buyer.name) errors.push('Buyer name is required');
  if (!this.lineItems || this.lineItems.length === 0) errors.push('At least one line item is required');
  
  // Date validation
  if (this.dueDate < this.invoiceDate) {
    errors.push('Due date cannot be before invoice date');
  }
  
  // Line item validation
  this.lineItems.forEach((item, index) => {
    if (!item.description) errors.push(`Line item ${index + 1}: Description is required`);
    if (item.quantity <= 0) errors.push(`Line item ${index + 1}: Quantity must be greater than 0`);
    if (item.unitPrice < 0) errors.push(`Line item ${index + 1}: Unit price cannot be negative`);
  });
  
  // Business validation
  if (this.totals.finalAmount <= 0) {
    errors.push('Invoice total amount must be greater than 0');
  }
  
  // Warning validations
  if (this.invoiceAge > 365) {
    warnings.push('Invoice is over 1 year old');
  }
  
  if (this.daysUntilDue < 0 && this.paymentInformation?.paymentStatus !== 'paid') {
    warnings.push('Invoice is overdue');
  }
  
  if (!this.supplier.taxNumber && this.totals.totalTaxAmount > 0) {
    warnings.push('Supplier tax number missing for taxable invoice');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

// Static method to get invoices by entity
eInvoiceSchema.statics.getByEntity = function(entityId, entityType, options = {}) {
  const { invoiceType, status, startDate, endDate, limit = 50, skip = 0 } = options;
  const query = { entityId, entityType, isActive: true };
  
  if (invoiceType) query.invoiceType = invoiceType;
  if (status) query['lhdnDetails.status'] = status;
  if (startDate || endDate) {
    query.invoiceDate = {};
    if (startDate) query.invoiceDate.$gte = new Date(startDate);
    if (endDate) query.invoiceDate.$lte = new Date(endDate);
  }
  
  return this.find(query)
    .sort({ invoiceDate: -1 })
    .limit(limit)
    .skip(skip);
};

// Static method to get overdue invoices
eInvoiceSchema.statics.getOverdueInvoices = function(options = {}) {
  const { limit = 50, skip = 0 } = options;
  const today = new Date();
  
  return this.find({
    dueDate: { $lt: today },
    'paymentInformation.paymentStatus': { $in: ['pending', 'partial'] },
    isActive: true
  })
  .sort({ dueDate: 1 })
  .limit(limit)
  .skip(skip);
};

// Static method to get revenue statistics
eInvoiceSchema.statics.getRevenueStats = function(entityId, entityType, period = 'month') {
  const now = new Date();
  let startDate;
  
  switch (period) {
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  
  return this.aggregate([
    {
      $match: {
        entityId: mongoose.Types.ObjectId(entityId),
        entityType,
        invoiceDate: { $gte: startDate },
        invoiceType: 'standard_invoice',
        isActive: true
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$invoiceDate' },
          month: { $month: '$invoiceDate' }
        },
        totalRevenue: { $sum: '$totals.finalAmount' },
        totalTax: { $sum: '$totals.totalTaxAmount' },
        invoiceCount: { $sum: 1 },
        avgInvoiceValue: { $avg: '$totals.finalAmount' }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
};

module.exports = mongoose.model('EInvoice', eInvoiceSchema);