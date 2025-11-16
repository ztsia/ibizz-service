import mongoose, { Schema } from 'mongoose';

// Step 1 Schema
const Step1Schema = new Schema(
  {
    companyName: { type: String, required: true },
    companyRegistrationNumber: { type: String, required: true },
    characterizationOfBusinessActivity: { type: String, required: true },
    taxReferenceNo: { type: String },
    businessActivity: { type: String },
    businessCode: { type: String },
    financialPeriod: { type: String },
    website: { type: String },
    contactPerson: { type: String, required: true },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    contactFax: { type: String },
    street: { type: String },
    city: { type: String },
    province: { type: String },
    postalCode: { type: String },
    country: { type: String },
    currency: { type: String },
    managementStructureText: { type: String },
  },
  { _id: false },
);

// Step 2 Schema
const Step2Schema = new Schema(
  {
    localOrgChartFile: { type: String },
    departmentsFile: { type: String },
    departmentsTable: { type: Schema.Types.Mixed },
    totalHeadcount: { type: Number },
    businessActivitiesOverview: { type: String },
  },
  { _id: false },
);

// Step 3 Schema
const Step3Schema = new Schema(
  {
    groupStructureFile: { type: String },
    associatedPersonsFile: { type: String },
    associatedPersonsTable: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

// Step 4 Schema
const Step4Schema = new Schema(
  {
    groupHistory: { type: String },
    productsAndServices: { type: String },
    geographicMarkets: { type: String },
    supplyChains: { type: String },
    restructuring: { type: String },
    interEntityFinancialActivities: { type: String },
    centralFinancingEntity: { type: String },
    transferPricingPolicy: { type: String },
  },
  { _id: false },
);

const ClientSchema = new Schema(
  {
    // List view fields (required)
    name: { type: String, required: true },
    email: { type: String, required: true },
    contactNumber: { type: String, required: true },
    company: { type: String, required: true },
    industry: { type: String, required: true },
    website: { type: String },
    address: { type: String },
    city: { type: String },
    country: { type: String },
    description: { type: String },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      required: true,
      default: 'ACTIVE',
    },
    image: { type: String },
    lastContactTime: { type: Date },

    // Extended form data (optional)
    step1: { type: Step1Schema },
    step2: { type: Step2Schema },
    step3: { type: Step3Schema },
    step4: { type: Step4Schema },
  },
  { timestamps: true, versionKey: false },
);

// Indexes for search performance
ClientSchema.index({ name: 1 });
ClientSchema.index({ email: 1 });
ClientSchema.index({ company: 1 });
ClientSchema.index({ industry: 1 });
ClientSchema.index({ city: 1 });
ClientSchema.index({ country: 1 });
ClientSchema.index({ status: 1 });

export const Client =
  mongoose.models.Client || mongoose.model('Client', ClientSchema);


