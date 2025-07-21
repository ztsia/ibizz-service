const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// Function to dynamically scan route files and extract route information
function scanRouteFiles() {
  const routesDir = path.join(__dirname, '..', 'src', 'routes');
  const routeFiles = fs.readdirSync(routesDir).filter(file => file.endsWith('Routes.js'));
  
  const modules = {};
  
  routeFiles.forEach(file => {
    const moduleName = file.replace('Routes.js', '').toLowerCase();
    const filePath = path.join(routesDir, file);
    const content = fs.readFileSync(filePath, 'utf8');
    
    // Extract routes from the file content
    const routes = extractRoutesFromFile(content, moduleName);
    if (routes && Object.keys(routes).length > 0) {
      modules[moduleName] = routes;
    }
  });
  
  return modules;
}

// Function to extract route definitions from file content
function extractRoutesFromFile(content, moduleName) {
  const routes = {};
  const lines = content.split('\n');
  
  // Common route patterns to detect
  const routePatterns = [
    /router\.(get|post|put|delete|patch)\(['"](.*?)['"].*?,(.*?)\)/g,
    /router\.(get|post|put|delete|patch)\(['"](.*?)['"].*?auth.*?,(.*?)\)/g
  ];
  
  lines.forEach(line => {
    routePatterns.forEach(pattern => {
      const matches = [...line.matchAll(pattern)];
      matches.forEach(match => {
        const [, method, path, handler] = match;
        const fullPath = `/${moduleName}${path === '/' ? '' : path}`;
        
        if (!routes[fullPath]) {
          routes[fullPath] = {};
        }
        
        routes[fullPath][method.toLowerCase()] = generateRouteDefinition(method, path, handler, moduleName);
      });
    });
  });
  
  return routes;
}

// Function to generate OpenAPI route definition
function generateRouteDefinition(method, path, handler, moduleName) {
  const tags = [moduleName.charAt(0).toUpperCase() + moduleName.slice(1)];
  
  const definition = {
    tags,
    summary: generateSummary(method, path, handler, moduleName),
    responses: {
      '200': {
        description: 'Success',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                success: { type: 'boolean', example: true },
                data: { type: 'object' }
              }
            }
          }
        }
      },
      '400': { $ref: '#/components/responses/ValidationError' },
      '401': { $ref: '#/components/responses/Error' },
      '404': { $ref: '#/components/responses/Error' },
      '500': { $ref: '#/components/responses/Error' }
    }
  };
  
  // Add request body for POST, PUT, PATCH methods
  if (['post', 'put', 'patch'].includes(method.toLowerCase())) {
    definition.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: generateSchemaProperties(moduleName)
          }
        }
      }
    };
  }
  
  // Add path parameters if present
  const pathParams = path.match(/:([^/]+)/g);
  if (pathParams) {
    definition.parameters = pathParams.map(param => ({
      name: param.substring(1),
      in: 'path',
      required: true,
      schema: { type: 'string' }
    }));
  }
  
  // Add query parameters for GET requests
  if (method.toLowerCase() === 'get' && !pathParams) {
    definition.parameters = [
      {
        name: 'page',
        in: 'query',
        schema: { type: 'integer', default: 1 }
      },
      {
        name: 'limit',
        in: 'query',
        schema: { type: 'integer', default: 10 }
      }
    ];
  }
  
  return definition;
}

// Function to generate summary based on method and path
function generateSummary(method, path, handler, moduleName) {
  const methodUpper = method.toUpperCase();
  const moduleTitle = moduleName.charAt(0).toUpperCase() + moduleName.slice(1);
  
  if (path === '/') {
    switch (methodUpper) {
      case 'GET': return `Get all ${moduleName}`;
      case 'POST': return `Create new ${moduleName.slice(0, -1)}`;
      default: return `${methodUpper} ${moduleName}`;
    }
  }
  
  if (path.includes(':id')) {
    switch (methodUpper) {
      case 'GET': return `Get ${moduleName.slice(0, -1)} by ID`;
      case 'PUT': return `Update ${moduleName.slice(0, -1)}`;
      case 'DELETE': return `Delete ${moduleName.slice(0, -1)}`;
      default: return `${methodUpper} ${moduleName.slice(0, -1)} by ID`;
    }
  }
  
  return `${methodUpper} ${path.replace(/[/:]/g, ' ').trim()} for ${moduleTitle}`;
}

