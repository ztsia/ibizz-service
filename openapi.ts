import swaggerJSDoc from 'swagger-jsdoc';

export const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'iBizzTax Service API',
      version: '1.0.0',
      description: 'Service layer for Tax Filing with MongoDB Atlas',
    },
    components: {
      securitySchemes: {
        RolesHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'x-user-roles',
          description: 'Comma-separated roles for RBAC',
        },
      },
    },
    security: [{ RolesHeader: [] }],
  },
  apis: ['./routes/*.ts', './dist/routes/*.js'],
});
