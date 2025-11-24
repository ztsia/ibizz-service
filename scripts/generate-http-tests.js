const fs = require('fs');
const path = require('path');
// Configuration
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUTPUT_DIR = path.join(__dirname, '..', 'http-tests');
const ROUTES_DIR = path.join(__dirname, '..', 'src', 'routes');
const CONTROLLERS_DIR = path.join(__dirname, '..', 'src', 'controllers');

// Command line arguments
const args = process.argv.slice(2);
const CUSTOM_BASE_URL = args.find(arg => arg.startsWith('--url='))?.split('=')[1];
const FINAL_BASE_URL = CUSTOM_BASE_URL || BASE_URL;

// Sample data for different endpoints
const SAMPLE_DATA = {
  user: {
    register: {
      firstName: "John",
      lastName: "Doe",
      email: "john.doe@example.com",
      password: "Password123",
      role: "client",
      phone: "+1234567890"
    },
    login: {
      email: "john.doe@example.com",
      password: "Password123"
    },
    updateProfile: {
      firstName: "John Updated",
      lastName: "Doe Updated",
      phone: "+1987654321"
    },
    changePassword: {
      currentPassword: "Password123",
      newPassword: "NewPassword123"
    },
    updateUser: {
      firstName: "Admin Updated",
      lastName: "User",
      role: "tax_preparer",
      isActive: true
    }
  },
  client: {
    create: {
      name: "ABC Corporation",
      contactEmail: "contact@abc-corp.com",
      clientType: "business",
      taxId: "123456789",
      businessName: "ABC Corporation",
      businessType: "corporation",
      assignedPreparer: "{{preparerId}}"
    },
    update: {
      name: "ABC Corporation Updated",
      contactEmail: "updated@abc-corp.com",
      isActive: true
    }
  }
};

// Route patterns and their corresponding HTTP methods
const ROUTE_PATTERNS = {
  // User routes
  '/api/users/register': { method: 'POST', auth: false, data: 'user.register' },
  '/api/users/login': { method: 'POST', auth: false, data: 'user.login' },
  '/api/users/me': { method: 'GET', auth: true },
  '/api/users/me': { method: 'PUT', auth: true, data: 'user.updateProfile' },
  '/api/users/change-password': { method: 'PUT', auth: true, data: 'user.changePassword' },
  '/api/users': { method: 'GET', auth: true, role: 'admin' },
  '/api/users/{{userId}}': { method: 'GET', auth: true, role: 'admin' },
  '/api/users/{{userId}}': { method: 'PUT', auth: true, role: 'admin', data: 'user.updateUser' },
  '/api/users/{{userId}}': { method: 'DELETE', auth: true, role: 'admin' },
  
  // Client routes
  '/api/clients': { method: 'GET', auth: true },
  '/api/clients': { method: 'POST', auth: true, data: 'client.create' },
  '/api/clients/{{clientId}}': { method: 'GET', auth: true },
  '/api/clients/{{clientId}}': { method: 'PUT', auth: true, data: 'client.update' },
  '/api/clients/{{clientId}}': { method: 'DELETE', auth: true, role: 'admin' },
  
  // Client History routes
  '/api/clients/{{clientId}}/history': { method: 'GET', auth: true },
  '/api/clients/{{clientId}}/history/field/{{fieldName}}': { method: 'GET', auth: true },
  '/api/clients/{{clientId}}/history/stats': { method: 'GET', auth: true },
  '/api/users/{{userId}}/client-changes': { method: 'GET', auth: true },
  
  // Action Log routes
  '/api/action-logs': { method: 'GET', auth: true },
  
  // Health check
  '/health': { method: 'GET', auth: false }
};

// Helper function to get nested data
function getNestedData(obj, path) {
  return path.split('.').reduce((current, key) => current && current[key], obj);
}

// Generate HTTP request for a route
function generateHttpRequest(endpoint, config) {
  let request = `### ${config.method} ${endpoint}\n`;
  request += `${config.method} ${FINAL_BASE_URL}${endpoint}\n`;
  
  // Add headers
  request += `Content-Type: application/json\n`;
  
  if (config.auth) {
    request += `Authorization: Bearer {{authToken}}\n`;
  }
  
  // Add body for POST/PUT requests
  if (config.data && (config.method === 'POST' || config.method === 'PUT')) {
    const data = getNestedData(SAMPLE_DATA, config.data);
    if (data) {
      request += `\n${JSON.stringify(data, null, 2)}\n`;
    }
  }
  
  request += `\n`;
  return request;
}

