import mongoose from 'mongoose';
import Joi from 'joi';
import { Client } from '../models/Client';
import type { ClientDoc } from '../models/Client';
import { logger } from '../logger';
import { dbOpHistogram } from '../metrics';

// Validation schemas for each step
const step1Schema = Joi.object({
  companyName: Joi.string().required(),
  companyRegistrationNumber: Joi.string().required(),
  characterizationOfBusinessActivity: Joi.string().required(),
  taxReferenceNo: Joi.string().allow('').optional(),
  businessActivity: Joi.string().allow('').optional(),
  businessCode: Joi.string().allow('').optional(),
  financialPeriod: Joi.string().allow('').optional(),
  website: Joi.string().uri().allow('').optional(),
  contactPerson: Joi.string().required(),
  contactEmail: Joi.string().email().required(),
  contactPhone: Joi.string().required(),
  contactFax: Joi.string().allow('').optional(),
  street: Joi.string().allow('').optional(),
  city: Joi.string().allow('').optional(),
  province: Joi.string().allow('').optional(),
  postalCode: Joi.string().allow('').optional(),
  country: Joi.string().allow('').optional(),
  currency: Joi.string().allow('').optional(),
  managementStructureText: Joi.string().allow('').optional(),
});

const step2Schema = Joi.object({
  localOrgChartFile: Joi.string().allow('').optional(),
  departmentsFile: Joi.string().allow('').optional(),
  departmentsTable: Joi.array().optional(),
  totalHeadcount: Joi.number().optional(),
  businessActivitiesOverview: Joi.string().allow('').optional(),
});

const step3Schema = Joi.object({
  groupStructureFile: Joi.string().allow('').optional(),
  associatedPersonsFile: Joi.string().allow('').optional(),
  associatedPersonsTable: Joi.array().optional(),
});

const step4Schema = Joi.object({
  groupHistory: Joi.string().allow('').optional(),
  productsAndServices: Joi.string().allow('').optional(),
  geographicMarkets: Joi.string().allow('').optional(),
  supplyChains: Joi.string().allow('').optional(),
  restructuring: Joi.string().allow('').optional(),
  interEntityFinancialActivities: Joi.string().allow('').optional(),
  centralFinancingEntity: Joi.string().allow('').optional(),
  transferPricingPolicy: Joi.string().allow('').optional(),
});

// Main client validation schema
export const clientSchema = Joi.object({
  // List view fields
  name: Joi.string().optional(),
  email: Joi.string().email().optional(),
  contactNumber: Joi.string().optional(),
  company: Joi.string().optional(),
  industry: Joi.string().optional(),
  website: Joi.string().uri().allow('').optional(),
  address: Joi.string().allow('').optional(),
  city: Joi.string().allow('').optional(),
  country: Joi.string().allow('').optional(),
  description: Joi.string().allow('').optional(),
  status: Joi.string().valid('ACTIVE', 'INACTIVE').default('ACTIVE'),
  image: Joi.string().allow('').optional(),
  lastContactTime: Joi.date().optional(),

  // Step data
  step1: step1Schema.optional(),
  step2: step2Schema.optional(),
  step3: step3Schema.optional(),
  step4: step4Schema.optional(),

  // UI form fields (will be mapped)
  companyName: Joi.string().optional(),
  companyRegistrationNumber: Joi.string().optional(),
  characterizationOfBusinessActivity: Joi.string().optional(),
  taxReferenceNo: Joi.string().allow('').optional(),
  businessActivity: Joi.string().allow('').optional(),
  businessCode: Joi.string().allow('').optional(),
  financialPeriod: Joi.any().optional(),
  contactPerson: Joi.string().optional(),
  contactEmail: Joi.string().email().optional(),
  contactPhone: Joi.string().optional(),
  contactFax: Joi.string().allow('').optional(),
  street: Joi.string().allow('').optional(),
  province: Joi.string().allow('').optional(),
  postalCode: Joi.string().allow('').optional(),
  currency: Joi.string().allow('').optional(),
  managementStructureText: Joi.string().allow('').optional(),
  localOrgChartFile: Joi.any().optional(),
  departmentsFile: Joi.any().optional(),
  departmentsTable: Joi.any().optional(),
  totalHeadcount: Joi.number().optional(),
  businessActivitiesOverview: Joi.string().allow('').optional(),
  groupStructureFile: Joi.any().optional(),
  associatedPersonsFile: Joi.any().optional(),
  associatedPersonsTable: Joi.any().optional(),
  groupHistory: Joi.string().allow('').optional(),
  productsAndServices: Joi.string().allow('').optional(),
  geographicMarkets: Joi.string().allow('').optional(),
  supplyChains: Joi.string().allow('').optional(),
  restructuring: Joi.string().allow('').optional(),
  interEntityFinancialActivities: Joi.string().allow('').optional(),
  centralFinancingEntity: Joi.string().allow('').optional(),
  transferPricingPolicy: Joi.string().allow('').optional(),
}).unknown(true); // Allow unknown fields from UI

