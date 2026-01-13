const mongoose = require('mongoose');

// ==================== SHARED SUB-SCHEMAS ====================

// Uploaded Form Document Schema (PDF of the actual tax form)
const UploadedFormDocumentSchema = new mongoose.Schema({
  id: { type: String, required: true },
  fileName: { type: String, required: true },
  originalName: { type: String, required: true },
  fileSize: { type: Number, required: true },
  mimeType: { type: String, required: true },
  fileUrl: { type: String },
  filePath: { type: String },
  uploadedAt: { type: Date, default: Date.now },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SystemUser'
  },
  documentType: {
    type: String,
    enum: ['original_form', 'amended_form', 'supporting_document', 'acknowledgement'],
    default: 'original_form'
  },
  formVersion: { type: String }, // e.g., "2024", "Rev. 2023"
  description: { type: String },
  status: {
    type: String,
    enum: ['uploaded', 'processing', 'processed', 'verified', 'rejected', 'error'],
    default: 'uploaded'
  },
  extractedData: { type: mongoose.Schema.Types.Mixed }, // Data extracted from PDF if using OCR/AI
  metadata: { type: mongoose.Schema.Types.Mixed }
}, { _id: false });

// Payer Particulars Schema (Common across all forms)
const PayerParticularsSchema = new mongoose.Schema({
  tin: { type: String, required: true },
  fullName: { type: String, required: true },
  referenceNoType: {
    type: String,
    enum: ['Business Registration No.', 'Company Registration No.', 'Identification No.'],
    required: true
  },
  referenceNo: { type: String, required: true },
  correspondenceAddress: { type: String }
}, { _id: false });

// Payee Particulars Schema (Common for non-resident forms)
const PayeeParticularsSchema = new mongoose.Schema({
  malaysianTin: { type: String },
  fullName: { type: String, required: true },
  referenceNoType: {
    type: String,
    enum: ['Business Registration No.', 'Company Registration No.', 'Identification No.', 'Passport No.'],
    required: true
  },
  referenceNo: { type: String, required: true },
  correspondenceAddress: { type: String },
  foreignCountry: { type: String },
  accountYearEnd: { type: String }
}, { _id: false });

// ==================== FORM-SPECIFIC SCHEMAS ====================

// (M1) 107A - Contract Payment to Non-Resident Contractors
const Form107ASchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data (can be manually entered or extracted from PDF)
  payerParticulars: { type: PayerParticularsSchema },
  projectName: { type: String },
  contractNo: { type: String },

  nonResidentContractor: { type: PayeeParticularsSchema },

  deductionDetails: {
    basisPeriod: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    paymentDate: { type: Date },
    grossContractPayment: { type: Number, min: 0 },
    servicePortionPayment: { type: Number, min: 0 },
    deduction107A1a: { type: Number, min: 0 }, // 10% rate
    deduction107A1b: { type: Number, min: 0 }  // 3% rate
  },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M2) 107D - Payment to Agent, Dealer or Distributor
const RecipientSchema = new mongoose.Schema({
  id: { type: String, required: true },
  fullName: { type: String, required: true },
  tin: { type: String },
  identificationNo: { type: String },
  mailingAddress: { type: String },
  grossPaymentAmount: { type: Number, min: 0 },
  taxDeductionAmount: { type: Number, min: 0 }
}, { _id: false });

const Form107DSchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  payerParticulars: { type: PayerParticularsSchema },

  paymentDetails: {
    total2PercentTaxDeduction: { type: Number, min: 0 },
    numberOfRecipients: { type: Number, min: 0 },
    monthOfDeduction: {
      type: String,
      enum: ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December']
    },
    year: { type: Number },
    chequeNo: { type: String },
    chequeDate: { type: Date },
    chequeAmount: { type: Number, min: 0 }
  },

  recipients: { type: [RecipientSchema], default: [] },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M3) 109 - Deduction From Royalty And Interest