// Generate query parameter examples
function generateQueryExamples(endpoint, config) {
  let examples = '';
  
  if (endpoint.includes('/api/clients') && config.method === 'GET' && !endpoint.includes('{{')) {
    examples += `### GET Clients with filters\n`;
    examples += `GET ${FINAL_BASE_URL}/api/clients?page=1&limit=10&clientType=business&isActive=true&search=ABC\n`;
    examples += `Authorization: Bearer {{authToken}}\n\n`;
  }
  
  if (endpoint.includes('/api/users') && config.method === 'GET' && !endpoint.includes('{{')) {
    examples += `### GET Users with filters\n`;
    examples += `GET ${FINAL_BASE_URL}/api/users?page=1&limit=10&role=client&isActive=true\n`;
    examples += `Authorization: Bearer {{authToken}}\n\n`;
  }
  
  if (endpoint.includes('/api/action-logs')) {
    examples += `### GET Action Logs with filters\n`;
    examples += `GET ${FINAL_BASE_URL}/api/action-logs?page=1&limit=20&action=CREATE&resource=client&startDate=2024-01-01&endDate=2024-12-31\n`;
    examples += `Authorization: Bearer {{authToken}}\n\n`;
  }
  
  return examples;
}

// Generate variables section
function generateVariables() {
  return `### Variables\n` +
         `@baseUrl = ${FINAL_BASE_URL}\n` +
         `@authToken = your-jwt-token-here\n` +
         `@userId = 507f1f77bcf86cd799439011\n` +
         `@clientId = 507f1f77bcf86cd799439012\n` +
         `@preparerId = 507f1f77bcf86cd799439013\n` +
         `@fieldName = businessName\n\n`;
}

// Generate authentication flow
function generateAuthFlow() {
  let authFlow = `### Authentication Flow\n\n`;
  
  // Register
  authFlow += generateHttpRequest('/api/users/register', ROUTE_PATTERNS['/api/users/register']);
  
  // Login
  authFlow += generateHttpRequest('/api/users/login', ROUTE_PATTERNS['/api/users/login']);
  
  authFlow += `### Save token from login response and use it in subsequent requests\n\n`;
  
  return authFlow;
}

// Generate all HTTP requests
function generateAllRequests() {
  let content = generateVariables();
  content += generateAuthFlow();
  
  // Group routes by category
  const categories = {
    'User Management': [],
    'Client Management': [],
    'Client History': [],
    'Action Logs': [],
    'Health Check': []
  };
  
  Object.entries(ROUTE_PATTERNS).forEach(([endpoint, config]) => {
    if (endpoint.includes('/api/users')) {
      categories['User Management'].push({ endpoint, config });
    } else if (endpoint.includes('/api/clients') && !endpoint.includes('history')) {
      categories['Client Management'].push({ endpoint, config });
    } else if (endpoint.includes('history')) {
      categories['Client History'].push({ endpoint, config });
    } else if (endpoint.includes('action-logs')) {
      categories['Action Logs'].push({ endpoint, config });
    } else if (endpoint.includes('/health')) {
      categories['Health Check'].push({ endpoint, config });
    }
  });
  
  // Generate requests by category
  Object.entries(categories).forEach(([category, routes]) => {
    if (routes.length > 0) {
      content += `### ${category}\n\n`;
      
      routes.forEach(({ endpoint, config }) => {
        content += generateHttpRequest(endpoint, config);
        content += generateQueryExamples(endpoint, config);
      });
    }
  });
  
  return content;
}

// Create output directory if it doesn't exist
function ensureOutputDir() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`Created output directory: ${OUTPUT_DIR}`);
  }
}