export interface CreateClientData {
  // List view fields
  name?: string;
  email?: string;
  contactNumber?: string;
  company?: string;
  industry?: string;
  website?: string;
  address?: string;
  city?: string;
  country?: string;
  description?: string;
  status?: 'ACTIVE' | 'INACTIVE';
  image?: string;
  lastContactTime?: Date;

  // UI form fields (flat structure from form)
  [key: string]: any;
}

export interface ListClientsFilters {
  name?: string;
  company?: string;
  email?: string;
  city?: string;
  country?: string;
  status?: string;
  industry?: string;
  page?: number;
  pageSize?: number;
}

/**
 * Transform UI form data to database structure
 */
function transformFormData(data: any): any {
  // Extract step 1 fields
  const step1Fields = [
    'companyName',
    'companyRegistrationNumber',
    'characterizationOfBusinessActivity',
    'taxReferenceNo',
    'businessActivity',
    'businessCode',
    'financialPeriod',
    'website',
    'contactPerson',
    'contactEmail',
    'contactPhone',
    'contactFax',
    'street',
    'city',
    'province',
    'postalCode',
    'country',
    'currency',
    'managementStructureText',
  ];

  const step2Fields = [
    'localOrgChartFile',
    'departmentsFile',
    'departmentsTable',
    'totalHeadcount',
    'businessActivitiesOverview',
  ];

  const step3Fields = [
    'groupStructureFile',
    'associatedPersonsFile',
    'associatedPersonsTable',
  ];

  const step4Fields = [
    'groupHistory',
    'productsAndServices',
    'geographicMarkets',
    'supplyChains',
    'restructuring',
    'interEntityFinancialActivities',
    'centralFinancingEntity',
    'transferPricingPolicy',
  ];

  const result: any = {
    status: data.status || 'ACTIVE',
    image: data.image,
    lastContactTime: data.lastContactTime,
  };

  // Build step1 object if any step1 field exists
  const step1Data: any = {};
  let hasStep1Data = false;
  step1Fields.forEach((field) => {
    if (data[field] !== undefined) {
      step1Data[field] = data[field];
      hasStep1Data = true;
    }
  });

  if (hasStep1Data) {
    result.step1 = step1Data;
    // Map to list view fields
    result.name = data.contactPerson || data.name;
    result.email = data.contactEmail || data.email;
    result.contactNumber = data.contactPhone || data.contactNumber;
    result.company = data.companyName || data.company;
    result.industry = data.characterizationOfBusinessActivity || data.industry;
    result.website = data.website;
    result.address = data.street || data.address;
    result.city = data.city;
    result.country = data.country;
  } else {
    // If no step1 data, use direct list view fields
    result.name = data.name;
    result.email = data.email;
    result.contactNumber = data.contactNumber;
    result.company = data.company;
    result.industry = data.industry;
    result.website = data.website;
    result.address = data.address;
    result.city = data.city;
    result.country = data.country;
  }

  result.description = data.description;

  // Build step2 object if any step2 field exists
  const step2Data: any = {};
  let hasStep2Data = false;
  step2Fields.forEach((field) => {
    if (data[field] !== undefined) {
      step2Data[field] = data[field];
      hasStep2Data = true;
    }
  });
  if (hasStep2Data) result.step2 = step2Data;

  // Build step3 object if any step3 field exists
  const step3Data: any = {};
  let hasStep3Data = false;
  step3Fields.forEach((field) => {
    if (data[field] !== undefined) {
      step3Data[field] = data[field];
      hasStep3Data = true;
    }
  });
  if (hasStep3Data) result.step3 = step3Data;

  // Build step4 object if any step4 field exists
  const step4Data: any = {};
  let hasStep4Data = false;
  step4Fields.forEach((field) => {
    if (data[field] !== undefined) {
      step4Data[field] = data[field];
      hasStep4Data = true;
    }
  });
  if (hasStep4Data) result.step4 = step4Data;

  return result;
}