const Form109Schema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  formType: {
    type: String,
    enum: ['CP37', 'CP37 (Audit & Investigation)'],
    default: 'CP37'
  },

  payerParticulars: { type: PayerParticularsSchema },
  payeeParticulars: { type: PayeeParticularsSchema },

  deductionDetails: {
    // Royalty Section
    royalty: {
      rate: {
        type: String,
        enum: ['10%', 'Other Royalty Rate']
      },
      customRate: { type: Number, min: 0, max: 100 },
      period: {
        startDate: { type: Date },
        endDate: { type: Date }
      },
      paymentDate: { type: Date },
      grossAmount: { type: Number, min: 0 },
      deductionAmount: { type: Number, min: 0 },
      netAmount: { type: Number, min: 0 }
    },

    // Interest Section
    interest: {
      rate: {
        type: String,
        enum: ['15%', 'Other Interest Rate']
      },
      customRate: { type: Number, min: 0, max: 100 },
      period: {
        startDate: { type: Date },
        endDate: { type: Date }
      },
      paymentDate: { type: Date },
      grossAmount: { type: Number, min: 0 },
      deductionAmount: { type: Number, min: 0 },
      netAmount: { type: Number, min: 0 }
    }
  },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M4) 109A - Payments to Non-Resident Public Entertainers
const GroupMemberSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  passportNo: { type: String, required: true },
  citizenship: { type: String, required: true },
  gender: { type: String, enum: ['Male', 'Female'] },
  dateOfBirth: { type: Date }
}, { _id: false });

const BenefitInKindSchema = new mongoose.Schema({
  accommodationType: {
    type: String,
    enum: ['Hotel room', 'Staff quarter', 'Apartment', 'Private resident', 'Hostel', 'Other']
  },
  accommodationValue: { type: Number, min: 0 },
  foodValue: { type: Number, min: 0 },
  transportationValue: { type: Number, min: 0 },
  otherBenefits: [{
    type: { type: String },
    value: { type: Number, min: 0 }
  }]
}, { _id: false });

const OrganiserSchema = new mongoose.Schema({
  category: {
    type: String,
    enum: ['Company', 'Other than company', 'Government', 'Individual']
  },
  incomeTaxNo: { type: String },
  registrationNo: { type: String },
  name: { type: String },
  directorName: { type: String },
  identityType: { type: String, enum: ['Identification No.', 'Passport No.'] },
  identityNo: { type: String },
  designation: { type: String },
  address: { type: String },
  town: { type: String },
  postcode: { type: String },
  state: { type: String },
  telephoneNo: { type: String },
  email: { type: String }
}, { _id: false });

const Form109ASchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  entertainerParticulars: {
    puspalStatus: { type: String, enum: ['PUSPAL', 'Other than PUSPAL'] },
    category: { type: String, enum: ['Public Entertainer', 'Foreign Visitors'] },
    groupType: { type: String, enum: ['Solo', 'Group'] },
    typeOfEntertainer: {
      type: String,
      enum: ['Artist', 'Sportsperson', 'Model', 'Compere', 'Lecturer', 'Speaker', 'Others']
    },
    designation: { type: String },
    honorifics: { type: String, enum: ['Mr.', 'Mrs.', 'Ms.', 'Group'] },
    fullName: { type: String, required: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['Male', 'Female'] },
    numberOfMembers: { type: Number, min: 0 },
    tin: { type: String },
    passportNo: { type: String },
    citizenship: { type: String },
    groupMembers: { type: [GroupMemberSchema], default: [] }
  },

  serviceParticulars: {
    programmeName: { type: String },
    purposeOfVisit: { type: String },
    contractDuration: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    visitDuration: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    venues: [{ type: String }]
  },

  contractDetails: {
    adjudicationNumber: { type: String },
    contractValue: { type: Number, min: 0 },
    foreignExchangeRate: { type: Number, min: 0 },
    contractValueRM: { type: Number, min: 0 },
    benefitsInKind: { type: BenefitInKindSchema },
    totalGrossIncome: { type: Number, min: 0 },
    paymentDate: { type: Date }
  },

  organiserParticulars: { type: OrganiserSchema },
  agentParticulars: { type: OrganiserSchema },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M5) 109B - Special Classes of Income