// Generate individual category files
function generateCategoryFiles() {
  const categories = {
    'auth': {
      name: 'Authentication',
      routes: ['/api/users/register', '/api/users/login']
    },
    'users': {
      name: 'User Management', 
      routes: ['/api/users/me', '/api/users/change-password', '/api/users', '/api/users/{{userId}}']
    },
    'clients': {
      name: 'Client Management',
      routes: ['/api/clients', '/api/clients/{{clientId}}']
    },
    'history': {
      name: 'Client History',
      routes: ['/api/clients/{{clientId}}/history', '/api/clients/{{clientId}}/history/field/{{fieldName}}', '/api/clients/{{clientId}}/history/stats', '/api/users/{{userId}}/client-changes']
    },
    'logs': {
      name: 'Action Logs',
      routes: ['/api/action-logs']
    }
  };
  
  Object.entries(categories).forEach(([key, category]) => {
    let content = generateVariables();
    content += `### ${category.name}\n\n`;
    
    category.routes.forEach(route => {
      const configs = Object.entries(ROUTE_PATTERNS)
        .filter(([endpoint]) => endpoint === route)
        .map(([endpoint, config]) => ({ endpoint, config }));
      
      configs.forEach(({ endpoint, config }) => {
        content += generateHttpRequest(endpoint, config);
        content += generateQueryExamples(endpoint, config);
      });
    });
    
    const filename = `${key}.http`;
    const filepath = path.join(OUTPUT_DIR, filename);
    fs.writeFileSync(filepath, content);
    console.log(`Generated: ${filename}`);
  });
}

// Show help information
function showHelp() {
  console.log(`
🚀 HTTP Test File Generator
`);
  console.log('Usage:');
  console.log('  npm run generate-http-tests');
  console.log('  node scripts/generate-http-tests.js [options]\n');
  console.log('Options:');
  console.log('  --url=<base_url>    Set custom base URL (default: http://localhost:3000)');
  console.log('  --help              Show this help message\n');
  console.log('Examples:');
  console.log('  npm run generate-http-tests');
  console.log('  node scripts/generate-http-tests.js --url=https://api.example.com');
  console.log('  BASE_URL=https://staging.api.com npm run generate-http-tests\n');
}

// Main function
function main() {
  // Check for help flag
  if (args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }
  
  console.log('🚀 Generating HTTP test files...');
  console.log(`📍 Base URL: ${FINAL_BASE_URL}`);
  
  try {
    ensureOutputDir();
    
    // Generate main file with all requests
    const allContent = generateAllRequests();
    const mainFile = path.join(OUTPUT_DIR, 'all-endpoints.http');
    fs.writeFileSync(mainFile, allContent);
    console.log('✅ Generated: all-endpoints.http');
    
    // Generate individual category files
    generateCategoryFiles();
    
    // Generate README
    const readmeContent = `# HTTP Test Files\n\n` +
      `This directory contains HTTP test files generated automatically from the API routes.\n\n` +
      `**Base URL:** \`${FINAL_BASE_URL}\`\n\n` +
      `## Files:\n` +
      `- \`all-endpoints.http\` - All API endpoints in one file\n` +
      `- \`auth.http\` - Authentication endpoints\n` +
      `- \`users.http\` - User management endpoints\n` +
      `- \`clients.http\` - Client management endpoints\n` +
      `- \`history.http\` - Client history endpoints\n` +
      `- \`logs.http\` - Action log endpoints\n\n` +
      `## Usage:\n` +
      `1. Update the variables at the top of each file with your actual values\n` +
      `2. Start with authentication endpoints to get a JWT token\n` +
      `3. Use the token in subsequent requests\n` +
      `4. Update IDs in the requests with actual values from your database\n\n` +
      `## VS Code REST Client:\n` +
      `These files are compatible with the VS Code REST Client extension.\n` +
      `Install the extension and click on \"Send Request\" above each HTTP request.\n\n` +
      `## Regenerating Files:\n` +
      `To regenerate with a different base URL:\n` +
      `\`\`\`bash\n` +
      `npm run generate-http-tests\n` +
      `# or with custom URL\n` +
      `node scripts/generate-http-tests.js --url=https://api.example.com\n` +
      `\`\`\`\n`;
    
    const readmePath = path.join(OUTPUT_DIR, 'README.md');
    fs.writeFileSync(readmePath, readmeContent);
    console.log('✅ Generated: README.md');
    
    console.log('\n🎉 HTTP test files generated successfully!');
    console.log(`📁 Output directory: ${OUTPUT_DIR}`);
    console.log('\n📝 Next steps:');
    console.log('1. Update the variables in the .http files with your actual values');
    console.log('2. Install VS Code REST Client extension for easy testing');
    console.log('3. Start your server and begin testing the endpoints');
    console.log('\n💡 Tip: Use --help to see all available options');
    
  } catch (error) {
    console.error('❌ Error generating HTTP test files:', error.message);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = { main, generateAllRequests, generateVariables };