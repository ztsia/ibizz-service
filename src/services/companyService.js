const CompanyRepository = require('../repositories/companyRepository');
const { ERROR_CODES } = require('../constants/errorCodes');

/**
 * Service class for handling company-related business logic
 */
class CompanyService {
  /**
   * Get all company records with pagination and filtering
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Company records with pagination info
   */
  static async getAllCompanies(filters = {}, options = {}) {
    try {
      const { page = 1, limit = 10 } = options;
      const skip = (page - 1) * limit;

      const [companies, total] = await Promise.all([
        CompanyRepository.find(filters, { skip, limit, sort: { createdAt: -1 } }),
        CompanyRepository.countDocuments(filters)
      ]);

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      };

      return {
        data: companies,
        pagination
      };
    } catch (error) {
      console.error('Error in CompanyService.getAllCompanies:', error);
      throw error;
    }
  }

  /**
   * Get company record by ID
   * @param {string} id - Company record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Company record or null if not found
   */
  static async getCompanyById(id, userId) {
    try {
      const company = await CompanyRepository.findById(id);
      
      if (!company || company.userId.toString() !== userId) {
        return null;
      }

      return company;
    } catch (error) {
      console.error('Error in CompanyService.getCompanyById:', error);
      throw error;
    }
  }

  /**
   * Create a new company record
   * @param {Object} companyData - Company data
   * @returns {Promise<Object>} Created company record
   */
  static async createCompany(companyData) {
    try {
      // Validate business rules
      await this.validateCompanyData(companyData);

      // Check for duplicate registration number
      const existingCompany = await CompanyRepository.findOne({
        registrationNumber: companyData.registrationNumber
      });
      
      if (existingCompany) {
        throw new Error('Company with this registration number already exists');
      }

      // Set default values
      const processedData = {
        ...companyData,
        isActive: companyData.isActive !== undefined ? companyData.isActive : true,
        directors: companyData.directors || [],
        shareholders: companyData.shareholders || [],
        documents: companyData.documents || [],
        address: {
          ...companyData.address,
          country: companyData.address?.country || 'Malaysia'
        }
      };

      // Calculate share percentages if not provided
      if (processedData.shareholders.length > 0) {
        processedData.shareholders = this.calculateSharePercentages(processedData.shareholders, processedData.numberOfShares);
      }

      const company = await CompanyRepository.create(processedData);
      return company;
    } catch (error) {
      console.error('Error in CompanyService.createCompany:', error);
      throw error;
    }
  }

  /**
   * Update company record
   * @param {string} id - Company record ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated company record or null if not found
   */
  static async updateCompany(id, updateData, userId) {
    try {
      // Check if company exists and belongs to user
      const existingCompany = await this.getCompanyById(id, userId);
      if (!existingCompany) {
        return null;
      }

      // Validate business rules for update
      const mergedData = { ...existingCompany.toObject(), ...updateData };
      await this.validateCompanyData(mergedData, true);

      // Check for duplicate registration number (excluding current company)
      if (updateData.registrationNumber) {
        const duplicateCompany = await CompanyRepository.findOne({
          registrationNumber: updateData.registrationNumber,
          _id: { $ne: id }
        });
        
        if (duplicateCompany) {
          throw new Error('Company with this registration number already exists');
        }
      }

      // Recalculate share percentages if shareholders are updated
      if (updateData.shareholders) {
        updateData.shareholders = this.calculateSharePercentages(
          updateData.shareholders, 
          updateData.numberOfShares || existingCompany.numberOfShares
        );
      }

      const company = await CompanyRepository.findByIdAndUpdate(id, updateData, { new: true });
      return company;
    } catch (error) {
      console.error('Error in CompanyService.updateCompany:', error);
      throw error;
    }
  }

  /**
   * Delete company record
   * @param {string} id - Company record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  static async deleteCompany(id, userId) {
    try {
      // Check if company exists and belongs to user
      const existingCompany = await this.getCompanyById(id, userId);
      if (!existingCompany) {
        return false;
      }

      await CompanyRepository.findByIdAndDelete(id);
      return true;
    } catch (error) {
      console.error('Error in CompanyService.deleteCompany:', error);
      throw error;
    }
  }

  /**
   * Get company directors
   * @param {string} id - Company record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Array|null>} Directors array or null if company not found
   */
  static async getCompanyDirectors(id, userId) {
    try {
      const company = await this.getCompanyById(id, userId);
      if (!company) {
        return null;
      }

      return company.directors || [];
    } catch (error) {
      console.error('Error in CompanyService.getCompanyDirectors:', error);
      throw error;
    }
  }

  /**
   * Get company shareholders
   * @param {string} id - Company record ID
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Array|null>} Shareholders array or null if company not found
   */
  static async getCompanyShareholders(id, userId) {
    try {
      const company = await this.getCompanyById(id, userId);
      if (!company) {
        return null;
      }

      return company.shareholders || [];
    } catch (error) {
      console.error('Error in CompanyService.getCompanyShareholders:', error);
      throw error;
    }
  }

  /**
   * Get companies by business type
   * @param {string} userId - User ID
   * @param {string} businessType - Business type
   * @returns {Promise<Array>} Company records
   */
  static async getCompaniesByType(userId, businessType) {
    try {
      const companies = await CompanyRepository.find(
        { userId, businessType },
        { sort: { name: 1 } }
      );
      return companies;
    } catch (error) {
      console.error('Error in CompanyService.getCompaniesByType:', error);
      throw error;
    }
  }

  /**
   * Get active companies
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Active company records
   */
  static async getActiveCompanies(userId) {
    try {
      const companies = await CompanyRepository.find(
        { userId, isActive: true },
        { sort: { name: 1 } }
      );
      return companies;
    } catch (error) {
      console.error('Error in CompanyService.getActiveCompanies:', error);
      throw error;
    }
  }

  /**
   * Search companies by name or registration number
   * @param {string} userId - User ID
   * @param {string} searchTerm - Search term
   * @returns {Promise<Array>} Matching company records
   */
  static async searchCompanies(userId, searchTerm) {
    try {
      const companies = await CompanyRepository.find({
        userId,
        $or: [
          { name: new RegExp(searchTerm, 'i') },
          { registrationNumber: new RegExp(searchTerm, 'i') }
        ]
      }, { sort: { name: 1 } });
      
      return companies;
    } catch (error) {
      console.error('Error in CompanyService.searchCompanies:', error);
      throw error;
    }
  }

  /**
   * Get company statistics for dashboard
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Company statistics
   */
  static async getCompanyStatistics(userId) {
    try {
      const companies = await CompanyRepository.find({ userId });

      const stats = {
        totalCompanies: companies.length,
        activeCompanies: 0,
        totalAuthorizedCapital: 0,
        totalPaidUpCapital: 0,
        companiesByType: {},
        companiesByIndustry: {},
        averageCapital: 0
      };

      companies.forEach(company => {
        if (company.isActive) {
          stats.activeCompanies += 1;
        }
        
        stats.totalAuthorizedCapital += company.authorizedCapital || 0;
        stats.totalPaidUpCapital += company.paidUpCapital || 0;
        
        // Count by business type
        if (!stats.companiesByType[company.businessType]) {
          stats.companiesByType[company.businessType] = 0;
        }
        stats.companiesByType[company.businessType] += 1;
        
        // Count by industry
        if (company.industry) {
          if (!stats.companiesByIndustry[company.industry]) {
            stats.companiesByIndustry[company.industry] = 0;
          }
          stats.companiesByIndustry[company.industry] += 1;
        }
      });

      if (companies.length > 0) {
        stats.averageCapital = stats.totalPaidUpCapital / companies.length;
      }

      return stats;
    } catch (error) {
      console.error('Error in CompanyService.getCompanyStatistics:', error);
      throw error;
    }
  }

  /**
   * Add director to company
   * @param {string} companyId - Company ID
   * @param {Object} directorData - Director data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated company or null if not found
   */
  static async addDirector(companyId, directorData, userId) {
    try {
      const company = await this.getCompanyById(companyId, userId);
      if (!company) {
        return null;
      }

      // Validate director data
      if (!directorData.name || !directorData.icNumber) {
        throw new Error('Director name and IC number are required');
      }

      // Check if director already exists
      const existingDirector = company.directors.find(
        dir => dir.icNumber === directorData.icNumber
      );
      
      if (existingDirector) {
        throw new Error('Director with this IC number already exists');
      }

      const newDirector = {
        ...directorData,
        appointmentDate: directorData.appointmentDate || new Date(),
        isActive: directorData.isActive !== undefined ? directorData.isActive : true
      };

      const updatedCompany = await CompanyRepository.findByIdAndUpdate(
        companyId,
        { $push: { directors: newDirector } },
        { new: true }
      );

      return updatedCompany;
    } catch (error) {
      console.error('Error in CompanyService.addDirector:', error);
      throw error;
    }
  }

  /**
   * Add shareholder to company
   * @param {string} companyId - Company ID
   * @param {Object} shareholderData - Shareholder data
   * @param {string} userId - User ID for ownership verification
   * @returns {Promise<Object|null>} Updated company or null if not found
   */
  static async addShareholder(companyId, shareholderData, userId) {
    try {
      const company = await this.getCompanyById(companyId, userId);
      if (!company) {
        return null;
      }

      // Validate shareholder data
      if (!shareholderData.name || !shareholderData.icNumber || !shareholderData.shares) {
        throw new Error('Shareholder name, IC number, and shares are required');
      }

      // Check if shareholder already exists
      const existingShareholder = company.shareholders.find(
        sh => sh.icNumber === shareholderData.icNumber
      );
      
      if (existingShareholder) {
        throw new Error('Shareholder with this IC number already exists');
      }

      // Calculate percentage
      const percentage = company.numberOfShares > 0 
        ? (shareholderData.shares / company.numberOfShares) * 100 
        : 0;

      const newShareholder = {
        ...shareholderData,
        percentage: Math.round(percentage * 100) / 100 // Round to 2 decimal places
      };

      const updatedCompany = await CompanyRepository.findByIdAndUpdate(
        companyId,
        { $push: { shareholders: newShareholder } },
        { new: true }
      );

      return updatedCompany;
    } catch (error) {
      console.error('Error in CompanyService.addShareholder:', error);
      throw error;
    }
  }

  /**
   * Calculate share percentages for shareholders
   * @param {Array} shareholders - Array of shareholders
   * @param {number} totalShares - Total number of shares
   * @returns {Array} Shareholders with calculated percentages
   */
  static calculateSharePercentages(shareholders, totalShares) {
    if (!totalShares || totalShares === 0) {
      return shareholders.map(sh => ({ ...sh, percentage: 0 }));
    }

    return shareholders.map(shareholder => ({
      ...shareholder,
      percentage: shareholder.shares ? 
        Math.round((shareholder.shares / totalShares) * 100 * 100) / 100 : 0
    }));
  }

  /**
   * Validate company data
   * @param {Object} companyData - Company data to validate
   * @param {boolean} isUpdate - Whether this is an update operation
   * @throws {Error} If validation fails
   */
  static async validateCompanyData(companyData, isUpdate = false) {
    // Validate required fields for creation
    if (!isUpdate) {
      if (!companyData.userId) {
        throw new Error('User ID is required');
      }
      if (!companyData.name) {
        throw new Error('Company name is required');
      }
      if (!companyData.registrationNumber) {
        throw new Error('Registration number is required');
      }
      if (!companyData.incorporationDate) {
        throw new Error('Incorporation date is required');
      }
      if (!companyData.businessType) {
        throw new Error('Business type is required');
      }
    }

    // Validate incorporation date
    if (companyData.incorporationDate) {
      const incorporationDate = new Date(companyData.incorporationDate);
      const currentDate = new Date();
      if (incorporationDate > currentDate) {
        throw new Error('Incorporation date cannot be in the future');
      }
    }

    // Validate capital amounts
    if (companyData.authorizedCapital !== undefined && companyData.authorizedCapital < 0) {
      throw new Error('Authorized capital cannot be negative');
    }

    if (companyData.paidUpCapital !== undefined && companyData.paidUpCapital < 0) {
      throw new Error('Paid-up capital cannot be negative');
    }

    // Validate paid-up capital doesn't exceed authorized capital
    if (companyData.authorizedCapital !== undefined && companyData.paidUpCapital !== undefined) {
      if (companyData.paidUpCapital > companyData.authorizedCapital) {
        throw new Error('Paid-up capital cannot exceed authorized capital');
      }
    }

    // Validate number of shares
    if (companyData.numberOfShares !== undefined && companyData.numberOfShares <= 0) {
      throw new Error('Number of shares must be greater than zero');
    }

    // Validate share value
    if (companyData.shareValue !== undefined && companyData.shareValue < 0) {
      throw new Error('Share value cannot be negative');
    }

    // Validate business type
    if (companyData.businessType) {
      const validBusinessTypes = ['private_limited', 'public_limited', 'sole_proprietorship', 'partnership', 'llp', 'other'];
      if (!validBusinessTypes.includes(companyData.businessType)) {
        throw new Error('Invalid business type');
      }
    }

    // Validate arrays
    if (companyData.directors && !Array.isArray(companyData.directors)) {
      throw new Error('Directors must be an array');
    }

    if (companyData.shareholders && !Array.isArray(companyData.shareholders)) {
      throw new Error('Shareholders must be an array');
    }

    if (companyData.documents && !Array.isArray(companyData.documents)) {
      throw new Error('Documents must be an array');
    }

    // Validate email format if provided
    if (companyData.contactInfo?.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(companyData.contactInfo.email)) {
        throw new Error('Invalid email format');
      }
    }
  }
}

module.exports = CompanyService;