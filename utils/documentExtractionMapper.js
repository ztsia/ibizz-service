/**
 * Document Extraction Mapper Utility
 * 
 * Helper functions to map extraction results from AI engine to DocumentExtraction model
 */

/**
 * Maps extraction result from AI engine to DocumentExtraction schema
 * 
 * @param {Object} extractionResult - Result from AI extraction service
 * @param {Object} options - Mapping options
 * @param {String} options.taxFilingId - Tax filing ID
 * @param {String} options.clientId - Client ID
 * @param {String} options.userId - User ID
 * @param {String} options.extractionJobId - Extraction job ID (optional)
 * @returns {Object} DocumentExtraction document data
 */
function mapExtractionResult(extractionResult, options = {}) {
  const {
    taxFilingId,
    extractionJobId
  } = options;

  // Only taxFilingId is required
  if (!taxFilingId) {
    throw new Error('taxFilingId is required');
  }

  // Handle different result structures:
  // 1. Full result with classification and extraction (from /api/ai/extraction)
  // 2. Job result (from DocumentExtractionJob.extractionResult)
  // 3. Direct extraction result (from /api/documents/extract-excel-data)
  
  const { classification, extraction } = extractionResult;
  const classificationResult = classification?.result || classification;
  const extractionResultData = extraction?.result || extraction || extractionResult;

  // Extract document type
  const documentType = classificationResult?.classification?.documentType || 
                       classificationResult?.documentType ||
                       extractionResultData?.documentType ||
                       extractionResult?.documentType ||
                       'general_financial_documents'; // Default fallback

  // Extract file information
  const fileName = extractionResultData?.fileName || 
                   classificationResult?.fileName ||
                   extractionResult?.fileName ||
                   'document';
  const fileType = extractionResultData?.fileType || 
                   classificationResult?.fileType ||
                   extractionResult?.fileType ||
                   'unknown';
  const fileFormat = extractionResultData?.fileFormat || 
                     classificationResult?.fileType ||
                     extractionResult?.fileFormat ||
                     fileType;
  const fileSize = extractionResultData?.fileSize || 
                   classificationResult?.fileSize ||
                   extractionResult?.fileSize;

  // Build classification data
  const classificationData = classificationResult?.classification || classificationResult || {};
  const pageByPageTypes = classificationData.pageByPageTypes || 
                          classificationResult?.pageByPageTypes || 
                          [];

  // Extract company information from extracted data
  // Handle different structures: extractedData.extractedData or just extractedData
  const extractedData = extractionResultData?.extractedData || 
                        extractionResultData || 
                        extractionResult?.extractedData ||
                        {};
  const companyInfo = extractCompanyInformation(extractedData);

  // Build sections map if document has multiple sections
  const sections = buildSectionsMap(extractedData, pageByPageTypes);

  // Build extraction metadata
  const extractionMetadata = {
    extractionType: extractionResultData?.metadata?.extractionType || 
                    extractionResult?.metadata?.extractionType ||
                    'structured',
    promptKey: extractionResultData?.metadata?.promptKey || 
               extractionResult?.metadata?.promptKey ||
               classificationData?.extractionPromptKey,
    extractionSchema: extractionResultData?.metadata?.extractionSchema || 
                     extractionResult?.metadata?.extractionSchema ||
                     classificationData?.extractionSchema,
    timestamp: extractionResultData?.metadata?.timestamp || 
               extractionResult?.metadata?.timestamp ||
               new Date(),
    processingTime: extractionResultData?.metadata?.processingTime || 
                    extractionResult?.metadata?.processingTime ||
                    extraction?.processingTime,
    extractionMethod: extractedData?.pdfMetadata?.extractionMethod || 
                     extractedData?.excelMetadata?.extractionMethod || 
                     extractionResult?.extractionMethod ||
                     'parallel',
    pagesProcessed: extractedData?.pdfMetadata?.pagesProcessed || 
                    extractionResult?.pagesProcessed ||
                    pageByPageTypes?.length || 0,
    pagesFailed: extractedData?.pdfMetadata?.pagesFailed || 
                 extractionResult?.pagesFailed ||
                 0,
    sheetsProcessed: extractedData?.excelMetadata?.sheetsProcessed || 
                     extractionResult?.sheetsProcessed ||
                     0,
    sheetsFailed: extractedData?.excelMetadata?.sheetsFailed ||
                  extractionResult?.sheetsFailed ||
                  0
  };

  // Determine status
  const status = determineStatus(extractionResult);

  return {
    taxFilingId,
    extractionJobId,
    fileName,
    fileType,
    fileFormat,
    fileSize,
    mimeType: classificationResult?.metadata?.mimeType ||
              extractionResult?.mimeType,
    documentType,
    documentTypeName: classificationData?.documentTypeName ||
                     classificationData?.documentTypeName ||
                     documentType,
    classification: {
      confidence: classificationData?.confidence,
      subcategory: classificationData?.subcategory,
      keyInformation: classificationData?.keyInformation || [],
      suggestedUse: classificationData?.suggestedUse,
      reasoning: classificationData?.reasoning,
      pageByPageTypes: pageByPageTypes.map(page => ({
        pageNumber: page.pageNumber,
        sheetName: page.sheetName,
        sheetIndex: page.sheetIndex,
        documentType: page.documentType,
        confidence: page.confidence,
        indicators: page.indicators || []
      })),
      documentTypes: classificationData?.documentTypes || [documentType],
      totalPages: classificationData?.totalPages || 
                  extractedData?.pdfMetadata?.pages,
      totalSheets: extractedData?.excelMetadata?.totalSheets ||
                   extractionResult?.totalSheets ||
                   classificationData?.totalSheets
    },
    extractionMetadata,
    extractedData,
    companyInformation: companyInfo,
    sections,
    status,
    startedAt: extractionResult?.classification?.processingTime ? 
               new Date(Date.now() - extractionResult.classification.processingTime) : 
               extractionResult?.startedAt ||
               new Date(),
    completedAt: extractionResult?.extraction?.processingTime ? 
                 new Date() : 
                 extractionResult?.completedAt ||
                 new Date()
  };
}

