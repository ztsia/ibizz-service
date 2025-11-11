import mongoose, { Schema, Document, Model } from 'mongoose';

// Step 1: Company Information
export interface Step1Data {
  companyName: string;
  companyRegistrationNumber: string;
  characterizationOfBusinessActivity: string; // industry
  taxReferenceNo?: string;
  businessActivity?: string;
  businessCode?: string;
  financialPeriod?: string; // ISO date range string
  website?: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  contactFax?: string;
  street?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  country?: string;
  currency?: string;
  managementStructureText?: string;
}

// Step 2: Local Organization
export interface Step2Data {
  localOrgChartFile?: string;
  departmentsFile?: string;
  departmentsTable?: any[];
  totalHeadcount?: number;
  businessActivitiesOverview?: string;
}

// Step 3: Group Information
export interface Step3Data {
  groupStructureFile?: string;
  associatedPersonsFile?: string;
  associatedPersonsTable?: any[];
}

// Step 4: Group Business
export interface Step4Data {
  groupHistory?: string;
  productsAndServices?: string;
  geographicMarkets?: string;
  supplyChains?: string;
  restructuring?: string;
  interEntityFinancialActivities?: string;
  centralFinancingEntity?: string;
  transferPricingPolicy?: string;
}

// Client document interface
export interface ClientDoc extends Document {
  // List view fields
  name: string; // Maps to contactPerson
  email: string; // Maps to contactEmail
  contactNumber: string; // Maps to contactPhone
  company: string; // Maps to companyName
  industry: string; // Maps to characterizationOfBusinessActivity
  website?: string;
  address?: string; // Maps to street
  city?: string;
  country?: string;
  description?: string;
  status: 'ACTIVE' | 'INACTIVE';
  image?: string;
  lastContactTime?: Date;

  // Extended form data (all steps)
  step1?: Step1Data;
  step2?: Step2Data;
  step3?: Step3Data;
  step4?: Step4Data;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

// Step 1 Schema
const Step1Schema = new Schema<Step1Data>(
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
const Step2Schema = new Schema<Step2Data>(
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
const Step3Schema = new Schema<Step3Data>(
  {
    groupStructureFile: { type: String },
    associatedPersonsFile: { type: String },
    associatedPersonsTable: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

// Step 4 Schema
const Step4Schema = new Schema<Step4Data>(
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

const ClientSchema = new Schema<ClientDoc>(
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

export const Client: Model<ClientDoc> =
  mongoose.models.Client || mongoose.model<ClientDoc>('Client', ClientSchema);
