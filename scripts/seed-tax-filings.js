import mongoose from 'mongoose';
import { connectWithRetry, disconnect } from '../db.js';
import { Client } from '../models/Client.js';
import { createTaxFiling } from '../repository/TaxFilingRepository.js';
import {
  upsertAdjustmentsByTaxFilingId,
} from '../repository/TaxFilingAdjustmentsRepository.js';
import {
  upsertDividendsByTaxFilingId,
} from '../repository/TaxFilingDividendsRepository.js';
import { logger } from '../logger.js';

async function seed() {
  try {
    await connectWithRetry();

    // Clear existing sample data (optional and conservative: filter by company prefix)
    const companyPrefix = 'Sample Co ';
    await Client.deleteMany({ company: { $regex: `^${companyPrefix}` } });

    // Create a sample client
    const client = await Client.create({
      name: 'Jane Doe',
      email: 'jane.doe@example.com',
      contactNumber: '+60-1234-5678',
      company: `${companyPrefix}A`,
      industry: 'Consulting',
      website: 'https://example.com',
      address: '123 Sample Street',
      city: 'Kuala Lumpur',
      country: 'Malaysia',
      description: 'Seeded sample client for tax filings',
      status: 'ACTIVE',
      step1: {
        companyName: `${companyPrefix}A`,
        companyRegistrationNumber: 'REG-123456',
        characterizationOfBusinessActivity: 'Professional consulting services',
        taxReferenceNo: 'TRN-987654',
        businessActivity: 'Consulting',
        businessCode: '70201',
        financialPeriod: '01/01/2024 - 31/12/2024',
        website: 'https://example.com',
        contactPerson: 'Jane Doe',
        contactEmail: 'jane.doe@example.com',
        contactPhone: '+60-1234-5678',
        street: '123 Sample Street',
        city: 'Kuala Lumpur',
        province: 'WP Kuala Lumpur',
        postalCode: '50000',
        country: 'Malaysia',
        currency: 'MYR',
      },
    });

    // Create a sample tax filing payload (this gets encrypted inside repository)
    const taxYear = 2024;
    const financials = {
      filingType: 'Form C',
      status: 'draft',
      workflowStep: 'upload',
      uploadedFiles: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: 'seed-script',
      // Minimal structure that matches your FE expectations
      selectedClient: {
        id: client._id.toString(),
        basicParticulars: {
          companyName: client.company,
          registrationNumber: client.step1?.companyRegistrationNumber || '',
          incorporationDate: '',
          companyType: '',
          businessRegistrationNumber:
            client.step1?.companyRegistrationNumber || '',
          taxIdentificationNumber: client.step1?.taxReferenceNo || '',
          ssmNumber: client.step1?.companyRegistrationNumber || '',
        },
      },
    };

    const taxFilingDoc = await createTaxFiling({
      clientId: client._id.toString(),
      year: taxYear,
      status: 'draft',
      financials,
      notes: 'Seeded tax filing with sample adjustments and dividends.',
    });

    // Seed adjustments for this tax filing
    const taxFilingId = taxFilingDoc._id;
    await upsertAdjustmentsByTaxFilingId(taxFilingId, {
      disallowableExpenses: [
        {
          description: 'Private motor vehicle expenses',
          amount: 5000,
          type: 'disallowable',
          section: '39(1)(k)',
          editable: true,
        },
        {
          description: 'Non-deductible entertainment',
          amount: 3000,
          type: 'disallowable',
          section: '39(1)(l)',
          editable: true,
        },
      ],
      claimOnDeduction: [
        {
          description: 'Capital allowance – office equipment',
          amount: 8000,
          type: 'claimable',
          section: 'Schedule 3',
          editable: true,
        },
      ],
    });

    // Seed dividend income items for this tax filing
    await upsertDividendsByTaxFilingId(taxFilingId, [
      {
        nameOfCorporation: 'Bluechip Holdings Berhad',
        warrantNo: 'WH-2024-001',
        date: '2024-03-15',
        yearEndDate: '2023-12-31',
        gross: 10000,
        taxRate: 10,
        taxAtSource: 1000,
        net: 9000,
        regrossRate: 11.11,
        reitTaxable: false,
        singleTierDividend: true,
      },
      {
        nameOfCorporation: 'REIT Income Trust',
        warrantNo: 'WH-2024-002',
        date: '2024-06-10',
        yearEndDate: '2023-12-31',
        gross: 5000,
        taxRate: 10,
        taxAtSource: 500,
        net: 4500,
        regrossRate: 11.11,
        reitTaxable: true,
        singleTierDividend: false,
      },
    ]);

    logger.info('Seeded tax filing, adjustments and dividends', {
      clientId: client._id.toString(),
      taxFilingId: taxFilingId.toString(),
      year: taxYear,
    });

    console.log('Seed completed successfully.');
  } catch (error) {
    console.error('Seed failed:', error);
  } finally {
    await disconnect();
    await mongoose.disconnect();
  }
}

seed();


