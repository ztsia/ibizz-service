const fs = require('fs');
const path = require('path');

// Try to use logger if available, otherwise use console
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Worksheet Template Service
 * Loads and processes HTML templates for PDF generation
 */
class WorksheetTemplateService {
  static templatesPath = path.join(__dirname, '../templates/forms');

  /**
   * Get template file path for a worksheet code
   * @param {string} worksheetCode - Worksheet code (e.g., 'HK-PC1', 'HK-E')
   * @returns {string} Template file path
   */
  static getTemplatePath(worksheetCode) {
    // Convert worksheet code to filename (e.g., 'HK-PC1' -> 'hk-pc1.html')
    const filename = worksheetCode.toLowerCase() + '.html';
    return path.join(this.templatesPath, filename);
  }

  /**
   * Load template from file
   * @param {string} worksheetCode - Worksheet code
   * @returns {Promise<string>} Template HTML content
   */
  static async loadTemplate(worksheetCode) {
    const templatePath = this.getTemplatePath(worksheetCode);
    
    try {
      if (!fs.existsSync(templatePath)) {
        throw new Error(`Template not found for worksheet: ${worksheetCode}`);
      }
      
      const template = fs.readFileSync(templatePath, 'utf8');
      logger.info(`✅ Template loaded for ${worksheetCode}`);
      return template;
    } catch (error) {
      logger.error(`❌ Error loading template for ${worksheetCode}:`, error);
      throw new Error(`Failed to load template: ${error.message}`);
    }
  }

  /**
   * Render template with data
   * @param {string} template - Template HTML string
   * @param {Object} data - Data to fill in template
   * @returns {string} Rendered HTML
   */
  static renderTemplate(template, data = {}) {
    let rendered = template;
    
    // Enhanced template replacement: {{variableName}} or {{object.property}} -> value
    // Supports nested object paths like {{businessIncome.aggregateStatutoryIncome}}
    const regex = /\{\{([\w.]+)\}\}/g;
    
    rendered = rendered.replace(regex, (match, path) => {
      const value = this.getNestedValue(data, path);
      if (value === undefined || value === null) {
        return '0'; // Replace with '0' for numeric fields if value not provided
      }
      return String(value);
    });
    
    // Add generated date if not provided
    if (!data.generatedDate) {
      rendered = rendered.replace(/\{\{generatedDate\}\}/g, new Date().toLocaleDateString('en-MY'));
    }
    
    return rendered;
  }

  /**
   * Get nested value from object using dot notation path
   * @param {Object} obj - Object to get value from
   * @param {string} path - Dot notation path (e.g., 'businessIncome.aggregateStatutoryIncome')
   * @returns {*} Value at path or undefined
   */
  static getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  /**
   * Get available templates
   * @returns {Array<string>} List of available worksheet codes
   */
  static getAvailableTemplates() {
    try {
      if (!fs.existsSync(this.templatesPath)) {
        return [];
      }
      
      const files = fs.readdirSync(this.templatesPath);
      return files
        .filter(file => file.endsWith('.html'))
        .map(file => {
          // Convert filename back to worksheet code (e.g., 'hk-pc1.html' -> 'HK-PC1')
          const baseName = path.basename(file, '.html');
          return baseName.split('-').map(part => 
            part.charAt(0).toUpperCase() + part.slice(1).toUpperCase()
          ).join('-');
        });
    } catch (error) {
      logger.error('Error getting available templates:', error);
      return [];
    }
  }

  /**
   * Check if template exists for worksheet code
   * @param {string} worksheetCode - Worksheet code
   * @returns {boolean} True if template exists
   */
  static templateExists(worksheetCode) {
    const templatePath = this.getTemplatePath(worksheetCode);
    return fs.existsSync(templatePath);
  }
}

module.exports = WorksheetTemplateService;

