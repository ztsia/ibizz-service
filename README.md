# iBlizzTax Service - Comprehensive API Documentation

## Client History Tracking

The iBlizzTax service now includes comprehensive client information change tracking. Every modification to client data is automatically logged with the following information:

- **Field Name**: The specific field that was changed
- **Previous Value**: The value before the change
- **Current Value**: The new value after the change
- **Change Type**: create, update, or delete
- **Updated By**: The user who made the change
- **Timestamp**: When the change occurred
- **Metadata**: Additional context like IP address, user agent, etc.

### Client History API Endpoints

#### Get Client History
```
GET /api/clients/:clientId/history
```
Retrieve the complete change history for a specific client.

**Query Parameters:**
- `page` (number): Page number for pagination (default: 1)
- `limit` (number): Number of records per page (default: 20)
- `fieldName` (string): Filter by specific field name
- `changeType` (string): Filter by change type (create, update, delete)
- `startDate` (date): Filter changes from this date
- `endDate` (date): Filter changes until this date
- `updatedBy` (ObjectId): Filter by user who made the changes

**Response:**
```json
{
  "success": true,
  "data": {
    "history": [
      {
        "_id": "...",
        "client": "...",
        "fieldName": "businessName",
        "fieldPath": "businessName",
        "previousValue": "Old Business Name",
        "currentValue": "New Business Name",
        "changeType": "update",
        "updatedBy": {
          "_id": "...",
          "firstName": "John",
          "lastName": "Doe",
          "email": "john@example.com"
        },
        "createdAt": "2024-01-15T10:30:00.000Z",
        "formattedChange": "Updated Business Name: \"Old Business Name\" → \"New Business Name\""
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 5,
      "totalCount": 100,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

#### Get Field-Specific History
```
GET /api/clients/:clientId/history/field/:fieldName
```
Retrieve change history for a specific field of a client.

#### Get User Change History
```
GET /api/users/:userId/client-changes
```
Retrieve all client changes made by a specific user.

#### Get Change Statistics
```
GET /api/clients/:clientId/history/stats
```
Get statistical information about client changes.

**Response:**
```json
{
  "success": true,
  "data": {
    "totalChanges": 45,
    "changesByType": {
      "create": 1,
      "update": 42,
      "delete": 2
    },
    "firstChange": "2024-01-01T00:00:00.000Z",
    "lastChange": "2024-01-15T10:30:00.000Z"
  }
}
```

### Automatic Change Tracking

The system automatically tracks changes when:
- Creating a new client
- Updating any client field
- Adding or modifying dependents
- Updating spouse information
- Modifying bank accounts
- Soft deleting a client (setting isActive to false)

### Usage Examples

#### Tracking Business Name Changes
```javascript
// When updating a client's business name
const client = await Client.findById(clientId);
client.businessName = "New Business Name";
client.setUpdatedBy(userId); // Important: Set who made the change
await client.save();

// This automatically creates a history entry:
// {
//   fieldName: "businessName",
//   previousValue: "Old Business Name",
//   currentValue: "New Business Name",
//   changeType: "update",
//   updatedBy: userId
// }
```

#### Viewing Change History
```javascript
// Get recent changes for a client
const history = await ClientHistory.getClientHistory(clientId, {
  limit: 10,
  changeType: 'update'
});