/**
 * Extracts company information from extracted data
 * 
 * @param {Object} extractedData - Extracted data object
 * @returns {Object} Company information
 */
function extractCompanyInformation(extractedData) {
  // Try to find company information in various locations
  const companyInfo = {
    name: null,
    taxFileNumber: null,
    companyNumber: null,
    basisPeriod: null,
    yearOfAssessment: null
  };

  // Check top-level extractedData
  if (extractedData.companyName) {
    companyInfo.name = extractedData.companyName;
  }
  if (extractedData.taxFileNumber) {
    companyInfo.taxFileNumber = extractedData.taxFileNumber;
  }
  if (extractedData.companyNumber) {
    companyInfo.companyNumber = extractedData.companyNumber;
  }
  if (extractedData.basisPeriod) {
    companyInfo.basisPeriod = extractedData.basisPeriod;
  }
  if (extractedData.yearOfAssessment) {
    companyInfo.yearOfAssessment = extractedData.yearOfAssessment;
  }

  // Check in sections
  if (extractedData.sections) {
    for (const [, section] of Object.entries(extractedData.sections)) {
      if (section.data?.companyInformation) {
        const sectionInfo = section.data.companyInformation;
        if (!companyInfo.name && sectionInfo.name) {
          companyInfo.name = sectionInfo.name;
        }
        if (!companyInfo.taxFileNumber && sectionInfo.taxFileNumber) {
          companyInfo.taxFileNumber = sectionInfo.taxFileNumber;
        }
        if (!companyInfo.companyNumber && sectionInfo.companyNumber) {
          companyInfo.companyNumber = sectionInfo.companyNumber;
        }
        if (!companyInfo.basisPeriod && sectionInfo.basisPeriod) {
          companyInfo.basisPeriod = sectionInfo.basisPeriod;
        }
        if (!companyInfo.yearOfAssessment && sectionInfo.yearOfAssessment) {
          companyInfo.yearOfAssessment = sectionInfo.yearOfAssessment;
        }
      }
    }
  }

  // Check in specific document type fields
  if (extractedData.manufacturingAccount?.companyInformation) {
    const info = extractedData.manufacturingAccount.companyInformation;
    Object.assign(companyInfo, {
      name: info.name || companyInfo.name,
      taxFileNumber: info.taxFileNumber || companyInfo.taxFileNumber,
      companyNumber: info.companyNumber || companyInfo.companyNumber,
      basisPeriod: info.basisPeriod || companyInfo.basisPeriod,
      yearOfAssessment: info.yearOfAssessment || companyInfo.yearOfAssessment
    });
  }

  return companyInfo;
}

