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
const ApiResponse = require('./utils/apiResponse');

console.log('🚀 Starting iBizzTax server...');

const app = express();
const PORT = process.env.PORT || 3000;

console.log('✅ Express app created, PORT:', PORT);

// Rate limiting - More permissive for testing
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 1000, // limit each IP to 1000 requests per minute
  message: 'Too many requests from this IP, please try again later.',
  skip: (req) => {
    // Skip rate limiting for health check and testing
    return req.path === '/health' || process.env.NODE_ENV === 'test';
  }
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(morgan('combined'));
app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

console.log('✅ Middleware configured');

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

console.log('✅ Health endpoint configured');

// Load working routes
try {
  const userRoutes = require('./routes/userRoutes');
  app.use('/api/users', userRoutes);
  console.log('✅ User routes loaded');
} catch (error) {
  console.error('❌ Error loading user routes:', error.message);
}

try {
  const clientRoutes = require('./routes/clientRoutes');
  app.use('/api/clients', clientRoutes);
  console.log('✅ Client routes loaded');
} catch (error) {
  console.error('❌ Error loading client routes:', error.message);
}

try {
  const taxFilingRoutes = require('./routes/taxFilingRoutes');
  app.use('/api/tax-filings', taxFilingRoutes);
  console.log('✅ Tax filing routes loaded');
} catch (error) {
  console.error('❌ Error loading tax filing routes:', error.message);
}

try {
  const incomeRoutes = require('./routes/incomeRoutes');
  app.use('/api/income', incomeRoutes);
  console.log('✅ Income routes loaded');
} catch (error) {
  console.error('❌ Error loading income routes:', error.message);
}

try {
  const deductionRoutes = require('./routes/deductionRoutes');
  app.use('/api/deductions', deductionRoutes);
  console.log('✅ Deduction routes loaded');
} catch (error) {
  console.error('❌ Error loading deduction routes:', error.message);
}

try {
  const groupReliefRoutes = require('./routes/groupReliefRoutes');
  app.use('/api/group-relief', groupReliefRoutes);
  console.log('✅ Group relief routes loaded');
} catch (error) {
  console.error('❌ Error loading group relief routes:', error.message);
}

try {
  const assetRoutes = require('./routes/assetRoutes');
  app.use('/api/assets', assetRoutes);
  console.log('✅ Asset routes loaded');
} catch (error) {
  console.error('❌ Error loading asset routes:', error.message);
}

try {
  const dependentRoutes = require('./routes/dependentRoutes');
  app.use('/api/dependents', dependentRoutes);
  console.log('✅ Dependent routes loaded');
} catch (error) {
  console.error('❌ Error loading dependent routes:', error.message);
}

try {
  const companyRoutes = require('./routes/companyRoutes');
  app.use('/api/companies', companyRoutes);
  console.log('✅ Company routes loaded');
} catch (error) {
  console.error('❌ Error loading company routes:', error.message);
}

try {
  const llpRoutes = require('./routes/llpRoutes');
  app.use('/api/llps', llpRoutes);
  console.log('✅ LLP routes loaded');
} catch (error) {
  console.error('❌ Error loading LLP routes:', error.message);
}

try {
  const partnershipRoutes = require('./routes/partnershipRoutes');
  app.use('/api/partnerships', partnershipRoutes);
  console.log('✅ Partnership routes loaded');
} catch (error) {
  console.error('❌ Error loading partnership routes:', error.message);
}

try {
  const lhdnSubmissionRoutes = require('./routes/lhdnSubmissionRoutes');
  app.use('/api/lhdn-submissions', lhdnSubmissionRoutes);
  console.log('✅ LHDN submission routes loaded');
} catch (error) {
  console.error('❌ Error loading LHDN submission routes:', error.message);
}

try {
  const reportRoutes = require('./routes/reportRoutes');
  app.use('/api/reports', reportRoutes);
  console.log('✅ Report routes loaded');
} catch (error) {
  console.error('❌ Error loading report routes:', error.message);
}

try {
  const creditTransactionRoutes = require('./routes/creditTransactionRoutes');
  app.use('/api/credit-transactions', creditTransactionRoutes);
  console.log('✅ Credit transaction routes loaded');
} catch (error) {
  console.error('❌ Error loading credit transaction routes:', error.message);
}

