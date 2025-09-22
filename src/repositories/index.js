/**
 * Repository Index
 * Exports all repository classes for easy importing
 */

// Repository exports
const BaseRepository = require('./BaseRepository');

// Core User Management
const UserRepository = require('./UserRepository');
const ClientRepository = require('./ClientRepository');
const ClientDocumentRepository = require('./ClientDocumentRepository');
const ClientHistoryRepository = require('./ClientHistoryRepository');
const UserActionLogRepository = require('./UserActionLogRepository');
const UserCreditHistoryRepository = require('./UserCreditHistoryRepository');

// Tax Filing and Workflow
const TaxFilingRepository = require('./TaxFilingRepository');
const WorkflowDefinitionRepository = require('./WorkflowDefinitionRepository');
const WorkflowStepDefinitionRepository = require('./WorkflowStepDefinitionRepository');
const WorkflowInstanceRepository = require('./WorkflowInstanceRepository');
const WorkflowStepExecutionRepository = require('./WorkflowStepExecutionRepository');
const WorkflowApprovalRepository = require('./WorkflowApprovalRepository');
const WorkflowNotificationRepository = require('./WorkflowNotificationRepository');

// AI Integration
const AiWorkflowStateRepository = require('./AiWorkflowStateRepository');
const AiStepAssistanceRepository = require('./AiStepAssistanceRepository');
const AiInteractionLogRepository = require('./AiInteractionLogRepository');
const AiDocumentAnalysisRepository = require('./AiDocumentAnalysisRepository');

// Tax Forms and Rules
const TaxFormRepository = require('./TaxFormRepository');
const FormFieldRepository = require('./FormFieldRepository');
const TaxRulesRepository = require('./TaxRulesRepository');
const FormCRepository = require('./FormCRepository');
const TaxCalculationRepository = require('./TaxCalculationRepository');

// Financial Data
const IncomeRepository = require('./IncomeRepository');
const DeductionRepository = require('./DeductionRepository');
const AssetRepository = require('./AssetRepository');
const DependentRepository = require('./DependentRepository');

// Business Entities
const CompanyRepository = require('./CompanyRepository');
const LlpRepository = require('./LlpRepository');
const PartnershipRepository = require('./PartnershipRepository');

// Document and Financial Statements
const FinancialStatementRepository = require('./FinancialStatementRepository');
const SsmDocumentRepository = require('./SsmDocumentRepository');

// Credit and Transactions
const CreditTransactionRepository = require('./CreditTransactionRepository');
const EInvoiceRepository = require('./EInvoiceRepository');

// Integration and Reporting
const LhdnSubmissionRepository = require('./LhdnSubmissionRepository');
const ReportRepository = require('./ReportRepository');

// Notifications and Audit
const NotificationRepository = require('./NotificationRepository');
const AuditLogRepository = require('./AuditLogRepository');

// Individual repository exports
module.exports = {
  // Base
  BaseRepository,
  
  // Core User Management
  UserRepository,
  ClientRepository,
  ClientDocumentRepository,
  ClientHistoryRepository,
  UserActionLogRepository,
  UserCreditHistoryRepository,
  
  // Tax Filing and Workflow
  TaxFilingRepository,
  WorkflowDefinitionRepository,
  WorkflowStepDefinitionRepository,
  WorkflowInstanceRepository,
  WorkflowStepExecutionRepository,
  WorkflowApprovalRepository,
  WorkflowNotificationRepository,
  
  // AI Integration
  AiWorkflowStateRepository,
  AiStepAssistanceRepository,
  AiInteractionLogRepository,
  AiDocumentAnalysisRepository,
  
  // Tax Forms and Rules
  TaxFormRepository,
  FormFieldRepository,
  TaxRulesRepository,
  FormCRepository,
  TaxCalculationRepository,
  
  // Financial Data
  IncomeRepository,
  DeductionRepository,
  AssetRepository,
  DependentRepository,
  
  // Business Entities
  CompanyRepository,
  LlpRepository,
  PartnershipRepository,
  
  // Document and Financial Statements
  FinancialStatementRepository,
  SsmDocumentRepository,
  
  // Credit and Transactions
  CreditTransactionRepository,
  EInvoiceRepository,
  
  // Integration and Reporting
  LhdnSubmissionRepository,
  ReportRepository,
  
  // Notifications and Audit
  NotificationRepository,
  AuditLogRepository,
  
  // Repository Factory Functions
  createUserRepository: () => new UserRepository(),
  createClientRepository: () => new ClientRepository(),
  createClientDocumentRepository: () => new ClientDocumentRepository(),
  createClientHistoryRepository: () => new ClientHistoryRepository(),
  createUserActionLogRepository: () => new UserActionLogRepository(),
  createUserCreditHistoryRepository: () => new UserCreditHistoryRepository(),
  createTaxFilingRepository: () => new TaxFilingRepository(),
  createTaxFormRepository: () => new TaxFormRepository(),
  createFormFieldRepository: () => new FormFieldRepository(),
  createFormCRepository: () => new FormCRepository(),
  createTaxCalculationRepository: () => new TaxCalculationRepository(),
  createWorkflowDefinitionRepository: () => new WorkflowDefinitionRepository(),
  createWorkflowInstanceRepository: () => new WorkflowInstanceRepository()
};

/**
 * Repository Manager Class
 * Provides a centralized way to access all repositories
 */