/**
 * Builds sections map from extracted data
 * 
 * @param {Object} extractedData - Extracted data object
 * @param {Array} pageByPageTypes - Page-by-page type information
 * @returns {Map} Sections map
 */
function buildSectionsMap(extractedData, pageByPageTypes = []) {
  const sections = new Map();

  // If extractedData has sections, use them
  if (extractedData.sections) {
    for (const [sectionType, section] of Object.entries(extractedData.sections)) {
      const pages = section.pages || [];
      const sheets = section.sheets || [];

      sections.set(sectionType, {
        documentType: section.documentType || sectionType,
        pages: pages.map(page => ({
          pageNumber: page.pageNumber,
          typeIdentification: page.typeIdentification || {
            primaryType: section.documentType || sectionType,
            confidence: 0.95,
            indicators: [],
            reasoning: 'Extracted from document'
          }
        })),
        sheets: sheets.map(sheet => ({
          sheetName: sheet.sheetName,
          sheetIndex: sheet.sheetIndex,
          typeIdentification: {
            primaryType: section.documentType || sectionType,
            confidence: 0.95,
            indicators: [],
            reasoning: 'Extracted from document'
          }
        })),
        data: section.data || {}
      });
    }
  }

  // If no sections but we have page-by-page types, create sections from them
  if (sections.size === 0 && pageByPageTypes.length > 0) {
    const pageGroups = {};
    
    pageByPageTypes.forEach(page => {
      const docType = page.documentType;
      if (!pageGroups[docType]) {
        pageGroups[docType] = {
          pages: [],
          sheets: []
        };
      }
      
      if (page.pageNumber) {
        pageGroups[docType].pages.push({
          pageNumber: page.pageNumber,
          typeIdentification: {
            primaryType: docType,
            confidence: page.confidence || 0.95,
            indicators: page.indicators || [],
            reasoning: 'Type identified during classification'
          }
        });
      }
      
      if (page.sheetName || page.sheetIndex) {
        pageGroups[docType].sheets.push({
          sheetName: page.sheetName,
          sheetIndex: page.sheetIndex,
          typeIdentification: {
            primaryType: docType,
            confidence: page.confidence || 0.95,
            indicators: page.indicators || [],
            reasoning: 'Type identified during classification'
          }
        });
      }
    });

    // Create sections from page groups
    for (const [docType, group] of Object.entries(pageGroups)) {
      sections.set(docType, {
        documentType: docType,
        pages: group.pages,
        sheets: group.sheets,
        data: extractSectionData(extractedData, docType)
      });
    }
  }

  return sections;
}

/**
 * Extracts section-specific data from extracted data
 * 
 * @param {Object} extractedData - Extracted data object
 * @param {String} sectionType - Section type to extract
 * @returns {Object} Section data
 */
function extractSectionData(extractedData, sectionType) {
  // Try to find section data in various locations
  if (extractedData.sections?.[sectionType]?.data) {
    return extractedData.sections[sectionType].data;
  }

  // Check for direct document type fields
  const sectionTypeMap = {
    'manufacturing_account': 'manufacturingAccount',
    'income_statement': 'profitAndLoss',
    'balance_sheet': 'balanceSheet'
  };

  const mappedType = sectionTypeMap[sectionType] || sectionType;
  if (extractedData[mappedType]) {
    return extractedData[mappedType];
  }

  return {};
}

/**
 * Determines extraction status from result
 * 
 * @param {Object} extractionResult - Extraction result
 * @returns {String} Status
 */
function determineStatus(extractionResult) {
  if (extractionResult.error) {
    return 'failed';
  }

  if (extractionResult.extraction?.result) {
    const extractedData = extractionResult.extraction.result.extractedData;
    const pagesFailed = extractedData?.pdfMetadata?.pagesFailed || 0;
    const totalPages = extractedData?.pdfMetadata?.pages || 0;

    if (pagesFailed > 0 && pagesFailed < totalPages) {
      return 'partial';
    }

    return 'completed';
  }

  return 'processing';
}

module.exports = {
  mapExtractionResult,
  extractCompanyInformation,
  buildSectionsMap,
  extractSectionData,
  determineStatus
};