try {
  const notificationRoutes = require('./routes/notificationRoutes');
  app.use('/api/notifications', notificationRoutes);
  console.log('✅ Notification routes loaded');
} catch (error) {
  console.error('❌ Error loading notification routes:', error.message);
}

try {
  const actionLogRoutes = require('./routes/actionLogRoutes');
  app.use('/api/action-logs', actionLogRoutes);
  console.log('✅ Action log routes loaded');
} catch (error) {
  console.error('❌ Error loading action log routes:', error.message);
}

try {
  const auditLogRoutes = require('./routes/auditLogRoutes');
  app.use('/api/audit-logs', auditLogRoutes);
  console.log('✅ Audit log routes loaded');
} catch (error) {
  console.error('❌ Error loading audit log routes:', error.message);
}

try {
  const taxCalculationRoutes = require('./routes/taxCalculationRoutes');
  app.use('/api/tax-calculations', taxCalculationRoutes);
  console.log('✅ Tax calculation routes loaded');
} catch (error) {
  console.error('❌ Error loading tax calculation routes:', error.message);
}

try {
  const workflowApprovalRoutes = require('./routes/workflowApprovalRoutes');
  app.use('/api/workflow-approvals', workflowApprovalRoutes);
  console.log('✅ Workflow approval routes loaded');
} catch (error) {
  console.error('❌ Error loading workflow approval routes:', error.message);
}

try {
  const userActionLogRoutes = require('./routes/userActionLogRoutes');
  app.use('/api/user-action-logs', userActionLogRoutes);
  console.log('✅ User action log routes loaded');
} catch (error) {
  console.error('❌ Error loading user action log routes:', error.message);
}

try {
  const workflowDefinitionRoutes = require('./routes/workflowDefinitionRoutes');
  app.use('/api/workflow-definitions', workflowDefinitionRoutes);
  console.log('✅ Workflow definition routes loaded');
} catch (error) {
  console.error('❌ Error loading workflow definition routes:', error.message);
}

try {
  const workflowInstanceRoutes = require('./routes/workflowInstanceRoutes');
  app.use('/api/workflow-instances', workflowInstanceRoutes);
  console.log('✅ Workflow instance routes loaded');
} catch (error) {
  console.error('❌ Error loading workflow instance routes:', error.message);
}

try {
  const workflowStepExecutionRoutes = require('./routes/workflowStepExecutionRoutes');
  app.use('/api/workflow-step-executions', workflowStepExecutionRoutes);
  console.log('✅ Workflow step execution routes loaded');
} catch (error) {
  console.error('❌ Error loading workflow step execution routes:', error.message);
}

try {
  const workflowStepDefinitionRoutes = require('./routes/workflowStepDefinitionRoutes');
  app.use('/api/workflow-step-definitions', workflowStepDefinitionRoutes);
  console.log('✅ Workflow step definition routes loaded');
} catch (error) {
  console.error('❌ Error loading workflow step definition routes:', error.message);
}

try {
  const workflowNotificationRoutes = require('./routes/workflowNotificationRoutes');
  app.use('/api/workflow-notifications', workflowNotificationRoutes);
  console.log('✅ Workflow notification routes loaded');
} catch (error) {
  console.error('❌ Error loading workflow notification routes:', error.message);
}

try {
  const aiInteractionLogRoutes = require('./routes/aiInteractionLogRoutes');
  app.use('/api/ai-interaction-logs', aiInteractionLogRoutes);
  console.log('✅ AI interaction log routes loaded');
} catch (error) {
  console.error('❌ Error loading AI interaction log routes:', error.message);
}

try {
  const aiDocumentAnalysisRoutes = require('./routes/aiDocumentAnalysisRoutes');
  app.use('/api/ai-document-analysis', aiDocumentAnalysisRoutes);
  console.log('✅ AI document analysis routes loaded');
} catch (error) {
  console.error('❌ Error loading AI document analysis routes:', error.message);
}

try {
  const aiWorkflowStateRoutes = require('./routes/aiWorkflowStateRoutes');
  app.use('/api/ai-workflow-states', aiWorkflowStateRoutes);
  console.log('✅ AI workflow state routes loaded');
} catch (error) {
  console.error('❌ Error loading AI workflow state routes:', error.message);
}

