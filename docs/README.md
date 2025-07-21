# API Documentation

This directory contains OpenAPI (Swagger) documentation for the iBlizzTax Service API.

## Generated Files

- **`swagger.yaml`** - Complete API documentation with all endpoints
- **`swagger-users.yaml`** - User management and authentication endpoints
- **`swagger-clients.yaml`** - Client management endpoints
- **`swagger-documents.yaml`** - Document management endpoints
- **`swagger-payments.yaml`** - Payment processing endpoints

## Generating Documentation

To regenerate the Swagger documentation files, run:

```bash
npm run generate-swagger
```

This command will:
1. Create/update all YAML files in the `docs/` directory
2. Generate both complete and module-specific documentation
3. Include proper OpenAPI 3.0 schema definitions

## Viewing Documentation

You can view the API documentation using:

### Online Swagger Editor
1. Go to [editor.swagger.io](https://editor.swagger.io/)
2. Copy and paste the content of any YAML file
3. View the interactive documentation

### Local Swagger UI
If you have Swagger UI installed locally, you can serve the documentation:

```bash
# Install swagger-ui-serve globally
npm install -g swagger-ui-serve

# Serve the complete API documentation
swagger-ui-serve docs/swagger.yaml

# Or serve a specific module
swagger-ui-serve docs/swagger-users.yaml
```

### VS Code Extension
Install the "Swagger Viewer" extension in VS Code to preview YAML files directly in the editor.

## Module Structure

The API is organized into the following modules:

### Users Module
- User registration and authentication
- Profile management
- Admin user operations

### Clients Module
- Client creation and management
- Client type handling (individual, business, nonprofit)
- Dependent and bank account management

### Documents Module
- Document upload and storage
- Document type categorization
- File verification and management

### Payments Module
- Payment processing
- Invoice generation
- Payment status tracking
- Receipt management

## Authentication

Most endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## API Base URL

- **Development**: `http://localhost:3000/api`
- **Production**: `https://api.iblizztax.com/api`

## Support

For API support, contact: support@iblizztax.com