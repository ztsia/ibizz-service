# Tax Filing Multi-Collection Structure

## Overview
Tax filing data is now split across multiple MongoDB collections to avoid document size limits and improve data organization. Each collection stores specific types of data related to a tax filing.

## Collections

### 1. **TaxFiling** (Main Collection)
**File:** `models/TaxFiling.js`
- **Purpose:** Core tax filing metadata
- **Fields:**
  - `clientId`, `userId`, `taxYear`, `filingType`, `filingStatus`
  - `taxLiability`, `grossIncome`, `taxableIncome`
  - `financials` (Mixed) - Legacy field for backward compatibility

### 2. **TaxFilingWorkflow**
**File:** `models/TaxFilingWorkflow.js`
- **Purpose:** Workflow state and configuration
- **Fields:**
  - `workflowStep`, `workflowActive`, `currentWorkflowStep`
  - `workflowSteps` (array)
  - `selectedClient`, `selectedAccountingPeriod`, `selectedDataEntryMethod`
  - `extractedData` (Mixed)
  - `sidebarCollapsed`, `worksheetsSidebarVisible`

### 3. **TaxFilingConversation**
**File:** `models/TaxFilingConversation.js`
- **Purpose:** Chat messages and conversation history
- **Fields:**
  - `messages` (array of MessageSchema)
  - `conversationHistory` (array of ConversationHistorySchema)
  - `lastMessageAt`, `messageCount`

### 4. **TaxFilingDocument**
**File:** `models/TaxFilingDocument.js`
- **Purpose:** Uploaded files and documents
- **Fields:**
  - `uploadedFiles` (array of UploadedFileSchema)
  - Legacy single document fields for backward compatibility

### 5. **TaxFillingFinancialItem**
**File:** `models/TaxFillingFinancialItem.js`
- **Purpose:** Financial statement items (P&L, Balance Sheet)
- **Fields:**
  - `pLItems` (array)
  - `bSItems` (array)
  - `pAndLStatementItems` (array)
  - `balanceSheetItems` (array)
  - `sheetMapping` (Mixed)

### 6. **TaxFilingReviewStatuses**
**File:** `models/TaxFilingReviewStatuses.js` (NEW)
- **Purpose:** Review status tracking
- **Fields:**
  - `statuses` (array of ReviewStatusEntrySchema)
  - `statusesMap` (Map) - for backward compatibility

### 7. **TaxFilingDividends**
**File:** `models/TaxFilingDividends.js`
- **Purpose:** Dividend income items
- **Fields:**
  - `items` (array of DividendIncomeItemSchema)

### 8. **TaxFilingIncome**
**File:** `models/TaxFilingIncome.js` (NEW)
- **Purpose:** Interest and rental income
- **Fields:**
  - `interestIncomeItems` (array)
  - `rentalIncomeItems` (array)

### 9. **TaxFilingCapitalAllowance**
**File:** `models/TaxFilingCapitalAllowance.js` (NEW)
- **Purpose:** Capital allowance items
- **Fields:**
  - `items` (array of CapitalAllowanceItemSchema)

### 10. **TaxFilingAdjustments**
**File:** `models/TaxFilingAdjustments.js`
- **Purpose:** Adjustments, notes, and group relief
- **Fields:**
  - `adjustmentNotes` (Map)
  - `adjustmentsClaimsData` (Mixed)
  - `groupReliefItems` (array)
  - Legacy fields: `disallowableExpenses`, `claimOnDeduction`

### 11. **TaxFilingManualEntry**
**File:** `models/TaxFilingManualEntry.js` (NEW)
- **Purpose:** Manually entered financial data
- **Fields:**
  - `manualEntryData` (Mixed)

### 12. **TaxFilingTaxResults**
**File:** `models/TaxFilingTaxResults.js` (NEW)
- **Purpose:** Tax calculation results
- **Fields:**
  - `taxResults` (Mixed)
  - `computationData` (Mixed)

## Data Flow

### Saving Data (Update)
1. Frontend sends all data in `financials` object
2. Service splits data into appropriate collections
3. Updates happen in parallel for performance
4. Each collection uses `upsert` to create or update

### Loading Data (Get)
1. Service loads main TaxFiling document
2. Loads all related collections in parallel
3. Combines data into `financials` object
4. Returns unified structure to frontend

## Benefits

1. **No Document Size Limits:** Data split across collections avoids MongoDB 16MB limit
2. **Better Performance:** Parallel queries and updates
3. **Better Organization:** Related data grouped logically
4. **Scalability:** Each collection can be indexed and optimized independently
5. **Backward Compatibility:** Frontend still receives unified `financials` object

## Repositories

All collections have corresponding repositories:
- `TaxFilingWorkflowRepository`
- `TaxFilingConversationRepository`
- `TaxFilingDocumentRepository`
- `TaxFillingFinancialItemRepository`
- `TaxFilingReviewStatusesRepository`
- `TaxFilingDividendsRepository`
- `TaxFilingIncomeRepository`
- `TaxFilingCapitalAllowanceRepository`
- `TaxFilingAdjustmentsRepository`
- `TaxFilingManualEntryRepository`
- `TaxFilingTaxResultsRepository`

## Service Methods

### `getTaxFilingById()`
- Loads main document + all related collections
- Combines into `financials` object
- Returns unified structure

### `updateTaxFiling()`
- Splits `financials` data into collections
- Updates collections in parallel
- Handles partial updates (only updates provided fields)