const Form109BSchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  formType: {
    type: String,
    enum: ['CP37D', 'CP37D (Audit & Investigation)'],
    default: 'CP37D'
  },

  payerParticulars: { type: PayerParticularsSchema },
  payeeParticulars: { type: PayeeParticularsSchema },

  deductionDetails: {
    paymentCategory: {
      type: String,
      enum: ['Services', 'Technical', 'Moveable Property']
    },
    deductionType: {
      type: String,
      enum: ['10%', 'Other %']
    },
    customRate: { type: Number, min: 0, max: 100 },
    period: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    paymentDate: { type: Date },
    grossAmount: { type: Number, min: 0 },
    deductionAmount: { type: Number, min: 0 },
    netAmount: { type: Number, min: 0 }
  },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M6) 109E - Family Fund Deductions
const Form109ESchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  payerParticulars: { type: PayerParticularsSchema },

  deductionDetails: {
    payeeCategory: {
      type: String,
      enum: ['Other than a resident company', 'Non-resident company']
    },
    deductionType: {
      type: String,
      enum: ['8%', '25%', 'Other %']
    },
    customRate: { type: Number, min: 0, max: 100 },
    period: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    distributionDate: { type: Date },
    grossIncomeDistributed: { type: Number, min: 0 },
    deductionAmount: { type: Number, min: 0 },
    netAmountDistributed: { type: Number, min: 0 }
  },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M7) 109F - Payment Under Paragraph 4(f)
const Form109FSchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  formType: {
    type: String,
    enum: ['CP37F', 'CP37F (Audit & Investigation)'],
    default: 'CP37F'
  },

  payerParticulars: { type: PayerParticularsSchema },
  payeeParticulars: { type: PayeeParticularsSchema },

  deductionDetails: {
    deductionType: {
      type: String,
      enum: ['10%', 'Other %']
    },
    customRate: { type: Number, min: 0, max: 100 },
    period: {
      startDate: { type: Date },
      endDate: { type: Date }
    },
    paymentDate: { type: Date },
    grossAmount: { type: Number, min: 0 },
    deductionAmount: { type: Number, min: 0 },
    netAmount: { type: Number, min: 0 }
  },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M8) 109G - Deferred Annuity/Private Retirement Scheme
const Form109GSchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  payerParticulars: { type: PayerParticularsSchema },
  payeeParticulars: { type: PayeeParticularsSchema },

  deductionDetails: {
    deductionType: {
      type: String,
      enum: ['8%', 'Other %']
    },
    customRate: { type: Number, min: 0, max: 100 },
    paymentDate: { type: Date },
    grossAmount: { type: Number, min: 0 },
    deductionAmount: { type: Number, min: 0 },
    netAmount: { type: Number, min: 0 }
  },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// (M9) Preceding Year's Taxable Income
const FormPrecedingYearSchema = new mongoose.Schema({
  // Uploaded form documents (PDFs)
  uploadedForms: { type: [UploadedFormDocumentSchema], default: [] },

  // Form data
  typeOfIncome: { type: String },
  assessmentYear: { type: Number },
  taxableIncome: { type: Number, default: 0 },
  additionalTax: { type: Number, default: 0 },
  reducedTax: { type: Number, default: 0 },
  taxRepayable: { type: Number, default: 0 },

  status: {
    type: String,
    enum: ['draft', 'form_uploaded', 'data_entered', 'completed', 'submitted', 'verified'],
    default: 'draft'
  },
  notes: { type: String },
  receiptNo: { type: String },
  lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
  lastModifiedAt: { type: Date, default: Date.now }
}, { _id: false });

