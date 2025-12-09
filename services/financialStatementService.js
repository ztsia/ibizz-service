const FinancialStatementRepository = require('../repositories/FinancialStatementRepository');
const ClientRepository = require('../repositories/ClientRepository');
const ClientDocumentRepository = require('../repositories/ClientDocumentRepository');
const { ERROR_CODES } = require('../utils/errorCodes');

/**
 * Financial Statement Service
 * Business logic for financial statement operations
 */
class FinancialStatementService {
  /**
   * Create a new financial statement
   */
  async createFinancialStatement(statementData, user) {
    try {
      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        const error = new Error('Insufficient permissions to create financial statements');
        error.statusCode = 403;
        throw error;
      }

      // Validate client exists
      if (statementData.clientId) {
        const client = await ClientRepository.findById(statementData.clientId);
        if (!client) {
          const error = new Error('Client not found');
          error.statusCode = 404;
          throw error;
        }
      }

      // Validate document exists if provided
      if (statementData.documentId) {
        const document = await ClientDocumentRepository.findById(statementData.documentId);
        if (!document) {
          const error = new Error('Document not found');
          error.statusCode = 404;
          throw error;
        }
      }

      // Set default values
      if (!statementData.statementDate) {
        statementData.statementDate = new Date();
      }
      if (!statementData.importedDate) {
        statementData.importedDate = new Date();
      }

      const statement = await FinancialStatementRepository.create(statementData);
      return statement;
    } catch (error) {
      console.error('Error in createFinancialStatement:', error);
      throw error;
    }
  }

  /**
   * Get financial statements with filtering and pagination
   */
  async getFinancialStatements(filters, pagination, user) {
    try {
      // Apply role-based filtering
      const queryFilters = { ...filters };
      
      if (user.role === 'client') {
        // Clients can only see their own statements
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (client) {
          queryFilters.clientId = client._id;
        } else {
          return { statements: [], total: 0, page: pagination.page, totalPages: 0 };
        }
      }

      // Remove undefined filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '') {
          delete queryFilters[key];
        }
      });

      const result = await FinancialStatementRepository.findWithPagination(queryFilters, pagination);
      return result;
    } catch (error) {
      // Initialize logger
      const logger = (() => {
        try {
          const loggerModule = require('../logger.js');
          return loggerModule.logger || loggerModule.default?.logger || console;
        } catch (e) {
          return console;
        }
      })();
      logger.error('Error in getFinancialStatements:', error);
      throw error;
    }
  }

  /**
   * Get financial statement by ID
   */
  async getFinancialStatementById(statementId, user) {
    try {
      const statement = await FinancialStatementRepository.findById(statementId);
      
      if (!statement) {
        return null;
      }

      // Check permissions
      if (user.role === 'client') {
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!client || statement.clientId.toString() !== client._id.toString()) {
          const error = new Error('Access denied to this financial statement');
          error.statusCode = 403;
          throw error;
        }
      }

      return statement;
    } catch (error) {
      console.error('Error in getFinancialStatementById:', error);
      throw error;
    }
  }

  /**
   * Update financial statement
   */
  async updateFinancialStatement(statementId, updateData, user) {
    try {
      // Check if statement exists and user has permission
      const existingStatement = await this.getFinancialStatementById(statementId, user);
      if (!existingStatement) {
        return null;
      }

      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        const error = new Error('Insufficient permissions to update financial statements');
        error.statusCode = 403;
        throw error;
      }

      // Validate references if being updated
      if (updateData.clientId && updateData.clientId !== existingStatement.clientId.toString()) {
        const client = await ClientRepository.findById(updateData.clientId);
        if (!client) {
          const error = new Error('Client not found');
          error.statusCode = 404;
          throw error;
        }
      }

      if (updateData.documentId && updateData.documentId !== existingStatement.documentId?.toString()) {
        const document = await ClientDocumentRepository.findById(updateData.documentId);
        if (!document) {
          const error = new Error('Document not found');
          error.statusCode = 404;
          throw error;
        }
      }

      const statement = await FinancialStatementRepository.update(statementId, updateData);
      return statement;
    } catch (error) {
      console.error('Error in updateFinancialStatement:', error);
      throw error;
    }
  }

  /**
   * Delete financial statement
   */
  async deleteFinancialStatement(statementId, user) {
    try {
      // Check if statement exists and user has permission
      const existingStatement = await this.getFinancialStatementById(statementId, user);
      if (!existingStatement) {
        return false;
      }

      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        const error = new Error('Insufficient permissions to delete financial statements');
        error.statusCode = 403;
        throw error;
      }

      await FinancialStatementRepository.delete(statementId);
      return true;
    } catch (error) {
      console.error('Error in deleteFinancialStatement:', error);
      throw error;
    }
  }

  /**
   * Get financial statements by client ID
   */
  async getStatementsByClient(clientId, user) {
    try {
      // Validate client exists
      const client = await ClientRepository.findById(clientId);
      if (!client) {
        const error = new Error('Client not found');
        error.statusCode = 404;
        throw error;
      }

      // Check permissions
      if (user.role === 'client') {
        const userClient = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!userClient || clientId !== userClient._id.toString()) {
          const error = new Error('Access denied to this client');
          error.statusCode = 403;
          throw error;
        }
      }

      const statements = await FinancialStatementRepository.findByClient(clientId);
      return statements;
    } catch (error) {
      console.error('Error in getStatementsByClient:', error);
      throw error;
    }
  }

  /**
   * Get financial statements by financial year
   */
  async getStatementsByYear(financialYear, filters, user) {
    try {
      const queryFilters = { financialYear, ...filters };
      
      // Apply role-based filtering
      if (user.role === 'client') {
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (client) {
          queryFilters.clientId = client._id;
        } else {
          return [];
        }
      }

      // Remove undefined filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '') {
          delete queryFilters[key];
        }
      });

      const statements = await FinancialStatementRepository.findByYear(financialYear, queryFilters);
      return statements;
    } catch (error) {
      console.error('Error in getStatementsByYear:', error);
      throw error;
    }
  }

  /**
   * Get financial statements by type
   */
  async getStatementsByType(statementType, filters, user) {
    try {
      const queryFilters = { statementType, ...filters };
      
      // Apply role-based filtering
      if (user.role === 'client') {
        const client = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (client) {
          queryFilters.clientId = client._id;
        } else {
          return [];
        }
      }

      // Remove undefined filters
      Object.keys(queryFilters).forEach(key => {
        if (queryFilters[key] === undefined || queryFilters[key] === '') {
          delete queryFilters[key];
        }
      });

      const statements = await FinancialStatementRepository.findByType(statementType, queryFilters);
      return statements;
    } catch (error) {
      console.error('Error in getStatementsByType:', error);
      throw error;
    }
  }

  /**
   * Import financial statement from document
   */
  async importFromDocument(documentId, user) {
    try {
      // Validate user permissions
      if (!['admin', 'tax_preparer'].includes(user.role)) {
        throw new AppError('Insufficient permissions to import financial statements', 403);
      }

      // Validate document exists
      const document = await ClientDocumentRepository.findById(documentId);
      if (!document) {
        throw new AppError('Document not found', 404);
      }

      // Check if statement already exists for this document
      const existingStatement = await FinancialStatementRepository.findByDocument(documentId);
      if (existingStatement) {
        throw new AppError('Financial statement already exists for this document', 400);
      }

      // Extract financial data from document (this would typically involve AI/ML processing)
      const extractedData = await this.extractFinancialData(document);
      
      const statementData = {
        clientId: document.client,
        documentId: documentId,
        financialYear: extractedData.financialYear || new Date().getFullYear(),
        statementType: extractedData.statementType || 'balance_sheet',
        statementData: extractedData.data || {},
        totalRevenue: extractedData.totalRevenue || 0,
        totalExpenses: extractedData.totalExpenses || 0,
        netProfit: extractedData.netProfit || 0,
        statementDate: extractedData.statementDate || new Date(),
        importedDate: new Date(),
        isImported: true
      };

      const statement = await FinancialStatementRepository.create(statementData);
      
      // Update document status
      await ClientDocumentRepository.update(documentId, {
        status: 'Completed',
        isProcessed: true,
        processedAt: new Date()
      });

      return statement;
    } catch (error) {
      console.error('Error in importFromDocument:', error);
      throw error;
    }
  }

  /**
   * Extract financial data from document (placeholder for AI/ML processing)
   */
  async extractFinancialData(document) {
    try {
      // This would typically involve AI/ML processing to extract financial data
      // For now, return a basic structure
      return {
        financialYear: new Date().getFullYear(),
        statementType: 'balance_sheet',
        data: {
          assets: {},
          liabilities: {},
          equity: {}
        },
        totalRevenue: 0,
        totalExpenses: 0,
        netProfit: 0,
        statementDate: new Date()
      };
    } catch (error) {
      console.error('Error in extractFinancialData:', error);
      throw error;
    }
  }

  /**
   * Generate financial summary for a client
   */
  async generateFinancialSummary(clientId, financialYear, user) {
    try {
      // Validate client exists
      const client = await ClientRepository.findById(clientId);
      if (!client) {
        throw new AppError('Client not found', 404);
      }

      // Check permissions
      if (user.role === 'client') {
        const userClient = await ClientRepository.findOne({ assignedPreparer: user._id });
        if (!userClient || clientId !== userClient._id.toString()) {
          throw new AppError('Access denied to this client', 403);
        }
      }

      const statements = await FinancialStatementRepository.findByClientAndYear(clientId, financialYear);
      
      const summary = {
        clientId,
        financialYear,
        totalStatements: statements.length,
        statementTypes: {},
        totalRevenue: 0,
        totalExpenses: 0,
        netProfit: 0,
        generatedAt: new Date()
      };

      statements.forEach(statement => {
        // Count by type
        if (!summary.statementTypes[statement.statementType]) {
          summary.statementTypes[statement.statementType] = 0;
        }
        summary.statementTypes[statement.statementType]++;

        // Sum financial figures
        summary.totalRevenue += statement.totalRevenue || 0;
        summary.totalExpenses += statement.totalExpenses || 0;
        summary.netProfit += statement.netProfit || 0;
      });

      return summary;
    } catch (error) {
      console.error('Error in generateFinancialSummary:', error);
      throw error;
    }
  }
}

module.exports = new FinancialStatementService();