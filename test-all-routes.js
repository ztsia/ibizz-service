#!/usr/bin/env node

/**
 * Comprehensive Route Testing Script
 * Tests all API routes to ensure they are properly registered
 */

const http = require('http');

const routes = [
  // Core User Management
  '/api/users',
  '/api/clients',
  '/api/action-logs',
  '/api/user-action-logs',
  
  // Tax Filing & Workflow
  '/api/tax-filings',
  '/api/tax-calculations',
  '/api/workflow-approvals',
  '/api/workflow-definitions',
  '/api/workflow-instances',
  '/api/workflow-step-executions',
  '/api/workflow-step-definitions',
  '/api/workflow-notifications',
  
  // Business Entity Management
  '/api/companies',
  '/api/llps',
  '/api/partnerships',
  
  // Financial Data
  '/api/income',
  '/api/deductions',
  '/api/assets',
  '/api/dependents',
  '/api/financial-statements',
  
  // Document Management
  '/api/documents',
  '/api/ssm-documents',
  '/api/client-history',
  
  // AI Integration
  '/api/ai-workflow-states',
  '/api/ai-document-analysis',
  '/api/ai-interaction-logs',
  '/api/ai-step-assistance',
  
  // Compliance & Reporting
  '/api/lhdn-submissions',
  '/api/reports',
  '/api/tax-forms',
  '/api/form-c',
  '/api/form-fields',
  '/api/tax-rules',
  
  // System Administration
  '/api/audit-logs',
  '/api/notifications',
  '/api/credit-transactions',
  '/api/user-credit-history',
  '/api/e-invoices'
];

const testRoute = (route) => {
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: route,
      method: 'GET',
      timeout: 5000
    };

    const req = http.request(options, (res) => {
      resolve({
        route,
        status: res.statusCode,
        working: res.statusCode !== 404
      });
    });

    req.on('error', () => {
      resolve({
        route,
        status: 'ERROR',
        working: false
      });
    });

    req.on('timeout', () => {
      resolve({
        route,
        status: 'TIMEOUT',
        working: false
      });
    });

    req.end();
  });
};

const testAllRoutes = async () => {
  console.log('🧪 Testing all API routes...');
  console.log('=' .repeat(50));
  
  const results = [];
  
  for (const route of routes) {
    const result = await testRoute(route);
    results.push(result);
    
    const status = result.working ? '✅' : '❌';
    const statusCode = result.status === 401 ? '401 (Auth Required)' : 
                      result.status === 404 ? '404 (Not Found)' : 
                      result.status;
    
    console.log(`${status} ${route.padEnd(35)} - ${statusCode}`);
  }
  
  console.log('=' .repeat(50));
  
  const working = results.filter(r => r.working).length;
  const total = results.length;
  const percentage = Math.round((working / total) * 100);
  
  console.log(`📊 Summary: ${working}/${total} routes working (${percentage}%)`);
  
  if (percentage === 100) {
    console.log('🎉 All routes are properly registered!');
  } else {
    console.log('⚠️  Some routes need attention:');
    results.filter(r => !r.working).forEach(r => {
      console.log(`   - ${r.route} (${r.status})`);
    });
  }
  
  return { working, total, percentage };
};

if (require.main === module) {
  testAllRoutes().catch(console.error);
}

module.exports = { testAllRoutes };