// ==================== MAIN SCHEMA ====================

const TaxFilingWithholdingTaxSchema = new mongoose.Schema({
  taxFilingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TaxFiling',
    required: true,
    unique: true,
    index: true
  },

  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true,
    index: true
  },

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SystemUser',
    required: true
  },

  taxYear: {
    type: Number,
    required: true,
    index: true
  },

  // Selected form types (which forms the user needs to submit)
  selectedFormTypes: [{
    type: String,
    enum: ['107A', '107D', '109', '109A', '109B', '109E', '109F', '109G', 'precedingYear']
  }],

  forms: {
    form107A: { type: [Form107ASchema], default: [] },
    form107D: { type: [Form107DSchema], default: [] },
    form109: { type: [Form109Schema], default: [] },
    form109A: { type: [Form109ASchema], default: [] },
    form109B: { type: [Form109BSchema], default: [] },
    form109E: { type: [Form109ESchema], default: [] },
    form109F: { type: [Form109FSchema], default: [] },
    form109G: { type: [Form109GSchema], default: [] },
    formPrecedingYear: { type: [FormPrecedingYearSchema], default: [] }
  },

  // Summary calculations
  summary: {
    totalWithholdingTax: { type: Number, default: 0 },
    totalGrossPayments: { type: Number, default: 0 },
    totalNetPayments: { type: Number, default: 0 },
    totalFormsUploaded: { type: Number, default: 0 },
    byFormType: {
      form107A: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form107D: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form109: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form109A: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form109B: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form109E: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form109F: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      },
      form109G: {
        count: { type: Number, default: 0 },
        totalDeduction: { type: Number, default: 0 },
        formsUploaded: { type: Number, default: 0 }
      }
    }
  },

  // Overall status
  overallStatus: {
    type: String,
    enum: ['draft', 'in_progress', 'forms_uploaded', 'completed', 'submitted', 'verified', 'rejected'],
    default: 'draft'
  },

  // Validation results
  validationResults: {
    isValid: { type: Boolean, default: false },
    errors: [{
      formType: String,
      formIndex: Number,
      field: String,
      message: String
    }],
    warnings: [{
      formType: String,
      formIndex: Number,
      field: String,
      message: String
    }]
  },

  // Submission tracking
  submissionDetails: {
    submittedAt: { type: Date },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
    lhdnReferenceNumber: { type: String },
    acknowledgementDate: { type: Date },
    acknowledgementDocument: { type: UploadedFormDocumentSchema } // LHDN acknowledgement PDF
  },

  // Audit trail
  auditTrail: [{
    action: {
      type: String,
      enum: ['created', 'updated', 'form_type_selected', 'form_type_deselected',
        'form_added', 'form_removed', 'form_uploaded', 'form_deleted',
        'data_entered', 'data_updated', 'submitted', 'verified', 'rejected']
    },
    formType: { type: String },
    formIndex: { type: Number },
    documentId: { type: String },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SystemUser' },
    timestamp: { type: Date, default: Date.now },
    details: { type: mongoose.Schema.Types.Mixed }
  }],

  // Additional supporting documents (not specific to any form)
  supportingDocuments: { type: [UploadedFormDocumentSchema], default: [] },

  // Notes and comments
  notes: { type: String },
  internalNotes: { type: String },

  // Dashboard fields - editable summary fields
  dashboardFields: {
    actualAmountPaidInInstallment: { type: Number, default: null },
    exemptCreditBalanceBf: { type: Number, default: null },
    exemptDividendPaidCreditedDistributed: { type: Number, default: null },
    formCCP207Clip: { type: Number, default: null }
  }

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// ==================== INDEXES ====================