// Function to generate schema properties based on module
function generateSchemaProperties(moduleName) {
  const commonProps = {
    createdAt: { type: 'string', format: 'date-time', readOnly: true },
    updatedAt: { type: 'string', format: 'date-time', readOnly: true }
  };
  
  switch (moduleName) {
    case 'users':
      return {
        firstName: { type: 'string', minLength: 2, maxLength: 50 },
        lastName: { type: 'string', minLength: 2, maxLength: 50 },
        email: { type: 'string', format: 'email' },
        password: { type: 'string', minLength: 6 },
        role: { type: 'string', enum: ['admin', 'tax_preparer', 'client'] },
        phone: { type: 'string' },
        ...commonProps
      };
    case 'clients':
      return {
        user: { type: 'string' },
        clientType: { type: 'string', enum: ['individual', 'business', 'nonprofit'] },
        taxId: { type: 'string', minLength: 9, maxLength: 20 },
        businessName: { type: 'string', maxLength: 100 },
        businessType: { type: 'string' },
        filingStatus: { type: 'string' },
        assignedPreparer: { type: 'string' },
        ...commonProps
      };
    case 'documents':
      return {
        client: { type: 'string' },
        documentType: { type: 'string' },
        fileName: { type: 'string' },
        description: { type: 'string' },
        taxYear: { type: 'integer' },
        ...commonProps
      };
    case 'payments':
      return {
        client: { type: 'string' },
        amount: { type: 'number', minimum: 0.01 },
        paymentType: { type: 'string' },
        paymentMethod: { type: 'string' },
        description: { type: 'string' },
        dueDate: { type: 'string', format: 'date' },
        ...commonProps
      };
    default:
      return {
        name: { type: 'string' },
        description: { type: 'string' },
        ...commonProps
      };
  }
}

// Base Swagger configuration
const swaggerBase = {
  openapi: '3.0.0',
  info: {
    title: 'iBlizzTax Service API',
    version: '1.0.0',
    description: 'Tax preparation service API with user management, client management, document handling, and payment processing',
    contact: {
      name: 'iBlizzTax Support',
      email: 'support@iblizztax.com'
    }
  },
  servers: [
    {
      url: 'http://localhost:3000/api',
      description: 'Development server'
    },
    {
      url: 'https://api.iblizztax.com/api',
      description: 'Production server'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false
          },
          error: {
            type: 'string',
            example: 'Error message'
          }
        }
      },
      ValidationError: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: false
          },
          error: {
            type: 'string',
            example: 'Validation failed'
          },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' }
              }
            }
          }
        }
      }
    }
  },
  security: [
    {
      bearerAuth: []
    }
  ],
  tags: [], // Will be populated dynamically
  paths: {}
};

// Function to generate dynamic tags based on discovered modules
function generateDynamicTags(modules) {
  const tags = [
    {
      name: 'Authentication',
      description: 'User authentication and registration'
    }
  ];
  
  Object.keys(modules).forEach(moduleName => {
    tags.push({
      name: moduleName.charAt(0).toUpperCase() + moduleName.slice(1),
      description: `${moduleName.charAt(0).toUpperCase() + moduleName.slice(1)} management operations`
    });
  });
  
  return tags;
}

// Schema definitions
const schemas = {
  User: {
    type: 'object',
    properties: {
      _id: { type: 'string' },
      firstName: { type: 'string' },
      lastName: { type: 'string' },
      email: { type: 'string', format: 'email' },
      role: { type: 'string', enum: ['admin', 'tax_preparer', 'client'] },
      phone: { type: 'string' },
      isActive: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' }
    }
  },
  Client: {
    type: 'object',
    properties: {
      _id: { type: 'string' },
      user: { type: 'string' },
      clientType: { type: 'string', enum: ['individual', 'business', 'nonprofit'] },
      taxId: { type: 'string' },
      businessName: { type: 'string' },
      businessType: { type: 'string' },
      filingStatus: { type: 'string' },
      assignedPreparer: { type: 'string' },
      isActive: { type: 'boolean' },
      createdAt: { type: 'string', format: 'date-time' }
    }
  },
  ClientInput: {
    type: 'object',
    required: ['user', 'clientType', 'taxId'],
    properties: {
      user: { type: 'string' },
      clientType: { type: 'string', enum: ['individual', 'business', 'nonprofit'] },
      taxId: { type: 'string', minLength: 9, maxLength: 20 },
      businessName: { type: 'string', maxLength: 100 },
      businessType: { type: 'string' },
      filingStatus: { type: 'string' },
      assignedPreparer: { type: 'string' }
    }
  },
  Document: {
    type: 'object',
    properties: {
      _id: { type: 'string' },
      client: { type: 'string' },
      documentType: { type: 'string' },
      fileName: { type: 'string' },
      originalName: { type: 'string' },
      fileSize: { type: 'integer' },
      mimeType: { type: 'string' },
      description: { type: 'string' },
      taxYear: { type: 'integer' },
      isVerified: { type: 'boolean' },
      uploadedBy: { type: 'string' },
      createdAt: { type: 'string', format: 'date-time' }
    }
  },
  Payment: {
    type: 'object',
    properties: {
      _id: { type: 'string' },
      client: { type: 'string' },
      amount: { type: 'number' },
      paymentType: { type: 'string' },
      paymentMethod: { type: 'string' },
      status: { type: 'string', enum: ['pending', 'completed', 'failed', 'refunded'] },
      invoiceNumber: { type: 'string' },
      description: { type: 'string' },
      dueDate: { type: 'string', format: 'date' },
      paymentDate: { type: 'string', format: 'date-time' },
      transactionId: { type: 'string' },
      createdAt: { type: 'string', format: 'date-time' }
    }
  },
  PaymentInput: {
    type: 'object',
    required: ['client', 'amount', 'paymentType'],
    properties: {
      client: { type: 'string' },
      amount: { type: 'number', minimum: 0.01 },
      paymentType: { type: 'string' },
      paymentMethod: { type: 'string' },
      description: { type: 'string' },
      dueDate: { type: 'string', format: 'date' },
      invoiceNumber: { type: 'string' }
    }
  }
};

