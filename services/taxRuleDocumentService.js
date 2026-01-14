const TaxRuleDocument = require('../models/TaxRuleDocument');
const TaxRuleDocumentHistory = require('../models/TaxRuleDocumentHistory');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');

// Try to use logger if available
let logger;
try {
  const loggerModule = require('../logger.js');
  logger = loggerModule.logger || loggerModule.default?.logger || console;
} catch (e) {
  logger = console;
}

/**
 * Tax Rule Document Service
 * Handles PDF import, chunking, embedding generation, and semantic search
 */
class TaxRuleDocumentService {
  constructor() {
    this.AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:3001';
    this.CHUNK_SIZE = 1000; // Characters per chunk
    this.CHUNK_OVERLAP = 200; // Overlap between chunks
  }

  /**
   * Import PDF document and generate embeddings
   * @param {Buffer|string} fileBufferOrPath - PDF file buffer or file path
   * @param {string} documentName - Name of the document
   * @param {string} userId - User ID importing the document
   * @param {Object} options - Import options
   * @param {string} options.authToken - JWT token for AI service authentication
   * @param {Function} options.onProgress - Progress callback function (progress, message, data)
   * @returns {Promise<Object>} Import result
   */
  async importDocument(fileBufferOrPath, documentName, userId, options = {}) {
    try {
      const {
        section = 'SECTION 39',
        regenerateEmbeddings = false,
        filename = 'document.pdf',
        authToken = null,
        onProgress = null
      } = options;

      // Progress callback helper
      const reportProgress = (progress, message, data = {}) => {
        if (onProgress && typeof onProgress === 'function') {
          onProgress(progress, message, data);
        }
      };

      // Check if document already exists for this section
      const existingChunks = await TaxRuleDocument.find({ documentName, section });
      const hasExisting = existingChunks.length > 0;
      
      // If document exists and not regenerating, return early (caller should handle confirmation)
      if (hasExisting && !regenerateEmbeddings) {
        reportProgress(100, 'Document already exists', { existing: true, requiresConfirmation: true });
        return {
          success: false,
          message: 'Document already exists for this section',
          documentName,
          section,
          chunkCount: existingChunks.length,
          existing: true,
          requiresConfirmation: true
        };
      }
      

      // Extract text from PDF with page information
      reportProgress(5, 'Extracting text from PDF...', { stage: 'extraction' });
      logger.info('Extracting text from PDF', { documentName });
      let text = '';
      let pages = [];
      if (Buffer.isBuffer(fileBufferOrPath)) {
        const extractionResult = await this.extractPdfText(fileBufferOrPath, filename, authToken);
        // Handle both object and string returns
        if (typeof extractionResult === 'object' && extractionResult !== null) {
          text = extractionResult.text || extractionResult.extractedText || '';
          pages = extractionResult.pages || [];
        } else if (typeof extractionResult === 'string') {
          text = extractionResult;
          pages = [];
        }
      } else {
        const extractionResult = await this.extractTextFromPDF(fileBufferOrPath, authToken);
        if (typeof extractionResult === 'object' && extractionResult !== null) {
          text = extractionResult.text || extractionResult.extractedText || '';
          pages = extractionResult.pages || [];
        } else {
          text = extractionResult;
          pages = [];
        }
      }

      // Chunk by page if pages are available, otherwise use text chunking
      reportProgress(15, 'Chunking text by page...', { stage: 'chunking', textLength: text.length, pageCount: pages.length });
      logger.info('Chunking text', { textLength: text.length, pageCount: pages.length, usePageChunking: pages.length > 0 });
      
      let chunks;
      if (pages.length > 0) {
        // Use page-by-page chunking
        chunks = this.chunkByPage(pages);
      } else {
        // Fallback to text chunking if no page info available
        logger.warn('No page information available, using text chunking');
        chunks = this.chunkText(text, this.CHUNK_SIZE, this.CHUNK_OVERLAP);
      }

      // Store existing version in history before replacing
      if (hasExisting && regenerateEmbeddings) {
        reportProgress(20, 'Storing current version in history...', { stage: 'history' });
        
        // Get the latest version number
        const latestHistory = await TaxRuleDocumentHistory.findOne({ documentName, section })
          .sort({ version: -1 });
        const nextVersion = latestHistory ? latestHistory.version + 1 : 1;
        
        // Store all existing chunks in history
        const historyChunks = existingChunks.map(chunk => ({
          chunkIndex: chunk.chunkIndex,
          chunkText: chunk.chunkText,
          embedding: chunk.embedding || [],
          metadata: chunk.metadata || {}
        }));
        
        // Deactivate all previous versions
        await TaxRuleDocumentHistory.updateMany(
          { documentName, section },
          { isActive: false }
        );
        
        // Create new history entry
        await TaxRuleDocumentHistory.create({
          documentName,
          section,
          version: nextVersion - 1, // Store the version being replaced
          chunks: historyChunks,
          totalChunks: existingChunks.length,
          documentPath: existingChunks[0]?.documentPath,
          importedBy: existingChunks[0]?.createdBy || userId,
          importedAt: existingChunks[0]?.created_at || new Date(),
          isActive: false // Old version is not active
        });
        
        logger.info('Stored version in history', { documentName, section, version: nextVersion - 1 });
        
        // Delete existing chunks
        reportProgress(22, 'Deleting existing chunks...', { stage: 'cleanup' });
        await TaxRuleDocument.deleteMany({ documentName, section });
        logger.info('Deleted existing chunks', { count: existingChunks.length });
      }

      // Process chunks and generate embeddings
      const results = {
        success: true,
        documentName,
        section,
        totalChunks: chunks.length,
        processedChunks: 0,
        failedChunks: 0,
        errors: []
      };

      reportProgress(25, `Processing ${chunks.length} chunks...`, { 
        stage: 'processing', 
        totalChunks: chunks.length 
      });

      for (let i = 0; i < chunks.length; i++) {
        try {
          const chunk = chunks[i];
          
          // Calculate progress (25% to 95% for chunk processing)
          // Ensure we have chunks.length > 0 to avoid division by zero
          const totalChunks = chunks.length || 1;
          const chunkProgress = totalChunks > 0 
            ? 25 + Math.floor((i / totalChunks) * 70)
            : 25;
          const progressMessage = totalChunks > 0 
            ? `Processing page ${i + 1} of ${totalChunks}...`
            : `Processing chunk ${i + 1}...`;
          
          reportProgress(
            chunkProgress,
            progressMessage,
            {
              stage: 'processing',
              currentChunk: i + 1,
              totalChunks: totalChunks,
              processedChunks: results.processedChunks
            }
          );
          
          // Extract metadata from chunk text using AI (with fallback)
          // Build context from previous chunks for better AI analysis
          const contextChunks = chunks.slice(Math.max(0, i - 2), i);
          const context = contextChunks.map(c => c.text).join('\n\n');
          
          logger.info(`Analyzing chunk ${i + 1}/${chunks.length} with AI...`);
          const metadata = await this.extractMetadataWithAI(
            chunk.text,
            i,
            authToken,
            context
          );
          
          // Extract keywords if available from AI
          const keywords = metadata.keywords || [];
          
          // Generate embedding using AI service with enhanced text (includes keywords and metadata)
          logger.info(`Generating embedding for chunk ${i + 1}/${chunks.length}`);
          
          // Enhance text for embedding with metadata and keywords
          const enhancedText = this.enhanceTextForEmbedding(chunk.text, metadata, keywords);
          const embedding = await this.generateEmbedding(enhancedText, authToken);

          // Save chunk to database
          // Generate documentPath from filename or documentName (for file buffers, use a virtual path)
          const documentPath = filename && filename !== 'document.pdf' 
            ? `/documents/${filename}` 
            : `/documents/${documentName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

          await TaxRuleDocument.create({
            documentName,
            documentPath,
            section,
            chunkIndex: i,
            chunkText: chunk.text,
            embedding,
            metadata: {
              ...metadata,
              sectionNumber: metadata.sectionNumber || section,
              pageNumber: chunk.pageNumber || i + 1, // Use actual page number from chunk
              keywords: keywords, // Store extracted keywords
              summary: metadata.summary || '', // Store AI-generated summary
              isHistory: metadata.isHistory || false,
              isMainContent: metadata.isMainContent !== false
            },
            createdBy: userId
          });

          results.processedChunks++;
          
          // Send progress update after each chunk is processed
          const postChunkProgress = totalChunks > 0 
            ? 25 + Math.floor(((i + 1) / totalChunks) * 70)
            : 25;
          reportProgress(
            postChunkProgress,
            `Completed page ${i + 1} of ${totalChunks}`,
            {
              stage: 'processing',
              currentChunk: i + 1,
              totalChunks: totalChunks,
              processedChunks: results.processedChunks,
              failedChunks: results.failedChunks
            }
          );
        } catch (error) {
          logger.error(`Error processing chunk ${i + 1}:`, error);
          results.failedChunks++;
          results.errors.push({
            chunkIndex: i,
            error: error.message
          });
        }
      }

      reportProgress(95, 'Finalizing import...', {
        stage: 'finalizing',
        ...results
      });

      reportProgress(100, 'Import completed successfully', {
        stage: 'completed',
        ...results
      });

      logger.info('Document import completed', results);
      return results;
    } catch (error) {
      logger.error('Error importing document:', error);
      if (options.onProgress) {
        options.onProgress(0, `Error: ${error.message}`, { stage: 'error', error: error.message });
      }
      throw new Error(`Error importing document: ${error.message}`);
    }
  }

  /**
   * Extract text from PDF file buffer
   * @param {Buffer} fileBuffer - PDF file buffer
   * @param {string} filename - Original filename
   * @param {string} authToken - JWT token for AI service authentication (optional)
   * @returns {Promise<string>} Extracted text
   */
  async extractPdfText(fileBuffer, filename = 'document.pdf', authToken = null) {
    try {
      // Convert buffer to base64
      const base64File = fileBuffer.toString('base64');
      
      // Prepare request body with base64 data
      const requestBody = {
        fileData: base64File,
        fileName: filename,
        extractionType: 'raw_text',
        documentType: 'tax_rule_document',
        fileType: 'pdf',
        useJob: 'false', // Synchronous extraction
        mimeType: 'application/pdf'
      };

      // Prepare headers
      const headers = {
        'Content-Type': 'application/json'
      };
      
      if (authToken) {
        // Use the user's JWT token from the request
        headers['Authorization'] = authToken;
      } else {
        // Fallback to service token if available
        const serviceToken = process.env.AI_SERVICE_TOKEN;
        if (serviceToken) {
          headers['Authorization'] = `Bearer ${serviceToken}`;
        }
      }

      const response = await axios.post(
        `${this.AI_SERVICE_URL}/api/ai/tax-rules/extract`,
        requestBody,
        {
          headers,
          timeout: 300000 // 5 minutes
        }
      );

      // Extract text from response
      if (response.data && response.data.success && response.data.data) {
        const extractionData = response.data.data;
        // The tax rule extraction endpoint returns extractedText and pages
        if (extractionData.pages && Array.isArray(extractionData.pages)) {
          // Return object with text and pages
          return {
            text: extractionData.extractedText || extractionData.text || '',
            pages: extractionData.pages
          };
        } else if (extractionData.extractedText) {
          return {
            text: extractionData.extractedText,
            pages: []
          };
        } else if (extractionData.text) {
          return {
            text: extractionData.text,
            pages: []
          };
        } else if (typeof extractionData === 'string') {
          return {
            text: extractionData,
            pages: []
          };
        }
      }

      // Fallback: try to use a PDF parsing library if available
      // For now, throw error if AI service doesn't return text
      throw new Error('Failed to extract text from PDF - no text found in response');
    } catch (error) {
      logger.error('Error extracting text from PDF:', error);
      
      // If AI service is not available, try alternative method
      // You might want to use pdf-parse or similar library here
      throw new Error(`Error extracting text from PDF: ${error.message}`);
    }
  }

  /**
   * Extract text from PDF file (legacy method for file paths)
   * @param {string} filePath - Path to PDF file
   * @param {string} authToken - JWT token for AI service authentication (optional)
   * @returns {Promise<string>} Extracted text
   */
  async extractTextFromPDF(filePath, authToken = null) {
    try {
      // Read file buffer
      const fileBuffer = await fs.readFile(filePath);
      return await this.extractPdfText(fileBuffer, path.basename(filePath), authToken);
    } catch (error) {
      logger.error('Error extracting text from PDF:', error);
      throw new Error(`Error extracting text from PDF: ${error.message}`);
    }
  }

  /**
   * Chunk text into smaller pieces
   * @param {string} text - Text to chunk
   * @param {number} chunkSize - Size of each chunk
   * @param {number} chunkOverlap - Overlap between chunks
   * @returns {Array} Array of chunk objects
   */
  chunkText(text, chunkSize = this.CHUNK_SIZE, chunkOverlap = this.CHUNK_OVERLAP) {
    if (!text || text.length === 0) {
      return [];
    }

    // Validate and sanitize input parameters
    const validChunkSize = Math.max(100, Math.min(5000, chunkSize || this.CHUNK_SIZE));
    const validChunkOverlap = Math.max(0, Math.min(validChunkSize - 1, chunkOverlap || this.CHUNK_OVERLAP));

    const chunks = [];
    let start = 0;
    let lastStart = -1; // Track last start position to detect infinite loops
    const maxChunks = Math.ceil(text.length / (validChunkSize - validChunkOverlap)) + 100; // Safety limit

    while (start < text.length && chunks.length < maxChunks) {
      // Safety check: if start hasn't advanced, force it forward
      if (start === lastStart) {
        logger.warn('Chunking loop detected, forcing advance', { start, textLength: text.length });
        start = Math.min(start + validChunkSize, text.length);
      }
      lastStart = start;

      const end = Math.min(start + validChunkSize, text.length);
      let chunkText = text.substring(start, end);

      // Try to break at better boundaries (paragraphs, subsections, sentences)
      if (end < text.length && chunkText.length > 0) {
        // Priority 1: Break at double newlines (paragraphs)
        const lastParagraphBreak = chunkText.lastIndexOf('\n\n');
        // Priority 2: Break at subsection markers like "39(1)", "39(2)"
        const subsectionMatch = chunkText.match(/(\d+)\s*\((\d+[A-Z]?)\)/g);
        let lastSubsectionMarker = -1;
        if (subsectionMatch && subsectionMatch.length > 0) {
          const lastMatch = subsectionMatch[subsectionMatch.length - 1];
          lastSubsectionMarker = chunkText.lastIndexOf(lastMatch);
          if (lastSubsectionMarker >= 0) {
            lastSubsectionMarker += lastMatch.length;
          }
        }
        // Priority 3: Break at section markers
        const sectionMatch = chunkText.match(/SECTION\s+\d+[A-Z]?/gi);
        let lastSectionMarker = -1;
        if (sectionMatch && sectionMatch.length > 0) {
          const lastMatch = sectionMatch[sectionMatch.length - 1];
          lastSectionMarker = chunkText.lastIndexOf(lastMatch);
          if (lastSectionMarker >= 0) {
            lastSectionMarker += lastMatch.length;
          }
        }
        // Priority 4: Break at sentence endings
        const lastPeriod = chunkText.lastIndexOf('.');
        const lastNewline = chunkText.lastIndexOf('\n');
        
        let breakPoint = -1;
        
        // Choose the best break point
        if (lastParagraphBreak >= validChunkSize * 0.3) {
          breakPoint = lastParagraphBreak + 2; // Include the double newline
        } else if (lastSubsectionMarker >= 0 && lastSubsectionMarker >= validChunkSize * 0.3) {
          breakPoint = lastSubsectionMarker;
        } else if (lastSectionMarker >= 0 && lastSectionMarker >= validChunkSize * 0.3) {
          breakPoint = lastSectionMarker;
        } else if (lastPeriod >= validChunkSize * 0.5) {
          breakPoint = lastPeriod + 1;
        } else if (lastNewline >= validChunkSize * 0.5) {
          breakPoint = lastNewline + 1;
        }

        // Only break if we found a good break point
        if (breakPoint >= 0 && breakPoint > validChunkSize * 0.3) {
          chunkText = chunkText.substring(0, breakPoint);
          start = start + breakPoint;
        } else {
          // No good break point, use full chunk
          start = end;
        }
      } else {
        // Last chunk or empty text
        start = end;
      }

      // Only add non-empty chunks
      const trimmedChunk = chunkText.trim();
      if (trimmedChunk.length > 0) {
        chunks.push({
          text: trimmedChunk,
          startChar: start - chunkText.length,
          endChar: start
        });

        // Move start position back by overlap amount for next chunk
        start = Math.max(0, start - validChunkOverlap);
      } else {
        // If chunk is empty, force advance to prevent infinite loop
        start = end;
      }
    }

    logger.info('Text chunking completed', {
      textLength: text.length,
      chunkSize: validChunkSize,
      chunkOverlap: validChunkOverlap,
      totalChunks: chunks.length
    });

    return chunks;
  }

  /**
   * Chunk text by page (one chunk per page)
   * @param {Array} pages - Array of { pageNumber, text }
   * @returns {Array} Array of chunk objects
   */
  chunkByPage(pages) {
    if (!pages || pages.length === 0) {
      return [];
    }

    const chunks = [];
    
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const pageText = page.text || '';
      
      if (pageText.trim().length > 0) {
        chunks.push({
          text: pageText.trim(),
          startChar: 0,
          endChar: pageText.length,
          pageNumber: page.pageNumber || i + 1
        });
      }
    }

    logger.info('Text chunked by page', {
      totalPages: pages.length,
      totalChunks: chunks.length
    });

    return chunks;
  }

  /**
   * Generate embedding for text using AI service
   * @param {string} text - Text to generate embedding for
   * @param {string} authToken - JWT token for AI service authentication (optional)
   * @returns {Promise<Array<number>>} Embedding vector
   */
  async generateEmbedding(text, authToken = null) {
    try {
      // Prepare headers - use provided authToken or fallback to service token
      const headers = {
        'Content-Type': 'application/json'
      };
      
      if (authToken) {
        // Use the user's JWT token from the request
        headers['Authorization'] = authToken;
      } else {
        // Fallback to service token if available
        const serviceToken = process.env.AI_SERVICE_TOKEN;
        if (serviceToken) {
          headers['Authorization'] = `Bearer ${serviceToken}`;
        }
      }

      const response = await axios.post(
        `${this.AI_SERVICE_URL}/api/ai/embeddings/generate`,
        {
          text: text.substring(0, 8000), // Limit text length
          model: 'text-embedding-ada-002' // or your preferred model
        },
        {
          headers,
          timeout: 60000 // 1 minute
        }
      );

      if (response.data && response.data.data && response.data.data.embedding) {
        return response.data.data.embedding;
      } else if (response.data && response.data.embedding) {
        return response.data.embedding;
      }

      throw new Error('Failed to generate embedding');
    } catch (error) {
      logger.error('Error generating embedding:', error);
      
      // If AI service doesn't have embeddings endpoint, use OpenAI directly
      // or return empty embedding
      throw new Error(`Error generating embedding: ${error.message}`);
    }
  }

  /**
   * Reconstruct readable text from chunks by removing overlaps and formatting
   * @param {Array} chunks - Array of chunk objects sorted by chunkIndex
   * @returns {string} Reconstructed readable text
   */
  reconstructReadableText(chunks) {
    if (!chunks || chunks.length === 0) {
      return '';
    }

    // If only one chunk, return it formatted
    if (chunks.length === 1) {
      return this.formatText(chunks[0].text);
    }

    // Reconstruct text by intelligently combining chunks
    let reconstructed = '';
    const overlapThreshold = 50; // Minimum overlap to consider as duplicate

    for (let i = 0; i < chunks.length; i++) {
      const currentChunk = chunks[i].text.trim();
      
      if (i === 0) {
        // First chunk: add as-is
        reconstructed = currentChunk;
      } else {
        const previousChunk = chunks[i - 1].text.trim();
        
        // Find overlap between previous and current chunk
        const overlap = this.findOverlap(previousChunk, currentChunk, overlapThreshold);
        
        if (overlap > 0) {
          // Remove overlapping portion from current chunk
          const newText = currentChunk.substring(overlap);
          if (newText.trim().length > 0) {
            // Add separator if needed
            if (!reconstructed.endsWith('\n') && !reconstructed.endsWith(' ')) {
              reconstructed += ' ';
            }
            reconstructed += newText.trim();
          }
        } else {
          // No significant overlap, append with proper spacing
          if (reconstructed.length > 0 && !reconstructed.endsWith('\n')) {
            // Check if we need a paragraph break
            const prevEndsWithPunctuation = /[.!?]\s*$/.test(previousChunk);
            const currentStartsWithCapital = /^[A-Z]/.test(currentChunk);
            
            if (prevEndsWithPunctuation && currentStartsWithCapital) {
              reconstructed += '\n\n';
            } else {
              reconstructed += ' ';
            }
          }
          reconstructed += currentChunk;
        }
      }
    }

    return this.formatText(reconstructed);
  }

  /**
   * Find overlap between two text strings
   * @param {string} text1 - First text
   * @param {string} text2 - Second text
   * @param {number} minOverlap - Minimum overlap length to consider
   * @returns {number} Length of overlap found
   */
  findOverlap(text1, text2, minOverlap = 20) {
    if (!text1 || !text2) return 0;

    const text1End = text1.substring(Math.max(0, text1.length - 200)); // Check last 200 chars
    const text2Start = text2.substring(0, Math.min(200, text2.length)); // Check first 200 chars

    // Try to find common substring at the boundary
    for (let len = Math.min(text1End.length, text2Start.length); len >= minOverlap; len--) {
      const text1Suffix = text1End.substring(text1End.length - len);
      const text2Prefix = text2Start.substring(0, len);
      
      // Normalize whitespace for comparison
      const normalized1 = text1Suffix.replace(/\s+/g, ' ').trim();
      const normalized2 = text2Prefix.replace(/\s+/g, ' ').trim();
      
      if (normalized1 === normalized2) {
        return len;
      }
    }

    return 0;
  }

  /**
   * Enhance text for embedding with metadata and keywords
   * @param {string} text - Original text
   * @param {Object} metadata - Extracted metadata
   * @param {Array<string>} keywords - Extracted keywords
   * @returns {string} Enhanced text for embedding
   */
  enhanceTextForEmbedding(text, metadata, keywords = []) {
    const parts = [];

    // Add section context
    if (metadata.sectionNumber) {
      parts.push(`Section ${metadata.sectionNumber}`);
    }
    if (metadata.subsectionNumber) {
      parts.push(`Subsection ${metadata.sectionNumber}(${metadata.subsectionNumber})`);
    }
    if (metadata.paragraph) {
      parts.push(`Paragraph (${metadata.paragraph})`);
    }

    // Add category
    if (metadata.category) {
      parts.push(`Category: ${metadata.category}`);
    }

    // Add keywords
    if (keywords.length > 0) {
      parts.push(`Keywords: ${keywords.join(', ')}`);
    }

    // Add summary if available
    if (metadata.summary) {
      parts.push(`Summary: ${metadata.summary}`);
    }

    // Add original text
    parts.push(text);

    return parts.join('\n\n');
  }

  /**
   * Format text for better readability
   * @param {string} text - Raw text
   * @returns {string} Formatted text
   */
  formatText(text) {
    if (!text) return '';

    // Remove excessive whitespace
    let formatted = text.replace(/\s+/g, ' ');
    
    // Add line breaks after section markers
    formatted = formatted.replace(/(SECTION\s+\d+[A-Z]?)/gi, '\n\n$1\n');
    
    // Add line breaks after subsection markers like "39(1)", "39(2)", etc.
    formatted = formatted.replace(/(\d+)\s*\((\d+[A-Z]?)\)/g, '\n\n$1($2)');
    
    // Add line breaks before paragraph markers like "(a)", "(b)", "(i)", "(ii)", etc.
    formatted = formatted.replace(/\s+\(([a-z]+|[ivx]+)\)\s+/gi, '\n\n($1) ');
    
    // Add line breaks before "History" markers
    formatted = formatted.replace(/\s+(History\s*)/gi, '\n\n$1');
    
    // Add line breaks before "Provided that" clauses
    formatted = formatted.replace(/\s+(Provided\s+that[—:])/gi, '\n\n$1');
    
    // Clean up multiple consecutive newlines
    formatted = formatted.replace(/\n{3,}/g, '\n\n');
    
    // Trim and ensure proper spacing
    formatted = formatted.trim();
    
    return formatted;
  }

  /**
   * Extract metadata from chunk text using AI
   * @param {string} text - Chunk text
   * @param {number} chunkIndex - Chunk index
   * @param {string} authToken - Auth token for AI service
   * @param {string} context - Previous chunks for context
   * @returns {Promise<Object>} Extracted metadata with AI analysis
   */
  async extractMetadataWithAI(text, chunkIndex, authToken = null, context = '') {
    try {
      // Try to use AI service for analysis
      const headers = {
        'Content-Type': 'application/json'
      };
      
      if (authToken) {
        headers['Authorization'] = authToken;
      } else {
        const serviceToken = process.env.AI_SERVICE_TOKEN;
        if (serviceToken) {
          headers['Authorization'] = `Bearer ${serviceToken}`;
        }
      }

      const response = await axios.post(
        `${this.AI_SERVICE_URL}/api/ai/tax-rules/analyze/chunk`,
        {
          text: text.substring(0, 4000), // Limit text length for AI
          chunkIndex,
          context: context.substring(0, 2000) // Limit context
        },
        {
          headers,
          timeout: 30000 // 30 seconds
        }
      );

      if (response.data && response.data.items) {
        const aiAnalysis = response.data.items;
        
        // Merge AI analysis with basic extraction as fallback
        const basicMetadata = this.extractMetadata(text, chunkIndex);
        
        return {
          ...basicMetadata,
          // Override with AI-extracted values if available
          sectionNumber: aiAnalysis.sectionNumber || basicMetadata.sectionNumber,
          subsectionNumber: aiAnalysis.subsectionNumber || basicMetadata.subsectionNumber,
          paragraph: aiAnalysis.paragraph || basicMetadata.paragraph,
          paragraphNumber: aiAnalysis.paragraphNumber || basicMetadata.paragraphNumber,
          category: aiAnalysis.category || basicMetadata.category,
          effectiveYear: aiAnalysis.effectiveYear || basicMetadata.effectiveYear,
          keywords: aiAnalysis.keywords || [],
          summary: aiAnalysis.summary || '',
          isHistory: aiAnalysis.isHistory !== undefined ? aiAnalysis.isHistory : basicMetadata.isHistory,
          isMainContent: aiAnalysis.isMainContent !== undefined ? aiAnalysis.isMainContent : true
        };
      }

      // Fallback to basic extraction if AI fails
      return this.extractMetadata(text, chunkIndex);
    } catch (error) {
      logger.warn('AI metadata extraction failed, using fallback:', error.message);
      // Fallback to basic extraction
      return this.extractMetadata(text, chunkIndex);
    }
  }

  /**
   * Extract metadata from chunk text (basic regex-based extraction)
   * @param {string} text - Chunk text
   * @param {number} chunkIndex - Chunk index
   * @returns {Object} Extracted metadata
   */
  extractMetadata(text, chunkIndex) {
    const metadata = {
      paragraphNumber: Math.floor(chunkIndex / 5) + 1 // Default numeric paragraph number
    };

    // Extract section number (e.g., "Section 39", "S. 39")
    const sectionMatch = text.match(/(?:Section|S\.)\s*(\d+[A-Z]?)/i);
    if (sectionMatch) {
      metadata.sectionNumber = sectionMatch[1];
    }

    // Extract subsection (e.g., "39(1)", "39(1A)")
    const subsectionMatch = text.match(/(\d+)\s*\((\d+[A-Z]?)\)/);
    if (subsectionMatch) {
      metadata.sectionNumber = subsectionMatch[1];
      metadata.subsectionNumber = subsectionMatch[2];
    }

    // Extract paragraph identifier (e.g., "(a)", "(b)", "(i)", "(ii)")
    // This can be letters or Roman numerals, so store as string
    const paragraphMatch = text.match(/\(([a-z]+|[ivx]+)\)/i);
    if (paragraphMatch) {
      metadata.paragraph = paragraphMatch[1].toLowerCase(); // Store as string (e.g., "a", "i", "iv")
      // Try to convert to number if it's a simple numeric value
      const paragraphNum = parseInt(paragraphMatch[1]);
      if (!isNaN(paragraphNum)) {
        metadata.paragraphNumber = paragraphNum;
      }
    }

    // Extract year (e.g., "2002", "2011")
    const yearMatch = text.match(/\b(19|20)\d{2}\b/);
    if (yearMatch) {
      metadata.effectiveYear = parseInt(yearMatch[0]);
    }

    // Extract category keywords
    const categoryKeywords = {
      'deduction': ['deduction', 'deductible', 'expense'],
      'income': ['income', 'gross income', 'taxable income'],
      'exemption': ['exemption', 'exempt', 'relief'],
      'penalty': ['penalty', 'fine', 'offence']
    };

    const lowerText = text.toLowerCase();
    for (const [category, keywords] of Object.entries(categoryKeywords)) {
      if (keywords.some(keyword => lowerText.includes(keyword))) {
        metadata.category = category;
        break;
      }
    }

    return metadata;
  }

  /**
   * Search documents using semantic search
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results
   */
  async search(query, options = {}) {
    try {
      const {
        limit = 10,
        section,
        minSimilarity = 0.7,
        metadata = {}
      } = options;

      // Generate embedding for query
      logger.info('Generating embedding for search query');
      const queryEmbedding = await this.generateEmbedding(query);

      // Find similar chunks
      const similarChunks = await TaxRuleDocument.findSimilar(queryEmbedding, {
        limit,
        section,
        minSimilarity,
        metadata
      });

      // Format results
      const results = similarChunks.map(chunk => ({
        id: chunk._id,
        documentName: chunk.documentName,
        section: chunk.section,
        chunkIndex: chunk.chunkIndex,
        text: chunk.chunkText,
        similarity: chunk.similarity,
        metadata: chunk.metadata,
        preview: chunk.chunkText.substring(0, 300) + (chunk.chunkText.length > 300 ? '...' : '')
      }));

      return {
        success: true,
        query,
        results,
        totalResults: results.length,
        metadata: {
          searchType: 'semantic',
          minSimilarity,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      logger.error('Error searching documents:', error);
      throw new Error(`Error searching documents: ${error.message}`);
    }
  }

  /**
   * Get tax rules grouped by section and subsection
   * @param {Object} filters - Filter criteria
   * @param {Object} options - Pagination options
   * @returns {Promise<Object>} Tax rules grouped by section and subsection
   */
  async getTaxRulesGrouped(filters = {}, options = {}) {
    try {
      const { page = 1, limit = 1000 } = options;
      
      // Build query
      const query = {};
      if (filters.section) query.section = filters.section;
      if (filters.documentName) query.documentName = filters.documentName;
      if (filters.metadata?.sectionNumber) query['metadata.sectionNumber'] = filters.metadata.sectionNumber;
      if (filters.metadata?.subsectionNumber) query['metadata.subsectionNumber'] = filters.metadata.subsectionNumber;
      if (filters.metadata?.category) query['metadata.category'] = filters.metadata.category;
      if (filters.metadata?.effectiveYear) query['metadata.effectiveYear'] = filters.metadata.effectiveYear;

      // Get all chunks matching the query
      const allChunks = await TaxRuleDocument.find(query)
        .sort({ section: 1, 'metadata.sectionNumber': 1, 'metadata.subsectionNumber': 1, chunkIndex: 1 })
        .lean();

      // Group by section and subsection
      const grouped = {};
      const sections = [];

      for (const chunk of allChunks) {
        const sectionKey = chunk.section || 'UNKNOWN';
        // Use subsectionNumber if available, otherwise use 'main' for main section content
        const subsectionKey = chunk.metadata?.subsectionNumber 
          ? `subsection_${chunk.metadata.subsectionNumber}` 
          : 'main';
        
        if (!grouped[sectionKey]) {
          // Extract section number from section field (e.g., "SECTION 39" -> "39")
          let extractedSectionNumber = sectionKey.replace(/SECTION\s*/i, '').trim();
          // If metadata has sectionNumber, prefer it if it matches the section field
          if (chunk.metadata?.sectionNumber) {
            const metaSectionNum = chunk.metadata.sectionNumber.toString().replace(/SECTION\s*/i, '').trim();
            // Use metadata sectionNumber if it's a valid number, otherwise use extracted
            if (metaSectionNum && metaSectionNum !== extractedSectionNumber) {
              // Check if metadata sectionNumber matches the section field pattern
              const sectionMatch = sectionKey.match(/(\d+[A-Z]?)/i);
              if (sectionMatch && sectionMatch[1] === metaSectionNum) {
                extractedSectionNumber = metaSectionNum;
              } else {
                // Prefer the number from the section field itself
                extractedSectionNumber = sectionMatch ? sectionMatch[1] : extractedSectionNumber;
              }
            } else {
              extractedSectionNumber = metaSectionNum || extractedSectionNumber;
            }
          }
          
          grouped[sectionKey] = {
            section: sectionKey,
            sectionNumber: extractedSectionNumber,
            subsections: {},
            totalChunks: 0,
            documentNames: new Set()
          };
          sections.push(grouped[sectionKey]);
        }

        if (!grouped[sectionKey].subsections[subsectionKey]) {
          grouped[sectionKey].subsections[subsectionKey] = {
            subsection: subsectionKey === 'main' ? null : chunk.metadata?.subsectionNumber,
            subsectionNumber: chunk.metadata?.subsectionNumber || null,
            isMain: subsectionKey === 'main',
            chunks: [],
            totalChunks: 0
          };
        }

        // Add chunk to subsection
        grouped[sectionKey].subsections[subsectionKey].chunks.push({
          id: chunk._id,
          chunkIndex: chunk.chunkIndex,
          text: chunk.chunkText,
          metadata: chunk.metadata,
          hasEmbedding: chunk.embedding && chunk.embedding.length > 0,
          preview: chunk.chunkText.substring(0, 200) + (chunk.chunkText.length > 200 ? '...' : '')
        });
        grouped[sectionKey].subsections[subsectionKey].totalChunks++;
        grouped[sectionKey].totalChunks++;
        
        // Sort chunks by chunkIndex after adding
        grouped[sectionKey].subsections[subsectionKey].chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        
        if (chunk.documentName) {
          grouped[sectionKey].documentNames.add(chunk.documentName);
        }
      }

      // Convert to array format and structure with main section first, then subsections
      const structuredSections = sections.map(section => {
        const subsectionsArray = Object.values(section.subsections);
        
        // Sort: main section first, then subsections by number
        subsectionsArray.sort((a, b) => {
          if (a.isMain && !b.isMain) return -1;
          if (!a.isMain && b.isMain) return 1;
          if (a.isMain && b.isMain) return 0;
          // Both are subsections, sort by subsection number
          const aNum = parseInt(a.subsectionNumber) || 0;
          const bNum = parseInt(b.subsectionNumber) || 0;
          return aNum - bNum;
        });

        return {
          section: section.section,
          sectionNumber: section.sectionNumber,
          documentNames: Array.from(section.documentNames),
          totalChunks: section.totalChunks,
          subsections: subsectionsArray.map(sub => {
            // Sort chunks by chunkIndex
            const sortedChunks = sub.chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
            
            // Reconstruct readable text from chunks (removing overlaps and formatting)
            const readableText = this.reconstructReadableText(sortedChunks);
            
            return {
              subsection: sub.subsection,
              subsectionNumber: sub.subsectionNumber,
              isMain: sub.isMain,
              totalChunks: sub.totalChunks,
              readableText: readableText, // New: formatted readable text
              rules: sortedChunks.map(chunk => ({
                id: chunk.id,
                chunkIndex: chunk.chunkIndex,
                text: chunk.text,
                preview: chunk.preview,
                metadata: chunk.metadata,
                hasEmbedding: chunk.hasEmbedding
              }))
            };
          })
        };
      });

      // Apply pagination to sections
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedSections = structuredSections.slice(startIndex, endIndex);

      return {
        docs: paginatedSections,
        totalDocs: structuredSections.length,
        limit,
        page,
        totalPages: Math.ceil(structuredSections.length / limit),
        hasNextPage: endIndex < structuredSections.length,
        hasPrevPage: page > 1,
        nextPage: endIndex < structuredSections.length ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
        pagingCounter: startIndex + 1
      };
    } catch (error) {
      logger.error('Error getting grouped tax rules:', error);
      throw new Error(`Error getting grouped tax rules: ${error.message}`);
    }
  }

  /**
   * Check if section has documents and get document list
   * @param {string} section - Section name
   * @param {string} documentName - Optional document name to check
   * @returns {Promise<Object>} Section and document existence check result
   */
  async checkSectionDocuments(section, documentName = null) {
    try {
      const query = { section };
      if (documentName) {
        query.documentName = documentName;
      }

      const existingChunks = await TaxRuleDocument.find(query);
      
      // Get unique document names for this section
      const documentNames = [...new Set(existingChunks.map(chunk => chunk.documentName))];
      
      // If checking specific document
      if (documentName) {
        const documentChunks = existingChunks.filter(chunk => chunk.documentName === documentName);
        const latestHistory = await TaxRuleDocumentHistory.findOne({ section, documentName })
          .sort({ version: -1 });
        
        return {
          sectionExists: documentNames.length > 0,
          documentExists: documentChunks.length > 0,
          documentName: documentName,
          chunkCount: documentChunks.length,
          latestVersion: latestHistory ? latestHistory.version : null,
          latestVersionDate: latestHistory ? latestHistory.importedAt : null,
          allDocuments: documentNames
        };
      }
      
      // Just checking section
      return {
        sectionExists: documentNames.length > 0,
        documentExists: false,
        documentName: null,
        chunkCount: existingChunks.length,
        latestVersion: null,
        latestVersionDate: null,
        allDocuments: documentNames,
        totalDocuments: documentNames.length
      };
    } catch (error) {
      logger.error('Error checking section documents:', error);
      throw new Error(`Error checking section documents: ${error.message}`);
    }
  }

  /**
   * Get document version history for a section and document
   * @param {string} section - Section name
   * @param {string} documentName - Document name
   * @returns {Promise<Array>} Version history
   */
  async getDocumentHistory(section, documentName) {
    try {
      const history = await TaxRuleDocumentHistory.getHistory(documentName, section);
      return history.map(version => ({
        id: version._id,
        version: version.version,
        totalChunks: version.totalChunks,
        importedAt: version.importedAt,
        importedBy: version.importedBy,
        isActive: version.isActive,
        restoredAt: version.restoredAt,
        restoredBy: version.restoredBy,
        importReason: version.importReason
      }));
    } catch (error) {
      logger.error('Error getting document history:', error);
      throw new Error(`Error getting document history: ${error.message}`);
    }
  }

  /**
   * Restore a version from history
   * @param {string} versionId - History version ID
   * @param {string} userId - User ID restoring the version
   * @returns {Promise<Object>} Restore result
   */
  async restoreVersion(versionId, userId) {
    try {
      const historyVersion = await TaxRuleDocumentHistory.findById(versionId);
      if (!historyVersion) {
        throw new Error('Version not found');
      }

      const { documentName, section } = historyVersion;

      // Store current version in history before restoring
      const currentChunks = await TaxRuleDocument.find({ documentName, section });
      if (currentChunks.length > 0) {
        const latestHistory = await TaxRuleDocumentHistory.findOne({ documentName, section })
          .sort({ version: -1 });
        const nextVersion = latestHistory ? latestHistory.version + 1 : 1;
        
        const historyChunks = currentChunks.map(chunk => ({
          chunkIndex: chunk.chunkIndex,
          chunkText: chunk.chunkText,
          embedding: chunk.embedding || [],
          metadata: chunk.metadata || {}
        }));
        
        // Deactivate all previous versions for this document
        await TaxRuleDocumentHistory.updateMany(
          { documentName, section },
          { isActive: false }
        );
        
        // Store current version in history
        await TaxRuleDocumentHistory.create({
          documentName,
          section,
          version: nextVersion,
          chunks: historyChunks,
          totalChunks: currentChunks.length,
          documentPath: currentChunks[0]?.documentPath,
          importedBy: currentChunks[0]?.createdBy || userId,
          importedAt: new Date(),
          isActive: false,
          importReason: 'Auto-saved before restore'
        });
      }

      // Delete current chunks for this document
      await TaxRuleDocument.deleteMany({ documentName, section });

      // Restore chunks from history
      const restoredChunks = [];
      for (const chunkData of historyVersion.chunks) {
        const restoredChunk = await TaxRuleDocument.create({
          documentName,
          section,
          chunkIndex: chunkData.chunkIndex,
          chunkText: chunkData.chunkText,
          embedding: chunkData.embedding || [],
          metadata: chunkData.metadata || {},
          createdBy: userId
        });
        restoredChunks.push(restoredChunk);
      }

      // Mark restored version as active
      await TaxRuleDocumentHistory.updateMany(
        { documentName, section },
        { isActive: false }
      );
      historyVersion.isActive = true;
      historyVersion.restoredAt = new Date();
      historyVersion.restoredBy = userId;
      await historyVersion.save();

      logger.info('Version restored successfully', {
        documentName,
        section,
        version: historyVersion.version,
        restoredChunks: restoredChunks.length
      });

      return {
        success: true,
        message: 'Version restored successfully',
        documentName,
        section,
        version: historyVersion.version,
        chunkCount: restoredChunks.length
      };
    } catch (error) {
      logger.error('Error restoring version:', error);
      throw new Error(`Error restoring version: ${error.message}`);
    }
  }

  /**
   * Get chunks by document
   * @param {string} documentName - Document name
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Chunks
   */
  async getChunksByDocument(documentName, options = {}) {
    try {
      const { section, limit, skip = 0 } = options;
      const chunks = await TaxRuleDocument.getByDocument(documentName, {
        section,
        limit,
        skip
      });

      return {
        success: true,
        documentName,
        chunks: chunks.map(chunk => ({
          id: chunk._id,
          chunkIndex: chunk.chunkIndex,
          text: chunk.chunkText,
          metadata: chunk.metadata,
          hasEmbedding: chunk.embedding && chunk.embedding.length > 0
        })),
        totalChunks: chunks.length
      };
    } catch (error) {
      logger.error('Error getting chunks by document:', error);
      throw new Error(`Error getting chunks by document: ${error.message}`);
    }
  }

  /**
   * Get chunks by section
   * @param {string} section - Section name
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Chunks
   */
  async getChunksBySection(section, options = {}) {
    try {
      const { limit, skip = 0, metadata = {} } = options;
      const chunks = await TaxRuleDocument.getBySection(section, {
        limit,
        skip,
        metadata
      });

      return {
        success: true,
        section,
        chunks: chunks.map(chunk => ({
          id: chunk._id,
          documentName: chunk.documentName,
          chunkIndex: chunk.chunkIndex,
          text: chunk.chunkText,
          metadata: chunk.metadata,
          hasEmbedding: chunk.embedding && chunk.embedding.length > 0
        })),
        totalChunks: chunks.length
      };
    } catch (error) {
      logger.error('Error getting chunks by section:', error);
      throw new Error(`Error getting chunks by section: ${error.message}`);
    }
  }

  /**
   * Get document statistics for a section and document
   * @param {string} section - Section name
   * @param {string} documentName - Document name
   * @returns {Promise<Object>} Document statistics
   */
  async getDocumentStats(section, documentName) {
    try {
      const stats = await TaxRuleDocument.getDocumentStats(documentName);
      const totalChunks = await TaxRuleDocument.countDocuments({ section, documentName });
      const chunksWithEmbeddings = await TaxRuleDocument.countDocuments({
        section,
        documentName,
        embedding: { $exists: true, $ne: [] }
      });

      return {
        success: true,
        section,
        documentName,
        totalChunks,
        chunksWithEmbeddings,
        embeddingCoverage: totalChunks > 0 ? (chunksWithEmbeddings / totalChunks) * 100 : 0,
        sections: stats
      };
    } catch (error) {
      logger.error('Error getting document stats:', error);
      throw new Error(`Error getting document stats: ${error.message}`);
    }
  }

  /**
   * Delete document and all its chunks from a section
   * @param {string} section - Section name
   * @param {string} documentName - Document name
   * @returns {Promise<Object>} Deletion result
   */
  async deleteDocument(section, documentName) {
    try {
      const result = await TaxRuleDocument.deleteMany({ section, documentName });
      return {
        success: true,
        section,
        documentName,
        deletedCount: result.deletedCount
      };
    } catch (error) {
      logger.error('Error deleting document:', error);
      throw new Error(`Error deleting document: ${error.message}`);
    }
  }

  /**
   * Regenerate embeddings for a document in a section
   * @param {string} section - Section name
   * @param {string} documentName - Document name
   * @param {string} userId - User ID (for logging/audit purposes)
   * @param {string} authToken - Auth token for AI service
   * @returns {Promise<Object>} Regeneration result
   */
  async regenerateEmbeddings(section, documentName, userId, authToken = null) {
    // userId is available for future audit logging
    void userId;
    try {
      // Get all chunks for the document in this section
      const chunks = await TaxRuleDocument.find({ section, documentName }).sort({ chunkIndex: 1 });

      if (chunks.length === 0) {
        throw new Error('Document not found in this section');
      }

      const results = {
        success: true,
        section,
        documentName,
        totalChunks: chunks.length,
        processedChunks: 0,
        failedChunks: 0,
        errors: []
      };

      // Regenerate embeddings for each chunk
      for (const chunk of chunks) {
        try {
          const embedding = await this.generateEmbedding(chunk.chunkText, authToken);
          chunk.embedding = embedding;
          await chunk.save();
          results.processedChunks++;
        } catch (error) {
          logger.error(`Error regenerating embedding for chunk ${chunk.chunkIndex}:`, error);
          results.failedChunks++;
          results.errors.push({
            chunkIndex: chunk.chunkIndex,
            error: error.message
          });
        }
      }

      return results;
    } catch (error) {
      logger.error('Error regenerating embeddings:', error);
      throw new Error(`Error regenerating embeddings: ${error.message}`);
    }
  }
}

module.exports = TaxRuleDocumentService;