TaxFilingWithholdingTaxSchema.index({ clientId: 1, taxYear: 1 });
TaxFilingWithholdingTaxSchema.index({ userId: 1, taxYear: 1 });
TaxFilingWithholdingTaxSchema.index({ 'submissionDetails.lhdnReferenceNumber': 1 });
TaxFilingWithholdingTaxSchema.index({ overallStatus: 1 });
TaxFilingWithholdingTaxSchema.index({ createdAt: -1 });
TaxFilingWithholdingTaxSchema.index({ selectedFormTypes: 1 });

// ==================== VIRTUALS ====================

TaxFilingWithholdingTaxSchema.virtual('totalForms').get(function () {
  return Object.values(this.forms).reduce((sum, formArray) => sum + formArray.length, 0);
});

TaxFilingWithholdingTaxSchema.virtual('totalUploadedFormsCount').get(function () {
  let count = this.supportingDocuments.length;
  Object.values(this.forms).forEach(formArray => {
    formArray.forEach(form => {
      if (form.uploadedForms) count += form.uploadedForms.length;
    });
  });
  return count;
});

// ==================== METHODS ====================

/**
 * Calculate summary totals for all forms
 */
TaxFilingWithholdingTaxSchema.methods.calculateSummary = function () {
  const summary = {
    totalWithholdingTax: 0,
    totalGrossPayments: 0,
    totalNetPayments: 0,
    totalFormsUploaded: 0,
    byFormType: {}
  };

  // Calculate for each form type
  const formTypes = ['form107A', 'form107D', 'form109', 'form109A', 'form109B', 'form109E', 'form109F', 'form109G'];

  formTypes.forEach(formType => {
    const forms = this.forms[formType] || [];
    let formTotalDeduction = 0;
    let formTotalGross = 0;
    let formTotalNet = 0;
    let formsUploadedCount = 0;

    forms.forEach(form => {
      // Count uploaded forms
      if (form.uploadedForms && form.uploadedForms.length > 0) {
        formsUploadedCount += form.uploadedForms.length;
        summary.totalFormsUploaded += form.uploadedForms.length;
      }

      // Extract deduction amounts based on form structure
      if (form.deductionDetails) {
        // Form 107A
        if (form.deductionDetails.deduction107A1a) {
          formTotalDeduction += form.deductionDetails.deduction107A1a || 0;
        }
        if (form.deductionDetails.deduction107A1b) {
          formTotalDeduction += form.deductionDetails.deduction107A1b || 0;
        }
        if (form.deductionDetails.grossContractPayment) {
          formTotalGross += form.deductionDetails.grossContractPayment || 0;
        }

        // Form 109 (Royalty & Interest)
        if (form.deductionDetails.royalty) {
          formTotalDeduction += form.deductionDetails.royalty.deductionAmount || 0;
          formTotalGross += form.deductionDetails.royalty.grossAmount || 0;
          formTotalNet += form.deductionDetails.royalty.netAmount || 0;
        }
        if (form.deductionDetails.interest) {
          formTotalDeduction += form.deductionDetails.interest.deductionAmount || 0;
          formTotalGross += form.deductionDetails.interest.grossAmount || 0;
          formTotalNet += form.deductionDetails.interest.netAmount || 0;
        }

        // Other forms (109B, 109E, 109F, 109G)
        if (form.deductionDetails.deductionAmount) {
          formTotalDeduction += form.deductionDetails.deductionAmount || 0;
        }
        if (form.deductionDetails.grossAmount) {
          formTotalGross += form.deductionDetails.grossAmount || 0;
        }
        if (form.deductionDetails.netAmount) {
          formTotalNet += form.deductionDetails.netAmount || 0;
        }
        if (form.deductionDetails.grossIncomeDistributed) {
          formTotalGross += form.deductionDetails.grossIncomeDistributed || 0;
        }
        if (form.deductionDetails.netAmountDistributed) {
          formTotalNet += form.deductionDetails.netAmountDistributed || 0;
        }
      }

      // Form 107D
      if (form.paymentDetails && form.paymentDetails.total2PercentTaxDeduction) {
        formTotalDeduction += form.paymentDetails.total2PercentTaxDeduction || 0;
      }

      // Form 109A
      if (form.contractDetails && form.contractDetails.totalGrossIncome) {
        formTotalGross += form.contractDetails.totalGrossIncome || 0;
      }
    });

    summary.byFormType[formType] = {
      count: forms.length,
      totalDeduction: formTotalDeduction,
      formsUploaded: formsUploadedCount
    };

    summary.totalWithholdingTax += formTotalDeduction;
    summary.totalGrossPayments += formTotalGross;
    summary.totalNetPayments += formTotalNet;
  });

  this.summary = summary;
  return summary;
};

