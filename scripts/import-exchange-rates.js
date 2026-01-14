/**
 * Import Exchange Rate Data Script
 * 
 * Imports exchange rate data into the 'foreign-exchange-rate' lookup table.
 * 
 * Usage:
 *   node scripts/import-exchange-rates.js --file path/to/data.json
 *   node scripts/import-exchange-rates.js --month JANUARI --year 2026
 * 
 * Data format:
 * {
 *   "month": "JANUARI",
 *   "year": "2026",
 *   "exchangeRates": [
 *     {
 *       "currencyName": "US Dollar",
 *       "currencyCode": "USD",
 *       "exchangeRate": 4.144
 *     },
 *     ...
 *   ]
 * }
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const LookupService = require('../services/lookupService');

// ═══════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGODB_URL || 'mongodb://localhost:27017/ibizztax';
const LOOKUP_SLUG = 'foreign-exchange-rate';
const BATCH_SIZE = 10;
const DELAY_BETWEEN_BATCHES = 100; // milliseconds

// ═══════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseArgs() {
  const args = process.argv.slice(2);
  const fileArgIndex = args.findIndex((a) => a === '--file');
  const monthArgIndex = args.findIndex((a) => a === '--month');
  const yearArgIndex = args.findIndex((a) => a === '--year');
  
  if (fileArgIndex !== -1) {
    const filePath = args[fileArgIndex + 1];
    if (!filePath) {
      throw new Error('Missing file path after --file');
    }
    const absPath = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`File not found: ${absPath}`);
    }
    const raw = fs.readFileSync(absPath, 'utf-8');
    return JSON.parse(raw);
  }
  
  // If no file, check for inline month/year (for testing with hardcoded data)
  if (monthArgIndex !== -1 && yearArgIndex !== -1) {
    const month = args[monthArgIndex + 1];
    const year = args[yearArgIndex + 1];
    if (!month || !year) {
      throw new Error('Missing month or year value');
    }
    // Return a structure that indicates we need to use the hardcoded data
    return { month, year, useHardcoded: true };
  }
  
  throw new Error('Either --file <path> or --month <month> --year <year> must be provided');
}

// ═══════════════════════════════════════════════════════════════
// HARDCODED EXCHANGE RATE DATA
// ═══════════════════════════════════════════════════════════════

const HARDCODED_EXCHANGE_RATES = {
  month: "JANUARI",
  year: "2026",
  exchangeRates: [
    { currencyName: "Algerian Dinar", currencyCode: "DZD", exchangeRate: 0.0317 },
    { currencyName: "Argentine Peso", currencyCode: "ARS", exchangeRate: 0.0028 },
    { currencyName: "Australian Dollar", currencyCode: "AUD", exchangeRate: 2.7446 },
    { currencyName: "Bahraini Dinar", currencyCode: "BHD", exchangeRate: 10.8804 },
    { currencyName: "Bolivian Boliviano", currencyCode: "BOB", exchangeRate: 0.5982 },
    { currencyName: "Bosnia & Herzegovinan Marka", currencyCode: "BAM", exchangeRate: 2.4376 },
    { currencyName: "Brazil Real", currencyCode: "BRL", exchangeRate: 0.7547 },
    { currencyName: "British Pound", currencyCode: "GBP", exchangeRate: 5.5335 },
    { currencyName: "Brunei Dollar", currencyCode: "BND", exchangeRate: 3.2057 },
    { currencyName: "Burundian Franc", currencyCode: "BIF", exchangeRate: 0.0014 },
    { currencyName: "Canadian Dollar", currencyCode: "CAD", exchangeRate: 2.9953 },
    { currencyName: "China Renminbi", currencyCode: "CNY", exchangeRate: 0.5873 },
    { currencyName: "Croatian Kuna", currencyCode: "HRK", exchangeRate: 0.5827 },
    { currencyName: "Cypriot Pound", currencyCode: "CYP", exchangeRate: 10.3186 },
    { currencyName: "Czech Koruna", currencyCode: "CZK", exchangeRate: 0.1978 },
    { currencyName: "Djiboutian Franc", currencyCode: "DJF", exchangeRate: 0.0227 },
    { currencyName: "Egyptian Pound", currencyCode: "EGP", exchangeRate: 0.0864 },
    { currencyName: "Estonian Kroon", currencyCode: "EEK", exchangeRate: 0.3507 },
    { currencyName: "Ethiopian Birr", currencyCode: "ETB", exchangeRate: 0.0265 },
    { currencyName: "Euro", currencyCode: "EUR", exchangeRate: 4.8461 },
    { currencyName: "Fiji Dollar", currencyCode: "FJD", exchangeRate: 1.8032 },
    { currencyName: "Georgian Lari", currencyCode: "GEL", exchangeRate: 1.5004 },
    { currencyName: "Ghana Cedi", currencyCode: "GHS", exchangeRate: 0.3565 },
    { currencyName: "Jamaica Dollar", currencyCode: "JMD", exchangeRate: 0.0258 },
    { currencyName: "Jordanian Dinar", currencyCode: "JOD", exchangeRate: 5.8449 },
    { currencyName: "Kuwaiti Dinar", currencyCode: "KWD", exchangeRate: 13.5044 },
    { currencyName: "Latvian Lat", currencyCode: "LVL", exchangeRate: 8.0773 },
    { currencyName: "Libyan Dinar", currencyCode: "LYD", exchangeRate: 0.7647 },
    { currencyName: "Lithuanian Litas", currencyCode: "LTL", exchangeRate: 1.4374 },
    { currencyName: "Malawi Kwacha", currencyCode: "MWK", exchangeRate: 0.0024 },
    { currencyName: "Maltese Lira", currencyCode: "MTL", exchangeRate: 13.9772 },
    { currencyName: "Manat Azerbaijan", currencyCode: "AZN", exchangeRate: 2.4063 },
    { currencyName: "Mexican Peso", currencyCode: "MXN", exchangeRate: 0.2264 },
    { currencyName: "Moldovan Leu", currencyCode: "MDL", exchangeRate: 0.241 },
    { currencyName: "Namibia Dollar", currencyCode: "NAD", exchangeRate: 0.2427 },
    { currencyName: "New Turkish Lira", currencyCode: "TRY", exchangeRate: 0.0962 },
    { currencyName: "New Zealand Dollar", currencyCode: "NZD", exchangeRate: 2.3944 },
    { currencyName: "Nigerian Naira", currencyCode: "NGN", exchangeRate: 0.0029 },
    { currencyName: "North Korea Won", currencyCode: "KPW", exchangeRate: 0 },
    { currencyName: "Omani Rial", currencyCode: "OMR", exchangeRate: 10.6541 },
    { currencyName: "Papua New Guinea Kina", currencyCode: "PGK", exchangeRate: 0.9345 },
    { currencyName: "Peruvian New Sol", currencyCode: "PEN", exchangeRate: 1.2189 },
    { currencyName: "Polish Zloty", currencyCode: "PLN", exchangeRate: 1.1362 },
    { currencyName: "Qatari Riyal", currencyCode: "QAR", exchangeRate: 1.1256 },
    { currencyName: "Rwandan Franc", currencyCode: "RWF", exchangeRate: 0.0028 },
    { currencyName: "Serbian Dinar", currencyCode: "RSD", exchangeRate: 0.0409 },
    { currencyName: "Shilling Tanzanian", currencyCode: "TZS", exchangeRate: 0.0017 },
    { currencyName: "Singapore Dollar", currencyCode: "SGD", exchangeRate: 3.2057 },
    { currencyName: "South African Rand", currencyCode: "ZAR", exchangeRate: 0.2452 },
    { currencyName: "Sudanese Pound", currencyCode: "SDG", exchangeRate: 0.0073 },
    { currencyName: "Swiss Franc", currencyCode: "CHF", exchangeRate: 5.1895 },
    { currencyName: "Syrian Pound", currencyCode: "SYP", exchangeRate: 0.0004 },
    { currencyName: "Tunisian Dinar", currencyCode: "TND", exchangeRate: 1.4054 },
    { currencyName: "Turkmenistan Manat", currencyCode: "TMT", exchangeRate: 1.1568 },
    { currencyName: "Ukraine Hryvnia", currencyCode: "UAH", exchangeRate: 0.0968 },
    { currencyName: "US Dollar", currencyCode: "USD", exchangeRate: 4.144 },
    { currencyName: "Uzbekistan Sum", currencyCode: "UZS", exchangeRate: 0.0003 },
    { currencyName: "Venezuela Bolivar Fuerte", currencyCode: "VEF", exchangeRate: 1.5569 },
    { currencyName: "Yemeni Rial", currencyCode: "YER", exchangeRate: 0.0172 },
    { currencyName: "Zimbabwe Gold", currencyCode: "ZWG", exchangeRate: 0.1599 },
    { currencyName: "Bangladesh Taka", currencyCode: "BDT", exchangeRate: 0.033915 },
    { currencyName: "Bhutan Ngultrum", currencyCode: "BTN", exchangeRate: 0.045554 },
    { currencyName: "CFA Franc Benin", currencyCode: "XAF", exchangeRate: 0.007318 },
    { currencyName: "CFA Franc Cameroon", currencyCode: "XAF", exchangeRate: 0.007318 },
    { currencyName: "CFA Franc Mali", currencyCode: "XAF", exchangeRate: 0.007318 },
    { currencyName: "Chilean Peso", currencyCode: "CLP", exchangeRate: 0.004472 },
    { currencyName: "Colombian Peso", currencyCode: "COP", exchangeRate: 0.001076 },
    { currencyName: "Danish Krone", currencyCode: "DKK", exchangeRate: 0.648802 },
    { currencyName: "Ecuadorean Sucre", currencyCode: "ECS", exchangeRate: 0.000165 },
    { currencyName: "Gambian Dalasi", currencyCode: "GMD", exchangeRate: 0.055483 },
    { currencyName: "Guinea Franc", currencyCode: "GNF", exchangeRate: 0.000472 },
    { currencyName: "Hong Kong Dollar", currencyCode: "HKD", exchangeRate: 0.532545 },
    { currencyName: "Hungarian Forint", currencyCode: "HUF", exchangeRate: 0.012484 },
    { currencyName: "Indian Rupee", currencyCode: "INR", exchangeRate: 0.046034 },
    { currencyName: "Indonesian Rupiah", currencyCode: "IDR", exchangeRate: 0.000248 },
    { currencyName: "Iranian Rial", currencyCode: "IRR", exchangeRate: 0.000099 },
    { currencyName: "Iraqi Dinar", currencyCode: "IQD", exchangeRate: 0.003132 },
    { currencyName: "Japanese Yen", currencyCode: "JPY", exchangeRate: 0.026607 },
    { currencyName: "Kazakhstan Tenge", currencyCode: "KZT", exchangeRate: 0.008002 },
    { currencyName: "Kenyan Shilling", currencyCode: "KES", exchangeRate: 0.032097 },
    { currencyName: "Laos New Kip", currencyCode: "LAK", exchangeRate: 0.00019 },
    { currencyName: "Lebanese Pound", currencyCode: "LBP", exchangeRate: 0.000046 },
    { currencyName: "Mauritius Rupee", currencyCode: "MUR", exchangeRate: 0.089302 },
    { currencyName: "Moroccan Dirham", currencyCode: "MAD", exchangeRate: 0.446161 },
    { currencyName: "Myanmar Kyat", currencyCode: "MMK", exchangeRate: 0.001979 },
    { currencyName: "Nepal Rupee", currencyCode: "NPR", exchangeRate: 0.028473 },
    { currencyName: "New Romanian Leu", currencyCode: "RON", exchangeRate: 0.942762 },
    { currencyName: "Norwegian Krone", currencyCode: "NOK", exchangeRate: 0.409438 },
    { currencyName: "Pakistani Rupee", currencyCode: "PKR", exchangeRate: 0.014747 },
    { currencyName: "Paraguay Guarani", currencyCode: "PYG", exchangeRate: 0.000602 },
    { currencyName: "Pataca Macau", currencyCode: "MOP", exchangeRate: 0.511745 },
    { currencyName: "Philippines Peso", currencyCode: "PHP", exchangeRate: 0.070406 },
    { currencyName: "Russian Ruble", currencyCode: "RUB", exchangeRate: 0.05229 },
    { currencyName: "Saudi Riyal", currencyCode: "SAR", exchangeRate: 1.104467 },
    { currencyName: "South Korean Won", currencyCode: "KRW", exchangeRate: 0.002815 },
    { currencyName: "Sri Lankan Rupee", currencyCode: "LKR", exchangeRate: 0.013411 },
    { currencyName: "Swedish Krona", currencyCode: "SEK", exchangeRate: 0.444409 },
    { currencyName: "Taiwan Dollar", currencyCode: "TWD", exchangeRate: 0.132057 },
    { currencyName: "Thai Baht", currencyCode: "THB", exchangeRate: 0.130857 },
    { currencyName: "UAE Dirham", currencyCode: "AED", exchangeRate: 1.116962 },
    { currencyName: "Ugandan Shilling", currencyCode: "UGX", exchangeRate: 0.001151 },
    { currencyName: "Uruguay Peso", currencyCode: "UYU", exchangeRate: 0.104661 },
    { currencyName: "Venezuela Bolivar (Soberano)", currencyCode: "VES", exchangeRate: 0.015108 },
    { currencyName: "Vietnam Dong", currencyCode: "VND", exchangeRate: 0.000156 }
  ]
};

// ═══════════════════════════════════════════════════════════════
// IMPORT FUNCTION
// ═══════════════════════════════════════════════════════════════

async function importExchangeRates(data) {
  const { month, year, exchangeRates } = data;
  
  if (!month || !year || !Array.isArray(exchangeRates)) {
    throw new Error('Invalid data format. Expected: { month, year, exchangeRates: [...] }');
  }

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  EXCHANGE RATE IMPORT');
  console.log(`  Lookup: ${LOOKUP_SLUG}`);
  console.log(`  Month: ${month}`);
  console.log(`  Year: ${year}`);
  console.log(`  Total Rates: ${exchangeRates.length}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  // Connect to MongoDB
  console.log('🔌 Connecting to MongoDB...');
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  const lookupService = new LookupService();
  
  // Verify lookup table exists
  const lookupGroup = await lookupService.getGroup(LOOKUP_SLUG);
  if (!lookupGroup) {
    throw new Error(`Lookup table "${LOOKUP_SLUG}" not found. Please create it first.`);
  }
  console.log(`✅ Found lookup table: ${lookupGroup.title}\n`);

  const results = {
    success: 0,
    failed: 0,
    errors: []
  };

  // Process in batches
  for (let i = 0; i < exchangeRates.length; i += BATCH_SIZE) {
    const batch = exchangeRates.slice(i, i + BATCH_SIZE);
    const batchPromises = batch.map(async (rate, batchIndex) => {
      const globalIndex = i + batchIndex;
      try {
        // Map data to lookup item format
        // Field names match the actual schema: month, year, currency_name, currency_code, conversion_rate
        const payload = {
          month: month,
          year: year,
          currency_name: rate.currencyName,
          currency_code: rate.currencyCode,
          conversion_rate: rate.exchangeRate, // Note: schema uses 'conversion_rate' not 'exchange_rate'
        };

        await lookupService.createItem(LOOKUP_SLUG, payload);
        results.success++;
        
        const percentage = (((globalIndex + 1) / exchangeRates.length) * 100).toFixed(1);
        console.log(`  ✓ [${globalIndex + 1}/${exchangeRates.length}] (${percentage}%) ${rate.currencyCode}: ${rate.currencyName}`);
      } catch (error) {
        results.failed++;
        const errorMessage = error.message || 'Unknown error';
        results.errors.push({
          index: globalIndex,
          currencyCode: rate.currencyCode,
          error: errorMessage,
        });
        
        const percentage = (((globalIndex + 1) / exchangeRates.length) * 100).toFixed(1);
        console.log(`  ✗ [${globalIndex + 1}/${exchangeRates.length}] (${percentage}%) ${rate.currencyCode}: ${errorMessage}`);
      }
    });

    await Promise.all(batchPromises);

    // Delay between batches
    if (i + BATCH_SIZE < exchangeRates.length && DELAY_BETWEEN_BATCHES > 0) {
      await sleep(DELAY_BETWEEN_BATCHES);
    }
  }

  // Summary
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  IMPORT COMPLETE');
  console.log(`  Successfully imported: ${results.success}`);
  console.log(`  Failed: ${results.failed}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  if (results.errors.length > 0) {
    console.log('Errors encountered:');
    results.errors.forEach((err) => {
      console.log(`  - [${err.currencyCode}] ${err.error}`);
    });
    console.log('');
  }

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB\n');

  return results;
}

// ═══════════════════════════════════════════════════════════════
// MAIN EXECUTION
// ═══════════════════════════════════════════════════════════════

async function main() {
  try {
    let data = parseArgs();
    
    // If useHardcoded flag is set, use the hardcoded data
    if (data.useHardcoded) {
      data = {
        month: data.month,
        year: data.year,
        exchangeRates: HARDCODED_EXCHANGE_RATES.exchangeRates
      };
    }
    
    await importExchangeRates(data);
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Import failed:', error.message);
    console.error(error.stack);
    try {
      await mongoose.disconnect();
    } catch {}
    process.exit(1);
  }
}

// Run import
main();