/**
 * Create a client document.
 */
export async function createClient(data: CreateClientData): Promise<ClientDoc> {
  const { error } = clientSchema.validate(data);
  if (error) {
    throw Object.assign(new Error('Validation failed'), {
      status: 400,
      details: error.details,
    });
  }

  const transformedData = transformFormData(data);

  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      const doc = await Client.create([transformedData], { session });
      if (!doc || !doc[0]) {
        throw new Error('Failed to create client');
      }
      logger.info('Client created', {
        clientId: doc[0]._id,
        companyName: doc[0].company || 'Unknown',
      });
      return doc[0] as ClientDoc;
    });
    end();
    if (!result) {
      throw new Error('Transaction failed');
    }
    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Read a client document by id.
 */
export async function getClientById(id: string): Promise<ClientDoc | null> {
  const end = dbOpHistogram.startTimer();
  const doc = await Client.findById(id).lean();
  end();
  return doc as ClientDoc | null;
}

/**
 * List clients with filtering and pagination.
 */
export async function listClients(
  filters: ListClientsFilters = {},
): Promise<{ items: ClientDoc[]; total: number }> {
  const end = dbOpHistogram.startTimer();

  // Build query
  const query: any = {};

  if (filters.name) {
    query.name = { $regex: filters.name, $options: 'i' };
  }

  if (filters.company) {
    query.company = { $regex: filters.company, $options: 'i' };
  }

  if (filters.email) {
    query.email = { $regex: filters.email, $options: 'i' };
  }

  if (filters.city) {
    query.city = { $regex: filters.city, $options: 'i' };
  }

  if (filters.country) {
    query.country = { $regex: filters.country, $options: 'i' };
  }

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.industry) {
    query.industry = { $regex: filters.industry, $options: 'i' };
  }

  // Pagination
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.max(1, Math.min(100, filters.pageSize || 10));
  const skip = (page - 1) * pageSize;

  // Execute query
  const [items, total] = await Promise.all([
    Client.find(query).sort({ company: 1 }).skip(skip).limit(pageSize).lean(),
    Client.countDocuments(query),
  ]);

  end();
  return { items: items as unknown as ClientDoc[], total };
}

/**
 * Update a client document.
 */
export async function updateClient(
  id: string,
  data: Partial<CreateClientData>,
): Promise<ClientDoc | null> {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      const existing = await Client.findById(id).session(session);
      if (!existing) {
        throw Object.assign(new Error('Client not found'), { status: 404 });
      }

      const transformedData = transformFormData(data);

      // Update fields
      Object.assign(existing, transformedData);

      const saved = await existing.save({ session });
      logger.info('Client updated', { id });
      return saved as ClientDoc;
    });
    end();
    return result || null;
  } finally {
    await session.endSession();
  }
}

/**
 * Delete a client document by id.
 */
export async function deleteClient(id: string): Promise<boolean> {
  const session = await mongoose.startSession();
  try {
    const end = dbOpHistogram.startTimer();
    const result = await session.withTransaction(async () => {
      const res = await Client.findByIdAndDelete(id).session(session);
      if (!res) {
        throw Object.assign(new Error('Client not found'), { status: 404 });
      }
      logger.info('Client deleted', { id });
      return true;
    });
    end();
    return result;
  } finally {
    await session.endSession();
  }
}
