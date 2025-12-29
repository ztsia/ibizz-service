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
const TaxFilingWorkflowRepository = require('./TaxFilingWorkflowRepository');
const TaxFilingConversationRepository = require('./TaxFilingConversationRepository');
const TaxFilingDocumentRepository = require('./TaxFilingDocumentRepository');
const TaxFilingAdjustmentsRepository = require('./TaxFilingAdjustmentsRepository');
const TaxFilingDividendsRepository = require('./TaxFilingDividendsRepository');
const TaxFillingFinancialItemRepository = require('./TaxFillingFinancialItemRepository');
const TaxFilingTaxResultsRepository = require('./TaxFilingTaxResultsRepository');
const TaxFilingManualEntryRepository = require('./TaxFilingManualEntryRepository');
const TaxFilingReviewStatusesRepository = require('./TaxFilingReviewStatusesRepository');

// AI Integration - commented out (files not found)
// const AiWorkflowStateRepository = require('./AiWorkflowStateRepository');
// const AiStepAssistanceRepository = require('./AiStepAssistanceRepository');
// const AiInteractionLogRepository = require('./AiInteractionLogRepository');
// const AiDocumentAnalysisRepository = require('./AiDocumentAnalysisRepository');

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
const InterestIncomeRepository = require('./InterestIncomeRepository');
const InterestRestrictionRepository = require('./InterestRestrictionRepository');
const RentalIncomeRepository = require('./RentalIncomeRepository');
const CapitalAllowanceRepository = require('./CapitalAllowanceRepository');
const FixedAssetRepository = require('./FixedAssetRepository');
const HirePurchaseRepository = require('./HirePurchaseRepository');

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
const FAHPCAJobRepository = require('./FAHPCAJobRepository');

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
  TaxFilingWorkflowRepository,
  TaxFilingConversationRepository,
  TaxFilingDocumentRepository,
  TaxFilingAdjustmentsRepository,
  TaxFilingDividendsRepository,
  TaxFillingFinancialItemRepository,
  TaxFilingTaxResultsRepository,
  TaxFilingManualEntryRepository,
  TaxFilingReviewStatusesRepository,
  
  // AI Integration - commented out (files not found)
  // AiWorkflowStateRepository,
  // AiStepAssistanceRepository,
  // AiInteractionLogRepository,
  // AiDocumentAnalysisRepository,
  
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
  InterestIncomeRepository,
  InterestRestrictionRepository,
  RentalIncomeRepository,
  CapitalAllowanceRepository,
  FixedAssetRepository,
  HirePurchaseRepository,
  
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
  FAHPCAJobRepository,
  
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
  createTaxFilingWorkflowRepository: () => new TaxFilingWorkflowRepository(),
  createTaxFilingConversationRepository: () => new TaxFilingConversationRepository(),
  createTaxFilingDocumentRepository: () => new TaxFilingDocumentRepository(),
  createTaxFilingAdjustmentsRepository: () => new TaxFilingAdjustmentsRepository(),
  createTaxFilingDividendsRepository: () => new TaxFilingDividendsRepository(),
  createTaxFillingFinancialItemRepository: () => new TaxFillingFinancialItemRepository(),
  createInterestIncomeRepository: () => new InterestIncomeRepository(),
  createInterestRestrictionRepository: () => new InterestRestrictionRepository(),
  createRentalIncomeRepository: () => new RentalIncomeRepository(),
  createCapitalAllowanceRepository: () => new CapitalAllowanceRepository(),
  createFixedAssetRepository: () => new FixedAssetRepository(),
  createHirePurchaseRepository: () => new HirePurchaseRepository(),
  createTaxFormRepository: () => new TaxFormRepository(),
  createFormFieldRepository: () => new FormFieldRepository(),
  createFormCRepository: () => new FormCRepository(),
  createTaxCalculationRepository: () => new TaxCalculationRepository()
  ,
  createFAHPCAJobRepository: () => new FAHPCAJobRepository()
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
      'TaxFilingWorkflow': TaxFilingWorkflowRepository,
      'TaxFilingConversation': TaxFilingConversationRepository,
      'TaxFilingDocument': TaxFilingDocumentRepository,
      'TaxFilingAdjustments': TaxFilingAdjustmentsRepository,
      'TaxFilingDividends': TaxFilingDividendsRepository,
      'TaxFillingFinancialItem': TaxFillingFinancialItemRepository,
      'InterestIncome': InterestIncomeRepository,
      'InterestRestriction': InterestRestrictionRepository,
      'RentalIncome': RentalIncomeRepository,
      'CapitalAllowance': CapitalAllowanceRepository,
      'TaxForm': TaxFormRepository,
      'FormField': FormFieldRepository,
      'FormC': FormCRepository,
      'TaxCalculation': TaxCalculationRepository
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
      'TaxFilingWorkflow',
      'TaxFilingConversation',
      'TaxFilingDocument',
      'TaxFilingAdjustments',
      'TaxFilingDividends',
      'TaxFillingFinancialItem',
      'InterestIncome',
      'InterestRestriction',
      'RentalIncome',
      'CapitalAllowance',
      'TaxForm',
      'FormField',
      'FormC',
      'TaxCalculation'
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