// Response definitions
const responses = {
  Error: {
    description: 'Error response',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/Error' }
      }
    }
  },
  ValidationError: {
    description: 'Validation error response',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ValidationError' }
      }
    }
  }
};

// Function to generate module-specific swagger files
function generateModuleSwagger(moduleName, paths, allModules) {
  const moduleSwagger = {
    ...swaggerBase,
    info: {
      ...swaggerBase.info,
      title: `iBlizzTax Service API - ${moduleName.charAt(0).toUpperCase() + moduleName.slice(1)} Module`,
      description: `${moduleName.charAt(0).toUpperCase() + moduleName.slice(1)} module API endpoints`
    },
    tags: generateDynamicTags(allModules),
    paths: paths
  };
  
  // Add schemas and responses
  moduleSwagger.components.schemas = { ...moduleSwagger.components.schemas, ...schemas };
  moduleSwagger.components.responses = responses;
  
  return moduleSwagger;
}

// Function to generate complete swagger file
function generateCompleteSwagger() {
  const completeSwagger = { ...swaggerBase };
  
  // Scan for dynamic modules
  const dynamicModules = scanRouteFiles();
  
  // Update tags with discovered modules
  completeSwagger.tags = generateDynamicTags(dynamicModules);
  
  // Merge all module paths
  Object.values(dynamicModules).forEach(modulePath => {
    Object.assign(completeSwagger.paths, modulePath);
  });
  
  // Add schemas and responses
  completeSwagger.components.schemas = { ...completeSwagger.components.schemas, ...schemas };
  completeSwagger.components.responses = responses;
  
  return completeSwagger;
}

// Main function
function generateSwaggerFiles() {
  const docsDir = path.join(__dirname, '..', 'docs');
  
  // Create docs directory if it doesn't exist
  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }
  
  // Scan for dynamic modules
  const dynamicModules = scanRouteFiles();
  
  console.log(`🔍 Discovered ${Object.keys(dynamicModules).length} modules:`);
  Object.keys(dynamicModules).forEach(module => {
    const routeCount = Object.keys(dynamicModules[module]).length;
    console.log(`   - ${module}: ${routeCount} routes`);
  });
  console.log('');
  
  // Generate complete swagger file
  const completeSwagger = generateCompleteSwagger();
  const completeYaml = yaml.dump(completeSwagger, { indent: 2, lineWidth: -1 });
  fs.writeFileSync(path.join(docsDir, 'swagger.yaml'), completeYaml);
  console.log('✅ Generated complete swagger.yaml');
  
  // Generate module-specific swagger files
  Object.entries(dynamicModules).forEach(([moduleName, paths]) => {
    const moduleSwagger = generateModuleSwagger(moduleName, paths, dynamicModules);
    const moduleYaml = yaml.dump(moduleSwagger, { indent: 2, lineWidth: -1 });
    fs.writeFileSync(path.join(docsDir, `swagger-${moduleName}.yaml`), moduleYaml);
    console.log(`✅ Generated swagger-${moduleName}.yaml`);
  });
  
  console.log('\n🎉 All Swagger documentation files generated successfully!');
  console.log('📁 Files location: docs/');
  console.log('📄 Complete API: docs/swagger.yaml');
  console.log('📄 Module-specific:');
  Object.keys(dynamicModules).forEach(module => {
    console.log(`   - ${module}: docs/swagger-${module}.yaml`);
  });
}

// Run the generator
if (require.main === module) {
  generateSwaggerFiles();
}

module.exports = {
  generateSwaggerFiles,
  generateCompleteSwagger,
  generateModuleSwagger
};