try {
  const aiStepAssistanceRoutes = require('./routes/aiStepAssistanceRoutes');
  app.use('/api/ai-step-assistance', aiStepAssistanceRoutes);
  console.log('✅ AI step assistance routes loaded');
} catch (error) {
  console.error('❌ Error loading AI step assistance routes:', error.message);
}

try {
  const taxFormRoutes = require('./routes/taxFormRoutes');
  app.use('/api/tax-forms', taxFormRoutes);
  console.log('✅ Tax form routes loaded');
} catch (error) {
  console.error('❌ Error loading tax form routes:', error.message);
}

try {
  const formCRoutes = require('./routes/formCRoutes');
  app.use('/api/form-c', formCRoutes);
  console.log('✅ Form C routes loaded');
} catch (error) {
  console.error('❌ Error loading Form C routes:', error.message);
}

try {
  const formFieldRoutes = require('./routes/formFieldRoutes');
  app.use('/api/form-fields', formFieldRoutes);
  console.log('✅ Form field routes loaded');
} catch (error) {
  console.error('❌ Error loading form field routes:', error.message);
}

try {
  const taxRulesRoutes = require('./routes/taxRulesRoutes');
  app.use('/api/tax-rules', taxRulesRoutes);
  console.log('✅ Tax rules routes loaded');
} catch (error) {
  console.error('❌ Error loading tax rules routes:', error.message);
}

try {
  const clientDocumentRoutes = require('./routes/clientDocumentRoutes');
  app.use('/api/documents', clientDocumentRoutes);
  console.log('✅ Client document routes loaded');
} catch (error) {
  console.error('❌ Error loading client document routes:', error.message);
}

try {
  const financialStatementRoutes = require('./routes/financialStatementRoutes');
  app.use('/api/financial-statements', financialStatementRoutes);
  console.log('✅ Financial statement routes loaded');
} catch (error) {
  console.error('❌ Error loading financial statement routes:', error.message);
}

try {
  const ssmDocumentRoutes = require('./routes/ssmDocumentRoutes');
  app.use('/api/ssm-documents', ssmDocumentRoutes);
  console.log('✅ SSM document routes loaded');
} catch (error) {
  console.error('❌ Error loading SSM document routes:', error.message);
}

try {
  const userCreditHistoryRoutes = require('./routes/userCreditHistoryRoutes');
  app.use('/api/user-credit-history', userCreditHistoryRoutes);
  console.log('✅ User credit history routes loaded');
} catch (error) {
  console.error('❌ Error loading user credit history routes:', error.message);
}

try {
  const eInvoiceRoutes = require('./routes/eInvoiceRoutes');
  app.use('/api/e-invoices', eInvoiceRoutes);
  console.log('✅ E-invoice routes loaded');
} catch (error) {
  console.error('❌ Error loading e-invoice routes:', error.message);
}

try {
  const clientHistoryRoutes = require('./routes/clientHistoryRoutes');
  app.use('/api/client-history', clientHistoryRoutes);
  console.log('✅ Client history routes loaded');
} catch (error) {
  console.error('❌ Error loading client history routes:', error.message);
}

try {
  const lookupRoutes = require('./routes/lookupRoutes');
  app.use('/api/lookup', lookupRoutes);
  console.log('✅ Lookup routes loaded');
} catch (error) {
  console.error('❌ Error loading lookup routes:', error.message);
}

console.log('✅ All routes configured');

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

console.log('✅ Error handling configured');

// MongoDB connection
console.log('🔗 Setting up MongoDB connection...');
console.log('MongoDB URI:', process.env.MONGODB_URI ? 'Set' : 'Not set');

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/iblizztax', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ Connected to MongoDB successfully');
  
  app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`🌐 Health check: http://localhost:${PORT}/health`);
    console.log('🎯 Ready for 100% API success rate testing!');
  });
})
.catch((error) => {
  console.error('❌ MongoDB connection error:', error);
  
  // Start server without MongoDB for testing
  console.log('⚠️ Starting server without MongoDB...');
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT} (no DB)`);
    console.log(`🌐 Health check: http://localhost:${PORT}/health`);
    console.log('🎯 Ready for API testing!');
  });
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