// Get changes made by a specific user
const userChanges = await ClientHistory.getClientHistory(clientId, {
  updatedBy: userId,
  startDate: '2024-01-01',
  endDate: '2024-01-31'
});
```

A comprehensive Node.js service with MongoDB for tax management system, built following best practices and modern architecture patterns.

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Installation](#installation)
6. [API Endpoints](#api-endpoints)
7. [User Action Logging System](#user-action-logging-system)
8. [User Info Endpoint](#user-info-endpoint)
9. [Route Naming Conventions](#route-naming-conventions)
10. [Authentication](#authentication)
11. [Security Features](#security-features)
12. [Development](#development)

## Overview

The iBlizzTax service provides a complete tax management solution with user authentication, client management, and comprehensive action logging. The system automatically tracks all user activities and generates human-readable descriptions of actions performed.

## Features

- **User Management**: Authentication, authorization, and role-based access control
- **Client Management**: Individual and business client profiles with comprehensive data
- **Action Logging**: Automatic logging of all user actions with human-readable descriptions
- **Security**: JWT authentication, input validation, rate limiting
- **Error Handling**: Comprehensive error handling and logging
- **API Documentation**: RESTful API with proper validation

## Technology Stack

- **Runtime**: Node.js (>=16.0.0)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Validation**: Joi and express-validator
- **Security**: Helmet, CORS, Rate Limiting
- **Password Hashing**: bcryptjs
- **Environment**: dotenv
- **Development**: Nodemon, ESLint
- **Testing**: Jest, Supertest

## Project Structure

```
iBlizzTax-service/
├── src/
│   ├── controllers/        # Route controllers
│   │   ├── userController.js
│   │   └── clientController.js
│   ├── middleware/         # Custom middleware
│   │   ├── actionLogger.js
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── notFound.js
│   ├── models/            # Mongoose models
│   │   ├── User.js
│   │   ├── Client.js
│   │   └── UserActionLog.js
│   ├── routes/            # API routes
│   │   ├── userRoutes.js
│   │   ├── clientRoutes.js
│   │   └── actionLogRoutes.js
│   └── server.js          # Application entry point
├── docs/                  # API documentation
│   ├── swagger.yaml
│   ├── swagger-user.yaml
│   ├── swagger-client.yaml
│   └── swagger-actionlog.yaml
├── scripts/               # Utility scripts
│   └── generate-swagger.js
├── .env.example           # Environment variables template
├── package.json           # Dependencies and scripts
└── README.md             # Project documentation
```

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd iBlizzTax-service
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```env
   MONGODB_URI=mongodb://localhost:27017/iblizztax
   JWT_SECRET=your-super-secret-jwt-key
   JWT_EXPIRE=7d
   PORT=3000
   NODE_ENV=development
   ```

4. **Start MongoDB**
   Make sure MongoDB is running on your system.

5. **Run the application**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

## API Endpoints

### Authentication
- `POST /api/users/register` - Register new user
- `POST /api/users/login` - User login
- `GET /api/users/me` - Get current user profile
- `PUT /api/users/me` - Update user profile
- `PUT /api/users/change-password` - Change password

### User Management (Admin)
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Deactivate user

### Client Management
- `GET /api/clients` - Get all clients
- `POST /api/clients` - Create new client
- `GET /api/clients/:id` - Get client by ID
- `PUT /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Deactivate client
- `GET /api/clients/user/:userId` - Get client by user ID
- `POST /api/clients/:id/dependents` - Add dependent
- `PUT /api/clients/:id/dependents/:dependentId` - Update dependent
- `DELETE /api/clients/:id/dependents/:dependentId` - Remove dependent
- `POST /api/clients/:id/bank-accounts` - Add bank account

### Action Logging
- `GET /api/action-logs` - Get user's action logs (paginated, filterable)
- `GET /api/action-logs/stats` - Get action statistics

## User Action Logging System

### Overview

The system automatically logs all user actions when they make API calls with valid JWT tokens. It generates human-readable descriptions of what users are doing.

### Components

#### 1. UserActionLog Model
- **Location**: `src/models/UserActionLog.js`
- **Purpose**: Stores detailed information about user actions
- **Fields**: userId, username, action, resource, description, timestamp, etc.

#### 2. Action Logger Middleware
- **Location**: `src/middleware/actionLogger.js`
- **Purpose**: Automatically captures and logs user actions
- **Placement**: Applied globally after body parsing, before routes

#### 3. Action Log Routes
- **Location**: `src/routes/actionLogRoutes.js`
- **Purpose**: Provides API endpoints to view action logs and statistics

### Example API Calls and Generated Logs

#### Creating a Client

**API Call:**
```http
POST /api/clients
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john.doe@example.com",
  "phone": "555-0123",
  "type": "individual"
}
```

**Generated Log:**
```json
{
  "_id": "64f8a1b2c3d4e5f6a7b8c9d0",
  "userId": "64f8a1b2c3d4e5f6a7b8c9d1",
  "username": "admin@example.com",
  "action": "CREATE",
  "resource": "client",
  "method": "POST",
  "endpoint": "/api/clients",
  "description": "User admin@example.com created a new client named \"John Doe\"",
  "details": {
    "newData": {
      "name": "John Doe",
      "email": "john.doe@example.com",
      "phone": "555-0123",
      "type": "individual"
    },
    "metadata": {
      "statusCode": 201
    }
  },
  "ipAddress": "192.168.1.100",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Human-Readable Descriptions

The system generates natural language descriptions based on the action type and context:

- **CREATE**: "User [username] created a new [resource] named \"[name]\""
- **UPDATE**: "User [username] updated [resource] [field] from \"[old_value]\" to \"[new_value]\""
- **READ**: "User [username] viewed [resource]"
- **DELETE**: "User [username] deleted [resource] \"[name]\""
- **LOGIN**: "User [username] logged in"
- **LOGOUT**: "User [username] logged out"

### Features

1. **Automatic Logging**: No manual intervention required
2. **JWT Integration**: Only logs actions from authenticated users
3. **Human-Readable**: Generates natural language descriptions
4. **Detailed Context**: Captures request/response data, IP, user agent
5. **Efficient Querying**: Indexed for fast searches and filtering
6. **Statistics**: Provides aggregated insights into user activity
7. **Pagination**: Handles large datasets efficiently
8. **Filtering**: Filter by action type, resource, date range

## User Info Endpoint

### Endpoint Details

**Route**: `GET /api/users/me`  
**Authentication**: Required (JWT Token)  
**Description**: Returns the current user's information based on the JWT token

### How to Use

#### 1. Get JWT Token
First, you need to login to get a JWT token:

```http
POST /api/users/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

