import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  listClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
} from '../repository/ClientRepository';
import { Client } from '../models/Client';

const router = express.Router();

/**
 * Transform client document to response format
 */
function transformClientToResponse(client: any) {
  // Merge step1 data if exists, otherwise use list view fields
  const merged = {
    id: client._id.toString(),
    name: client.name || '',
    email: client.email || '',
    contactNumber: client.contactNumber || '',
    company: client.company || '',
    industry: client.industry || '',
    website: client.website || '',
    address: client.address || '',
    city: client.city || '',
    country: client.country || '',
    description: client.description || '',
    status: client.status || 'ACTIVE',
    image: client.image || '',
    createdTime: client.createdAt
      ? new Date(client.createdAt).toISOString().slice(0, 19).replace('T', ' ')
      : '',
    lastModifiedTime: client.updatedAt
      ? new Date(client.updatedAt).toISOString().slice(0, 19).replace('T', ' ')
      : '',
    lastContactTime: client.lastContactTime
      ? new Date(client.lastContactTime)
          .toISOString()
          .slice(0, 19)
          .replace('T', ' ')
      : '',
    // Include step data for forms
    ...client.step1,
    ...client.step2,
    ...client.step3,
    ...client.step4,
  };

  return merged;
}

function formatDate(value?: Date | string | null) {
  if (!value) {
    return '';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function parseFinancialPeriod(period?: string) {
  if (!period) {
    return { start: '', end: '' };
  }
  const [start = '', end = ''] = period.split('to').map((part) => part.trim());
  return { start, end };
}

function transformClientToEnhancedResponse(client: any) {
  const step1 = client.step1 || {};
  const step2 = client.step2 || {};
  const step3 = client.step3 || {};
  const step4 = client.step4 || {};

  const { start: financialStart, end: financialEnd } = parseFinancialPeriod(
    step1.financialPeriod,
  );

  const registeredAddress = {
    address: step1.street || client.address || '',
    city: step1.city || client.city || '',
    state: step1.province || '',
    postcode: step1.postalCode || '',
    country: step1.country || client.country || '',
  };

  const contactDetails = {
    phone: step1.contactPhone || client.contactNumber || '',
    fax: step1.contactFax || '',
    email: step1.contactEmail || client.email || '',
    website: step1.website || client.website || '',
  };

  const enhanced = {
    id: client._id.toString(),
    basicParticulars: {
      companyName: step1.companyName || client.company || '',
      registrationNumber: step1.companyRegistrationNumber || '',
      incorporationDate: '',
      companyType: (step1.companyType as string) || 'SDN BHD',
      businessRegistrationNumber: step1.companyRegistrationNumber || '',
      taxIdentificationNumber: step1.taxReferenceNo || '',
      ssmNumber: step1.companyRegistrationNumber || '',
    },
    companyParticulars: {
      registeredAddress,
      businessAddress: registeredAddress,
      contactDetails,
      msicCode: step1.businessCode || '',
      msicDescription: step1.businessActivity || '',
      principalActivities: step1.businessActivity || '',
      businessNature: step1.characterizationOfBusinessActivity || '',
      paidUpCapital: Number(step2.paidUpCapital) || 0,
      authorizedCapital: Number(step2.authorizedCapital) || 0,
      financialYearEnd: financialEnd,
      commencementDate: financialStart,
    },
    auditorParticulars: step3.auditorParticulars || undefined,
    taxAgentParticulars: step3.taxAgentParticulars || undefined,
    financialData: {
      revenue: Number(step4.revenue) || 0,
      grossProfit: Number(step4.grossProfit) || 0,
      netProfit: Number(step4.netProfit) || 0,
      totalAssets: Number(step4.totalAssets) || 0,
      totalLiabilities: Number(step4.totalLiabilities) || 0,
      shareholdersEquity: Number(step4.shareholdersEquity) || 0,
      cashFlow: Number(step4.cashFlow) || 0,
      previousYearRevenue: Number(step4.previousYearRevenue) || 0,
      previousYearProfit: Number(step4.previousYearProfit) || 0,
    },
    taxInformation: {
      previousYearTaxPaid: Number(step4.previousYearTaxPaid) || 0,
      estimatedTaxPayable: Number(step4.estimatedTaxPayable) || 0,
      installmentPayments: Number(step4.installmentPayments) || 0,
      taxExemptions: Array.isArray(step4.taxExemptions)
        ? step4.taxExemptions
        : [],
      incentivesApplied: Array.isArray(step4.incentivesApplied)
        ? step4.incentivesApplied
        : [],
      witholdingTaxPaid: Number(step4.witholdingTaxPaid) || 0,
      cp204A: step4.cp204A ? Number(step4.cp204A) : undefined,
      cp204: step4.cp204 ? Number(step4.cp204) : undefined,
    },
    status: client.status || 'ACTIVE',
    createdTime: formatDate(client.createdAt),
    lastModifiedTime: formatDate(client.updatedAt),
    lastContactTime: formatDate(client.lastContactTime),
    image: client.image || undefined,
  };

  return enhanced;
}

/**
 * GET /api/clients
 * Returns enhanced client list with filtering and pagination from database
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      page = '1',
      pageSize = '10',
      name = '',
      company = '',
      email = '',
      city = '',
      country = '',
      status = '',
      industry = '',
    } = (req.query || {}) as Record<string, string>;

    // Build filters
    const filters: any = {
      page: Number(page),
      pageSize: Number(pageSize),
    };

    if (name) filters.name = name;
    if (company) filters.company = company;
    if (email) filters.email = email;
    if (city) filters.city = city;
    if (country) filters.country = country;
    if (status) filters.status = status;
    if (industry) filters.industry = industry;

    // Query database
    const result = await listClients(filters);

    // Transform response to match frontend expectations
    const items = result.items.map(transformClientToResponse);

    res.json({ items, total: result.total });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/clients
 * Returns client list for workflow modules
 */
router.get(
  '/enhanced',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        page = '1',
        pageSize = '10',
        companyName = '',
        email = '',
        city = '',
        state = '',
        status = '',
        msicCode = '',
        businessNature = '',
      } = (req.query || {}) as Record<string, string>;

      const pageNumber = Math.max(1, Number(page) || 1);
      const pageSizeNumber = Math.max(1, Math.min(100, Number(pageSize) || 10));

      const query: Record<string, any> = {};

      if (companyName) {
        query.company = { $regex: companyName, $options: 'i' };
      }
      if (email) {
        query.email = { $regex: email, $options: 'i' };
      }
      if (city) {
        query.city = { $regex: city, $options: 'i' };
      }
      if (status) {
        query.status = status;
      }
      if (state) {
        query['step1.province'] = { $regex: state, $options: 'i' };
      }
      if (msicCode) {
        query['step1.businessCode'] = { $regex: msicCode, $options: 'i' };
      }
      if (businessNature) {
        query['step1.businessActivity'] = {
          $regex: businessNature,
          $options: 'i',
        };
      }

      const [items, total] = await Promise.all([
        Client.find(query)
          .sort({ company: 1 })
          .skip((pageNumber - 1) * pageSizeNumber)
          .limit(pageSizeNumber)
          .lean(),
        Client.countDocuments(query),
      ]);

      const enhancedItems = items.map(transformClientToEnhancedResponse);
      res.json({ items: enhancedItems, total });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * GET /api/clients/:id
 * Get a single client by ID
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'Client ID is required' });
    }
    const client = await getClientById(id);
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.json(transformClientToResponse(client));
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/clients
 * Create a new client
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const client = await createClient(req.body);
    res.status(201).json(transformClientToResponse(client));
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/clients/:id
 * Update an existing client
 */
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'Client ID is required' });
    }
    const client = await updateClient(id, req.body);
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.json(transformClientToResponse(client));
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/clients/:id
 * Delete a client
 */
router.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      if (!id) {
        return res.status(400).json({ error: 'Client ID is required' });
      }
      await deleteClient(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },
);

export default router;