class RepositoryManager {
  constructor() {
    this._repositories = new Map();
  }

  /**
   * Get repository instance (singleton pattern)
   * @param {string} repositoryName - Name of the repository
   * @returns {BaseRepository} Repository instance
   */
  getRepository(repositoryName) {
    if (!this._repositories.has(repositoryName)) {
      const Repository = this.getRepositoryClass(repositoryName);
      if (Repository) {
        this._repositories.set(repositoryName, new Repository());
      } else {
        throw new Error(`Repository '${repositoryName}' not found`);
      }
    }
    return this._repositories.get(repositoryName);
  }

  /**
   * Get repository class
   * @param {string} repositoryName - Name of the repository
   * @returns {Function} Repository class
   */
  getRepositoryClass(repositoryName) {
    const repositories = {
      'User': UserRepository,
      'Client': ClientRepository,
      'ClientDocument': ClientDocumentRepository,
      'ClientHistory': ClientHistoryRepository,
      'UserActionLog': UserActionLogRepository,
      'UserCreditHistory': UserCreditHistoryRepository,
      'TaxFiling': TaxFilingRepository,
      'TaxForm': TaxFormRepository,
      'FormField': FormFieldRepository,
      'FormC': FormCRepository,
      'TaxCalculation': TaxCalculationRepository,
      'WorkflowDefinition': WorkflowDefinitionRepository,
      'WorkflowInstance': WorkflowInstanceRepository
    };
    
    return repositories[repositoryName];
  }

  /**
   * Get all available repository names
   * @returns {Array<string>} Array of repository names
   */
  getAvailableRepositories() {
    return [
      'User',
      'Client',
      'ClientDocument',
      'ClientHistory',
      'UserActionLog',
      'UserCreditHistory',
      'TaxFiling',
      'TaxForm',
      'FormField',
      'FormC',
      'TaxCalculation',
      'WorkflowDefinition',
      'WorkflowInstance'
    ];
  }

  /**
   * Clear all cached repository instances
   */
  clearCache() {
    this._repositories.clear();
  }

  /**
   * Get user repository
   * @returns {UserRepository} User repository instance
   */
  get users() {
    return this.getRepository('User');
  }

  /**
   * Get client repository
   * @returns {ClientRepository} Client repository instance
   */
  get clients() {
    return this.getRepository('Client');
  }

  /**
   * Get client document repository
   * @returns {ClientDocumentRepository} Client document repository instance
   */
  get clientDocuments() {
    return this.getRepository('ClientDocument');
  }

  /**
   * Get client history repository
   * @returns {ClientHistoryRepository} Client history repository instance
   */
  get clientHistory() {
    return this.getRepository('ClientHistory');
  }

  /**
   * Get user action log repository
   * @returns {UserActionLogRepository} User action log repository instance
   */
  get userActionLogs() {
    return this.getRepository('UserActionLog');
  }

  /**
   * Get user credit history repository
   * @returns {UserCreditHistoryRepository} User credit history repository instance
   */
  get userCreditHistory() {
    return this.getRepository('UserCreditHistory');
  }

  /**
   * Get tax filing repository
   * @returns {TaxFilingRepository} Tax filing repository instance
   */
  get taxFilings() {
    return this.getRepository('TaxFiling');
  }

  /**
   * Get tax form repository
   * @returns {TaxFormRepository} Tax form repository instance
   */
  get taxForms() {
    return this.getRepository('TaxForm');
  }

  /**
   * Get form field repository
   * @returns {FormFieldRepository} Form field repository instance
   */
  get formFields() {
    return this.getRepository('FormField');
  }

  /**
   * Get Form C repository
   * @returns {FormCRepository} Form C repository instance
   */
  get formC() {
    return this.getRepository('FormC');
  }

  /**
   * Get tax calculation repository
   * @returns {TaxCalculationRepository} Tax calculation repository instance
   */
  get taxCalculations() {
    return this.getRepository('TaxCalculation');
  }

  /**
   * Get workflow definition repository
   * @returns {WorkflowDefinitionRepository} Workflow definition repository instance
   */
  get workflowDefinitions() {
    return this.getRepository('WorkflowDefinition');
  }

  /**
   * Get workflow instance repository
   * @returns {WorkflowInstanceRepository} Workflow instance repository instance
   */
  get workflowInstances() {
    return this.getRepository('WorkflowInstance');
  }
}

// Export singleton instance
const repositoryManager = new RepositoryManager();

module.exports.RepositoryManager = RepositoryManager;
module.exports.repositories = repositoryManager;
module.exports.default = repositoryManager;

/**
 * Usage Examples:
 * 
 * // Method 1: Direct import
 * const { UserRepository, ClientRepository } = require('./repositories');
 * const userRepo = new UserRepository();
 * const clientRepo = new ClientRepository();
 * 
 * // Method 2: Using factory functions
 * const { createUserRepository, createClientRepository } = require('./repositories');
 * const userRepo = createUserRepository();
 * const clientRepo = createClientRepository();
 * 
 * // Method 3: Using Repository Manager (Singleton pattern)
 * const { repositories } = require('./repositories');
 * const userRepo = repositories.users;
 * const clientRepo = repositories.clients;
 * 
 * // Method 4: Using Repository Manager with getRepository
 * const { repositories } = require('./repositories');
 * const userRepo = repositories.getRepository('User');
 * const clientRepo = repositories.getRepository('Client');
 */