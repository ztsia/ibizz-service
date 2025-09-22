const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');
const actionLogger = require('./middleware/actionLogger');
const requestId = require('./middleware/requestId');
const ApiResponse = require('./utils/apiResponse');

// Import routes
// Core User Management
const userRoutes = require('./routes/userRoutes');
const clientRoutes = require('./routes/clientRoutes');
const clientDocumentRoutes = require('./routes/clientDocumentRoutes');
const actionLogRoutes = require('./routes/actionLogRoutes');
const clientHistoryRoutes = require('./routes/clientHistoryRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const userCreditHistoryRoutes = require('./routes/userCreditHistoryRoutes');

// Tax Filing & Workflow
const taxFilingRoutes = require('./routes/taxFilingRoutes');
const workflowDefinitionRoutes = require('./routes/workflowDefinitionRoutes');
const workflowInstanceRoutes = require('./routes/workflowInstanceRoutes');
const workflowStepExecutionRoutes = require('./routes/workflowStepExecutionRoutes');
const workflowStepDefinitionRoutes = require('./routes/workflowStepDefinitionRoutes');
const workflowNotificationRoutes = require('./routes/workflowNotificationRoutes');

// AI Integration
const aiInteractionLogRoutes = require('./routes/aiInteractionLogRoutes');
const aiDocumentAnalysisRoutes = require('./routes/aiDocumentAnalysisRoutes');
const aiWorkflowStateRoutes = require('./routes/aiWorkflowStateRoutes');
const aiStepAssistanceRoutes = require('./routes/aiStepAssistanceRoutes');

// Tax Forms & Rules
const taxFormRoutes = require('./routes/taxFormRoutes');
const formCRoutes = require('./routes/formCRoutes');
const formFieldRoutes = require('./routes/formFieldRoutes');
const taxRulesRoutes = require('./routes/taxRulesRoutes');

// Financial Data
const incomeRoutes = require('./routes/incomeRoutes');
const deductionRoutes = require('./routes/deductionRoutes');
const assetRoutes = require('./routes/assetRoutes');
const dependentRoutes = require('./routes/dependentRoutes');

// Business Entities
const companyRoutes = require('./routes/companyRoutes');
const llpRoutes = require('./routes/llpRoutes');
const partnershipRoutes = require('./routes/partnershipRoutes');

// Document & Financial Statements
const financialStatementRoutes = require('./routes/financialStatementRoutes');
const ssmDocumentRoutes = require('./routes/ssmDocumentRoutes');

// Credit & Transactions
const creditTransactionRoutes = require('./routes/creditTransactionRoutes');
const eInvoiceRoutes = require('./routes/eInvoiceRoutes');

// Integration & Reporting
const lhdnSubmissionRoutes = require('./routes/lhdnSubmissionRoutes');
const reportRoutes = require('./routes/reportRoutes');

// Audit
const auditLogRoutes = require('./routes/auditLogRoutes');

// Additional Missing Routes
const taxCalculationRoutes = require('./routes/taxCalculationRoutes');
const workflowApprovalRoutes = require('./routes/workflowApprovalRoutes');
const userActionLogRoutes = require('./routes/userActionLogRoutes');


const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(requestId); // Add request ID before logging
app.use(morgan('combined'));
app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Action logging middleware (after body parsing, before routes)
app.use(actionLogger);

// Health check endpoint
app.get('/health', (req, res) => {
  const healthData = {
    status: 'OK',
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    version: process.env.npm_package_version || '1.0.0'
  };
  
  ApiResponse.success(res, healthData, 'Service is healthy');
});

// API routes
// Core User Management
app.use('/api/users', userRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/documents', clientDocumentRoutes);
app.use('/api/action-logs', actionLogRoutes);
app.use('/api', clientHistoryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/user-credit-history', userCreditHistoryRoutes);

// Tax Filing & Workflow
app.use('/api/tax-filings', taxFilingRoutes);
app.use('/api/workflow-definitions', workflowDefinitionRoutes);
app.use('/api/workflow-instances', workflowInstanceRoutes);
app.use('/api/workflow-step-executions', workflowStepExecutionRoutes);
app.use('/api/workflow-step-definitions', workflowStepDefinitionRoutes);
app.use('/api/workflow-notifications', workflowNotificationRoutes);

// AI Integration
app.use('/api/ai-interaction-logs', aiInteractionLogRoutes);
app.use('/api/ai-document-analysis', aiDocumentAnalysisRoutes);
app.use('/api/ai-workflow-states', aiWorkflowStateRoutes);
app.use('/api/ai-step-assistance', aiStepAssistanceRoutes);

// Tax Forms & Rules
app.use('/api/tax-forms', taxFormRoutes);
app.use('/api/form-c', formCRoutes);
app.use('/api/form-fields', formFieldRoutes);
app.use('/api/tax-rules', taxRulesRoutes);

// Financial Data
app.use('/api/income', incomeRoutes);
app.use('/api/deductions', deductionRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/dependents', dependentRoutes);

// Business Entities
app.use('/api/companies', companyRoutes);
app.use('/api/llps', llpRoutes);
app.use('/api/partnerships', partnershipRoutes);

// Document & Financial Statements
app.use('/api/financial-statements', financialStatementRoutes);
app.use('/api/ssm-documents', ssmDocumentRoutes);

// Credit & Transactions
app.use('/api/credit-transactions', creditTransactionRoutes);
app.use('/api/e-invoices', eInvoiceRoutes);

// Integration & Reporting
app.use('/api/lhdn-submissions', lhdnSubmissionRoutes);
app.use('/api/reports', reportRoutes);

// Audit
app.use('/api/audit-logs', auditLogRoutes);

// Additional Missing Routes
app.use('/api/tax-calculations', taxCalculationRoutes);
app.use('/api/workflow-approvals', workflowApprovalRoutes);
app.use('/api/user-action-logs', userActionLogRoutes);

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/iblizztax', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('Connected to MongoDB');
  

  
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
})
.catch((error) => {
  console.error('MongoDB connection error:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  
  mongoose.connection.close(() => {
    console.log('MongoDB connection closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  
  mongoose.connection.close(() => {
    console.log('MongoDB connection closed');
    process.exit(0);
  });
});

module.exports = app;