/**
 * Add audit trail entry
 */
TaxFilingWithholdingTaxSchema.methods.addAuditEntry = function (action, userId, details = {}) {
  this.auditTrail.push({
    action,
    performedBy: userId,
    timestamp: new Date(),
    ...details
  });
};

/**
 * Validate all forms
 */
TaxFilingWithholdingTaxSchema.methods.validateAllForms = function () {
  const errors = [];
  const warnings = [];

  const formTypes = ['form107A', 'form107D', 'form109', 'form109A', 'form109B', 'form109E', 'form109F', 'form109G'];

  formTypes.forEach(formType => {
    const forms = this.forms[formType] || [];
    const formTypeShort = formType.replace('form', '');

    // Check if form type is selected but no forms exist
    if (this.selectedFormTypes.includes(formTypeShort) && forms.length === 0) {
      warnings.push({
        formType,
        formIndex: null,
        field: 'forms',
        message: `Form type ${formTypeShort} is selected but no forms have been added`
      });
    }

    forms.forEach((form, index) => {
      // Check if form PDF is uploaded
      if (!form.uploadedForms || form.uploadedForms.length === 0) {
        warnings.push({
          formType,
          formIndex: index,
          field: 'uploadedForms',
          message: `No form PDF uploaded for ${formTypeShort} entry #${index + 1}`
        });
      }

      // Check required payer particulars
      if (form.payerParticulars) {
        if (!form.payerParticulars.tin) {
          errors.push({
            formType,
            formIndex: index,
            field: 'payerParticulars.tin',
            message: 'Payer TIN is required'
          });
        }
        if (!form.payerParticulars.fullName) {
          errors.push({
            formType,
            formIndex: index,
            field: 'payerParticulars.fullName',
            message: 'Payer full name is required'
          });
        }
      }

      // Check payee particulars for applicable forms
      if (form.payeeParticulars || form.nonResidentContractor) {
        const payee = form.payeeParticulars || form.nonResidentContractor;
        if (!payee.fullName) {
          errors.push({
            formType,
            formIndex: index,
            field: 'payeeParticulars.fullName',
            message: 'Payee full name is required'
          });
        }
      }

      // Validate deduction amounts
      if (form.deductionDetails) {
        if (form.deductionDetails.grossAmount && form.deductionDetails.deductionAmount) {
          if (form.deductionDetails.deductionAmount > form.deductionDetails.grossAmount) {
            errors.push({
              formType,
              formIndex: index,
              field: 'deductionDetails.deductionAmount',
              message: 'Deduction amount cannot exceed gross amount'
            });
          }
        }
      }
    });
  });

  this.validationResults = {
    isValid: errors.length === 0,
    errors,
    warnings
  };

  return this.validationResults;
};

/**
 * Add a form PDF to a specific form entry
 */