#### 2. Use JWT Token to Get User Info

```http
GET /api/users/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "64f8a1b2c3d4e5f6a7b8c9d1",
    "firstName": "John",
    "lastName": "Doe",
    "email": "user@example.com",
    "role": "client",
    "phone": "+1234567890",
    "address": {
      "street": "123 Main St",
      "city": "New York",
      "state": "NY",
      "zipCode": "10001",
      "country": "USA"
    },
    "dateOfBirth": "1990-01-15T00:00:00.000Z",
    "isActive": true,
    "lastLogin": "2024-01-15T10:30:00.000Z",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z",
    "fullName": "John Doe"
  }
}
```

### JavaScript Example

```javascript
// Function to get user info using JWT token
async function getUserInfo(token) {
  try {
    const response = await fetch('/api/users/me', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('User Info:', data.data);
      return data.data;
    } else {
      console.error('Error:', data.error);
      return null;
    }
  } catch (error) {
    console.error('Network error:', error);
    return null;
  }
}

// Usage
const token = 'your_jwt_token_here';
getUserInfo(token).then(userInfo => {
  if (userInfo) {
    console.log(`Welcome, ${userInfo.fullName}!`);
    console.log(`Email: ${userInfo.email}`);
    console.log(`Role: ${userInfo.role}`);
  }
});
```

## Route Naming Conventions

### Verification Summary

All routes in the iBlizzTax service follow proper RESTful naming conventions:

#### ✅ User Routes (`/api/users`)
- **POST** `/register` - Register new user
- **POST** `/login` - User login
- **GET** `/me` - Get current user profile
- **PUT** `/me` - Update user profile
- **PUT** `/change-password` - Change password
- **GET** `/` - Get all users (admin)
- **GET** `/:id` - Get user by ID (admin)
- **PUT** `/:id` - Update user (admin)
- **DELETE** `/:id` - Delete user (admin)

#### ✅ Client Routes (`/api/clients`)
- **GET** `/` - Get all clients
- **POST** `/` - Create new client
- **GET** `/:id` - Get client by ID
- **PUT** `/:id` - Update client
- **DELETE** `/:id` - Delete client
- **GET** `/user/:userId` - Get client by user ID
- **POST** `/:id/dependents` - Add dependent
- **PUT** `/:id/dependents/:dependentId` - Update dependent
- **DELETE** `/:id/dependents/:dependentId` - Remove dependent
- **POST** `/:id/bank-accounts` - Add bank account

#### ✅ Action Log Routes (`/api/action-logs`)
- **GET** `/` - Get user's action logs
- **GET** `/stats` - Get action statistics

### Naming Convention Standards Met

1. **Resource-based URLs**: All endpoints use nouns (users, clients, action-logs)
2. **HTTP Methods**: Proper use of GET, POST, PUT, DELETE
3. **Hierarchical Structure**: Nested resources use proper hierarchy (e.g., `/clients/:id/dependents`)
4. **Consistent Naming**: kebab-case for multi-word resources (action-logs)
5. **Meaningful Endpoints**: Clear, descriptive endpoint names
6. **RESTful Patterns**: Standard CRUD operations follow REST conventions

## Authentication

The API uses JWT (JSON Web Tokens) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

### User Roles

- **admin**: Full system access
- **tax_preparer**: Can manage clients
- **client**: Limited access to own data

## Security Features

- JWT authentication
- Password hashing with bcrypt
- Input validation and sanitization
- Rate limiting
- CORS protection
- Helmet security headers
- MongoDB injection protection
- Automatic action logging for audit trails
- Sensitive data protection (passwords, tokens not logged)

### Security Considerations for Action Logging

- Sensitive data (passwords, tokens) are not logged
- Only successful requests (2xx status codes) are logged
- IP addresses and user agents are captured for security auditing
- Logs are tied to authenticated users only

## Error Handling

The API returns consistent error responses:

```json
{
  "success": false,
  "error": "Error message",
  "errors": ["Detailed validation errors"]
}
```

## Development

### Running Tests
```bash
npm test
```

### Linting
```bash
npm run lint
```

### Generate Swagger Documentation
```bash
npm run generate-swagger
```

### Environment Variables

Required environment variables:
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `JWT_EXPIRE`: JWT token expiration time
- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment (development/production)

### Performance Considerations

- Asynchronous logging doesn't block request processing
- Database indexes ensure fast querying
- Configurable retention policies can be implemented
- Error handling prevents logging failures from affecting API responses
- Pagination for large datasets
- Efficient aggregation queries for statistics

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Run tests and linting
6. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For support and questions, please create an issue in the repository.

---

*This comprehensive documentation combines the main README, action logging examples, and user info endpoint documentation into a single reference guide for the iBlizzTax service.*