TaxFilingWithholdingTaxSchema.methods.addFormDocument = function (formType, formIndex, documentData, userId) {
  const forms = this.forms[formType];
  if (!forms || !forms[formIndex]) {
    throw new Error(`Form not found: ${formType} at index ${formIndex}`);
  }

  const document = {
    id: documentData.id || require('crypto').randomBytes(16).toString('hex'),
    fileName: documentData.fileName,
    originalName: documentData.originalName,
    fileSize: documentData.fileSize,
    mimeType: documentData.mimeType,
    fileUrl: documentData.fileUrl,
    filePath: documentData.filePath,
    uploadedAt: new Date(),
    uploadedBy: userId,
    documentType: documentData.documentType || 'original_form',
    status: 'uploaded',
    metadata: documentData.metadata || {}
  };

  forms[formIndex].uploadedForms.push(document);
  forms[formIndex].lastModifiedBy = userId;
  forms[formIndex].lastModifiedAt = new Date();

  // Update status if this is the first upload
  if (forms[formIndex].status === 'draft') {
    forms[formIndex].status = 'form_uploaded';
  }

  this.addAuditEntry('form_uploaded', userId, {
    formType,
    formIndex,
    documentId: document.id,
    fileName: document.fileName
  });

  return document;
};

/**
 * Remove a form PDF from a specific form entry
 */
TaxFilingWithholdingTaxSchema.methods.removeFormDocument = function (formType, formIndex, documentId, userId) {
  const forms = this.forms[formType];
  if (!forms || !forms[formIndex]) {
    throw new Error(`Form not found: ${formType} at index ${formIndex}`);
  }

  const docIndex = forms[formIndex].uploadedForms.findIndex(doc => doc.id === documentId);
  if (docIndex === -1) {
    throw new Error(`Document not found: ${documentId}`);
  }

  const removedDoc = forms[formIndex].uploadedForms.splice(docIndex, 1)[0];
  forms[formIndex].lastModifiedBy = userId;
  forms[formIndex].lastModifiedAt = new Date();

  this.addAuditEntry('form_deleted', userId, {
    formType,
    formIndex,
    documentId,
    fileName: removedDoc.fileName
  });

  return removedDoc;
};

// ==================== STATIC METHODS ====================

/**
 * Get by tax filing ID
 */
TaxFilingWithholdingTaxSchema.statics.getByTaxFilingId = async function (taxFilingId) {
  return await this.findOne({ taxFilingId })
    .populate('clientId', 'name companyRegistrationNumber')
    .populate('userId', 'name email');
};

/**
 * Get by client and tax year
 */
TaxFilingWithholdingTaxSchema.statics.getByClientAndYear = async function (clientId, taxYear) {
  return await this.find({ clientId, taxYear })
    .populate('taxFilingId')
    .sort({ createdAt: -1 });
};

/**
 * Get forms by status
 */
TaxFilingWithholdingTaxSchema.statics.getByStatus = async function (status, options = {}) {
  const query = { overallStatus: status };
  return await this.find(query)
    .populate('clientId', 'name')
    .populate('userId', 'name')
    .sort(options.sort || { createdAt: -1 })
    .limit(options.limit || 100);
};

// ==================== PRE-SAVE MIDDLEWARE ====================

TaxFilingWithholdingTaxSchema.pre('save', function (next) {
  // Auto-calculate summary before saving
  this.calculateSummary();

  // Update overall status based on form statuses
  const allForms = Object.values(this.forms).flat();
  if (allForms.length > 0) {
    const allCompleted = allForms.every(form => form.status === 'completed' || form.status === 'verified');
    const anyUploaded = allForms.some(form => form.uploadedForms && form.uploadedForms.length > 0);

    if (allCompleted) {
      this.overallStatus = 'completed';
    } else if (anyUploaded) {
      this.overallStatus = 'forms_uploaded';
    } else if (allForms.length > 0) {
      this.overallStatus = 'in_progress';
    }
  }

  next();
});

// ==================== MODEL EXPORT ====================

module.exports = mongoose.models.TaxFilingWithholdingTax ||
  mongoose.model('TaxFilingWithholdingTax', TaxFilingWithholdingTaxSchema);

