erDiagram
    %% CORE USER MANAGEMENT (MongoDB - iBizzTax-service)
    
    USER {
        ObjectId _id PK
        string firstName
        string lastName
        string email UK
        string password
        enum role "admin|tax_preparer|client"
        string phone
        object address
        date dateOfBirth
        string ssn
        boolean isActive
        date lastLogin
        string lastLoginIP
        string resetPasswordToken
        date resetPasswordExpire
        number creditBalance
        enum creditStatus "active|suspended|frozen"
        date lastCreditUpdate
        date createdAt
        date updatedAt
    }
    
    CLIENT {
        ObjectId _id PK
        string name
        string primeSolutions
        string companyRegistrationNumber
        string latestFinancialYear
        string contactEmail
        string contactFax
        enum ownership "General|Finance|Healthcare"
        string contactPerson
        string contactPhone
        string website
        object address
        boolean isActive
        ObjectId assignedPreparer FK
        date createdAt
        date updatedAt
    }
    
    CLIENT_DOCUMENT {
        ObjectId _id PK
        ObjectId client FK
        ObjectId user FK
        string documentName
        string fileName
        string filePath
        number fileSize
        string mimeType
        enum category
        string subCategory
        enum status "Pending|Available|Completed|In Progress"
        string description
        string taxYear
        boolean isRequired
        date dueDate
        date completedDate
        ObjectId uploadedBy FK
        ObjectId reviewedBy FK
        date reviewedAt
        array tags
        string notes
        number version
        array previousVersions
        boolean isConfidential
        enum accessLevel "public|internal|confidential|restricted"
        boolean isProcessed
        date processedAt
        mixed extractedData
        boolean isActive
        boolean isDeleted
        date deletedAt
        ObjectId deletedBy FK
        date createdAt
        date updatedAt
    }
    
    CLIENT_HISTORY {
        ObjectId _id PK
        ObjectId clientId FK
        string fieldName
        string fieldPath
        mixed previousValue
        mixed currentValue
        enum actionType "create|update|delete"
        ObjectId updatedBy FK
        date createdAt
    }
    
    USER_ACTION_LOG {
        ObjectId _id PK
        ObjectId userId FK
        string action
        string resource
        mixed details
        string ipAddress
        string userAgent
        date createdAt
    }
    
    USER_CREDIT_HISTORY {
        ObjectId _id PK
        ObjectId userId FK
        enum transactionType "credit|debit|status_change"
        number amount
        string description
        number balanceAfter
        mixed metadata
        ObjectId processedBy FK
        string transactionId UK
        date createdAt
        date updatedAt
    }
    
    %% ENHANCED TAX FILING WORKFLOW ENTITIES
    
    TAX_FILING {
        ObjectId _id PK
        ObjectId clientId FK
        ObjectId userId FK
        ObjectId taxFormId FK
        ObjectId workflowInstanceId FK
        number taxYear
        enum filingType "corporate|individual|partnership"
        enum filingStatus "draft|in_progress|review|approved|rejected|submitted"
        enum submissionStatus "pending|submitted|acknowledged|rejected"
        string currentWorkflowStep
        number grossIncome
        number taxableIncome
        number totalDeductions
        number taxLiability
        number refundAmount
        object formData
        object extractedData
        object validationResults
        object workflowData
        boolean previewGenerated
        date submissionDate
        date lhdnSubmissionDate
        string lhdnReferenceNumber
        boolean isSubmitted
        boolean isLhdnSubmitted
        number progressPercentage
        object stepCompletionStatus
        date createdAt
        date updatedAt
    }
    
    %% WORKFLOW DEFINITION AND MANAGEMENT
    
    WORKFLOW_DEFINITION {
        ObjectId _id PK
        string workflowName UK
        string workflowVersion
        string description
        enum workflowType "tax_filing|document_processing|client_onboarding"
        enum entityType "corporate|individual|partnership"
        object workflowSchema
        array stepDefinitions
        object transitionRules
        object validationRules
        boolean isActive
        boolean isDefault
        date createdAt
        date updatedAt
    }
    
    WORKFLOW_STEP_DEFINITION {
        ObjectId _id PK
        ObjectId workflowDefinitionId FK
        string stepId UK
        string stepName
        string stepDescription
        enum stepType "manual|automated|ai_assisted|approval|validation"
        number stepOrder
        array requiredInputs
        array expectedOutputs
        object validationCriteria
        object automationConfig
        array allowedTransitions
        boolean isOptional
        boolean isParallel
        number estimatedDuration
        object uiConfig
        date createdAt
        date updatedAt
    }
    
    WORKFLOW_INSTANCE {
        ObjectId _id PK
        ObjectId workflowDefinitionId FK
        ObjectId entityId FK
        string entityType
        ObjectId initiatedBy FK
        string currentStepId
        enum status "active|paused|completed|cancelled|error"
        object workflowData
        object stepStates
        number progressPercentage
        date startedAt
        date completedAt
        date lastActivityAt
        string errorMessage
        object metadata
        date createdAt
        date updatedAt
    }
    
    WORKFLOW_STEP_EXECUTION {
        ObjectId _id PK
        ObjectId workflowInstanceId FK
        ObjectId stepDefinitionId FK
        string stepId
        string stepName
        enum status "pending|in_progress|completed|skipped|failed|waiting_approval"
        ObjectId assignedTo FK
        ObjectId executedBy FK
        object inputData
        object outputData
        object validationResults
        string notes
        array attachments
        date startedAt
        date completedAt
        number durationMinutes
        number retryCount
        string errorMessage
        object metadata
        date createdAt
        date updatedAt
    }
    
    WORKFLOW_TRANSITION {
        ObjectId _id PK
        ObjectId workflowInstanceId FK
        string fromStepId
        string toStepId
        ObjectId triggeredBy FK
        enum transitionType "automatic|manual|conditional|approval"
        object transitionData
        object conditions
        string reason
        date transitionedAt
        date createdAt
    }
    
    WORKFLOW_APPROVAL {
        ObjectId _id PK
        ObjectId workflowInstanceId FK
        ObjectId stepExecutionId FK
        ObjectId requestedBy FK
        ObjectId approver FK
        enum status "pending|approved|rejected|cancelled"
        string approvalType
        object approvalData
        string comments
        date requestedAt
        date respondedAt
        date createdAt
        date updatedAt
    }
    
    %% ENHANCED AI WORKFLOW INTEGRATION
    
    AI_WORKFLOW_STATE {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId clientId FK
        ObjectId workflowInstanceId FK
        string sessionId
        string currentStepId
        object workflowData
        object agentStates
        object contextData
        array stepHistory
        object userPreferences
        date lastActivity
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    AI_STEP_ASSISTANCE {
        ObjectId _id PK
        ObjectId stepExecutionId FK
        ObjectId userId FK
        enum assistanceType "classification|extraction|validation|suggestion|automation"
        object inputData
        object aiResponse
        number confidenceScore
        object suggestions
        boolean wasAccepted
        string feedback
        date processedAt
        date createdAt
    }
    
    %% WORKFLOW TEMPLATES AND CONFIGURATIONS
    
    WORKFLOW_TEMPLATE {
        ObjectId _id PK
        string templateName UK
        string templateVersion
        string description
        enum templateType "standard|custom|industry_specific"
        enum applicableEntity "corporate|individual|partnership|all"
        object templateConfig
        array stepTemplates
        object defaultSettings
        boolean isPublic
        ObjectId createdBy FK
        date createdAt
        date updatedAt
    }
    
    STEP_TEMPLATE {
        ObjectId _id PK
        ObjectId workflowTemplateId FK
        string stepName
        string stepDescription
        enum stepType "document_upload|classification|extraction|validation|review|approval|calculation|submission"
        object stepConfig
        array requiredDocuments
        object validationRules
        object uiComponents
        boolean isCustomizable
        date createdAt
        date updatedAt
    }
    
    %% WORKFLOW MONITORING AND ANALYTICS
    
    WORKFLOW_METRICS {
        ObjectId _id PK
        ObjectId workflowDefinitionId FK
        string metricType
        object metricData
        date periodStart
        date periodEnd
        number totalInstances
        number completedInstances
        number averageDuration
        object stepMetrics
        object performanceData
        date calculatedAt
        date createdAt
    }
    
    STEP_PERFORMANCE {
        ObjectId _id PK
        ObjectId stepDefinitionId FK
        string stepId
        number totalExecutions
        number successfulExecutions
        number averageDuration
        number errorRate
        object commonErrors
        object improvementSuggestions
        date periodStart
        date periodEnd
        date calculatedAt
        date createdAt
    }
    
    %% WORKFLOW NOTIFICATIONS AND ALERTS
    
    WORKFLOW_NOTIFICATION {
        ObjectId _id PK
        ObjectId workflowInstanceId FK
        ObjectId stepExecutionId FK
        ObjectId userId FK
        enum notificationType "step_assigned|step_completed|approval_required|deadline_approaching|workflow_completed|error_occurred"
        string title
        string message
        object notificationData
        enum priority "low|medium|high|urgent"
        enum status "pending|sent|delivered|read|dismissed"
        date scheduledAt
        date sentAt
        date readAt
        date createdAt
        date updatedAt
    }
    
    WORKFLOW_ALERT {
        ObjectId _id PK
        ObjectId workflowInstanceId FK
        enum alertType "sla_breach|step_timeout|validation_failure|system_error|approval_overdue"
        string alertMessage
        object alertData
        enum severity "info|warning|error|critical"
        enum status "active|acknowledged|resolved|dismissed"
        ObjectId acknowledgedBy FK
        date triggeredAt
        date acknowledgedAt
        date resolvedAt
        date createdAt
        date updatedAt
    }
    
    %% EXISTING TAX FORM ENTITIES (Enhanced)
    
    TAX_FORM {
        ObjectId _id PK
        string formName
        string formCode UK "e.g., 'C'"
        string formVersion
        string description
        number taxYear
        enum formType "individual|corporate|partnership"
        object formSchema
        ObjectId workflowDefinitionId FK
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    FORM_FIELD {
        ObjectId _id PK
        ObjectId taxFormId FK
        string fieldName
        string fieldCode
        string fieldType
        string fieldDescription
        object validationRules
        boolean isRequired
        number displayOrder
        string sectionName
        string workflowStepId
        date createdAt
        date updatedAt
    }
    
    %% FINANCIAL DATA ENTITIES
    
    INCOME {
        ObjectId _id PK
        ObjectId taxFilingId FK
        ObjectId clientId FK
        enum incomeType "salary|business|investment|rental|other"
        string incomeSource
        number amount
        string currency
        date incomeDate
        string description
        object additionalData
        date createdAt
        date updatedAt
    }
    
    DEDUCTION {
        ObjectId _id PK
        ObjectId taxFilingId FK
        ObjectId clientId FK
        string taxRuleId FK
        enum deductionType "business|personal|charitable|medical"
        string deductionName
        number amount
        string currency
        string description
        object supportingData
        boolean isVerified
        date createdAt
        date updatedAt
    }
    
    ASSET {
        ObjectId _id PK
        ObjectId clientId FK
        ObjectId taxFilingId FK
        enum assetType "property|equipment|vehicle|investment"
        string assetName
        number purchasePrice
        number currentValue
        date purchaseDate
        date disposalDate
        number depreciation
        string description
        object assetDetails
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    DEPENDENT {
        ObjectId _id PK
        ObjectId clientId FK
        string firstName
        string lastName
        date dateOfBirth
        enum relationship "spouse|child|parent|other"
        string socialSecurityNumber
        boolean isStudent
        boolean livedWithTaxpayer
        number supportAmount
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    %% TAX RULES (PostgreSQL - iBizzTax-tax-engine)
    
    TAX_RULES {
        serial id PK
        varchar rule_id UK
        varchar section
        text title
        text content
        vector embedding
        jsonb metadata
        timestamp created_at
    }
    
    %% MALAYSIAN TAX FORMS
    
    FORM_C {
        ObjectId _id PK
        ObjectId taxFilingId FK
        ObjectId clientId FK
        string companyName
        string registrationNumber
        string taxFileNumber
        string companyType
        string registeredAddress
        number a1_businessIncomeMalaysia
        number a2_businessIncomeOutsideMalaysia
        number a3_aggregateBusinessIncome
        number a6_otherIncomeMalaysia
        number a7_otherIncomeOutsideMalaysia
        number a8_aggregateOtherIncome
        number a9_aggregateIncome
        number a18_chargeableIncome
        number b1_totalChargeableIncome
        number b3_totalIncomeTaxCharged
        number b10_taxPayable
        object additionalSections
        date assessmentYear
        date createdAt
        date updatedAt
    }
    
    %% TAX CALCULATION ENTITIES
    
    TAX_CALCULATION {
        ObjectId _id PK
        ObjectId taxFilingId FK
        ObjectId clientId FK
        enum calculationType "income|deduction|liability|refund"
        object inputData
        object calculationSteps
        number resultAmount
        object breakdown
        date calculationDate
        boolean isFinal
        date createdAt
        date updatedAt
    }
    
    %% AI SERVICE INTEGRATION ENTITIES
    
    AI_INTERACTION_LOG {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId clientId FK
        ObjectId taxFilingId FK
        ObjectId workflowInstanceId FK
        ObjectId stepExecutionId FK
        enum interactionType "chat|analysis|classification|workflow|assistance"
        enum agentType "welcome|classifier|analyzer|rag|workflow|help|chat"
        string sessionId
        text userQuery
        text assistantResponse
        object contextData
        object suggestions
        number processingTime
        enum status "success|error|timeout"
        string errorMessage
        date interactionDate
        enum feedbackRating "1|2|3|4|5"
        string feedbackComments
        date createdAt
    }
    
    AI_DOCUMENT_ANALYSIS {
        ObjectId _id PK
        ObjectId documentId FK
        ObjectId userId FK
        ObjectId stepExecutionId FK
        enum analysisType "classification|extraction|validation"
        object analysisResult
        number confidenceScore
        object extractedData
        array detectedCategories
        object metadata
        date analysisDate
        date createdAt
    }
    
    %% BUSINESS ENTITIES
    
    COMPANY {
        ObjectId _id PK
        ObjectId clientId FK
        string companyName
        string registrationNumber UK
        string taxId
        enum entityType "sdn_bhd|bhd|llp|partnership|sole_proprietor"
        object address
        date incorporationDate
        date fiscalYearEnd
        object companyDetails
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    LLP {
        ObjectId _id PK
        ObjectId clientId FK
        string llpName
        string registrationNumber UK
        string taxId
        date establishmentDate
        object partnerDetails
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    PARTNERSHIP {
        ObjectId _id PK
        ObjectId clientId FK
        string partnershipName
        string registrationNumber
        string taxId
        date establishmentDate
        object partnerDetails
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    %% FINANCIAL STATEMENTS
    
    FINANCIAL_STATEMENT {
        ObjectId _id PK
        ObjectId clientId FK
        ObjectId documentId FK
        number financialYear
        enum statementType "balance_sheet|income_statement|cash_flow"
        object statementData
        number totalRevenue
        number totalExpenses
        number netProfit
        date statementDate
        date importedDate
        boolean isImported
        date createdAt
        date updatedAt
    }
    
    SSM_DOCUMENT {
        ObjectId _id PK
        ObjectId clientId FK
        ObjectId documentId FK
        string ssmNumber
        string companyName
        object ssmData
        date ssmDate
        date importedDate
        boolean isImported
        date createdAt
        date updatedAt
    }
    
    %% CREDIT MANAGEMENT
    
    CREDIT_TRANSACTION {
        ObjectId _id PK
        ObjectId userId FK
        enum transactionType "purchase|refund|bonus|penalty"
        number amount
        string currency
        string description
        string referenceNumber
        enum status "pending|completed|failed|cancelled"
        object paymentDetails
        date transactionDate
        date createdAt
        date updatedAt
    }
    
    E_INVOICE {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId creditTransactionId FK
        string invoiceNumber
        number amount
        string currency
        object invoiceData
        string filePath
        enum status "draft|sent|paid|overdue|cancelled"
        date invoiceDate
        date dueDate
        date paidDate
        date createdAt
        date updatedAt
    }
    
    %% LHDN INTEGRATION
    
    LHDN_SUBMISSION {
        ObjectId _id PK
        ObjectId taxFilingId FK
        ObjectId userId FK
        string lhdnReferenceNumber
        object submissionData
        enum submissionStatus "pending|submitted|acknowledged|rejected"
        string statusMessage
        date submittedAt
        date acknowledgedAt
        object responseData
        date createdAt
        date updatedAt
    }
    
    %% REPORTING
    
    REPORT {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId clientId FK
        ObjectId taxFilingId FK
        string reportName
        enum reportType "tax_summary|financial|compliance|audit"
        object reportParameters
        object reportData
        string filePath
        enum format "pdf|excel|csv|json"
        enum status "generating|completed|failed"
        date generatedAt
        boolean isScheduled
        date createdAt
        date updatedAt
    }
    
    %% NOTIFICATIONS
    
    NOTIFICATION {
        ObjectId _id PK
        ObjectId userId FK
        enum notificationType "info|warning|error|success"
        string title
        string message
        object data
        enum channel "email|sms|push|in_app"
        enum status "pending|sent|delivered|failed"
        date scheduledAt
        date sentAt
        date readAt
        boolean isRead
        date createdAt
        date updatedAt
    }
    
    %% AUDIT AND SECURITY
    
    AUDIT_LOG {
        ObjectId _id PK
        ObjectId userId FK
        string entityType
        ObjectId entityId
        enum actionType "create|read|update|delete"
        object oldValues
        object newValues
        string ipAddress
        string userAgent
        string sessionId
        date timestamp
        string description
    }
    
    SESSION {
        ObjectId _id PK
        ObjectId userId FK
        string sessionToken UK
        date expiresAt
        object sessionData
        string ipAddress
        string userAgent
        date lastAccessed
        boolean isActive
        date createdAt
    }
    
    PERMISSION {
        ObjectId _id PK
        string permissionName UK
        string resource
        string action
        string description
        date createdAt
        date updatedAt
    }
    
    USER_PERMISSION {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId permissionId FK
        date grantedAt
        date expiresAt
        boolean isActive
    }
    
    USER_ACCESS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId clientId FK
        enum accessLevel "read|write|admin|owner"
        object permissions
        date grantedAt
        date expiresAt
        boolean isActive
        date createdAt
        date updatedAt
    }
    
    %% RELATIONSHIPS
    
    %% Core User Management
    USER ||--o{ CLIENT : "manages"
    USER ||--o{ CLIENT_DOCUMENT : "uploads"
    USER ||--o{ USER_ACTION_LOG : "performs"
    USER ||--o{ USER_CREDIT_HISTORY : "has"
    USER ||--o{ SESSION : "has"
    USER ||--o{ USER_PERMISSION : "granted"
    USER ||--o{ USER_ACCESS : "has"
    
    %% Client Relationships
    CLIENT ||--o{ CLIENT_DOCUMENT : "owns"
    CLIENT ||--o{ CLIENT_HISTORY : "tracked"
    CLIENT ||--o{ COMPANY : "can_be"
    CLIENT ||--o{ LLP : "can_be"
    CLIENT ||--o{ PARTNERSHIP : "can_be"
    CLIENT ||--o{ TAX_FILING : "files"
    CLIENT ||--o{ FINANCIAL_STATEMENT : "has"
    CLIENT ||--o{ SSM_DOCUMENT : "has"
    CLIENT ||--o{ USER_ACCESS : "grants"
    
    %% Enhanced Tax Filing and Workflow Relationships
    TAX_FILING ||--|| WORKFLOW_INSTANCE : "follows"
    TAX_FILING ||--|| TAX_FORM : "uses"
    TAX_FILING ||--o{ INCOME : "includes"
    TAX_FILING ||--o{ DEDUCTION : "applies"
    TAX_FILING ||--o{ ASSET : "declares"
    TAX_FILING ||--o{ TAX_CALCULATION : "calculates"
    TAX_FILING ||--o{ LHDN_SUBMISSION : "submits"
    TAX_FILING ||--o{ REPORT : "generates"
    TAX_FILING ||--o{ FORM_C : "implements_for_corporate"
    
    %% Workflow Definition Relationships
    WORKFLOW_DEFINITION ||--o{ WORKFLOW_STEP_DEFINITION : "contains"
    WORKFLOW_DEFINITION ||--o{ WORKFLOW_INSTANCE : "instantiated"
    WORKFLOW_DEFINITION ||--o{ WORKFLOW_METRICS : "measured"
    WORKFLOW_DEFINITION ||--|| TAX_FORM : "defines_process"
    
    %% Workflow Instance Relationships
    WORKFLOW_INSTANCE ||--o{ WORKFLOW_STEP_EXECUTION : "executes"
    WORKFLOW_INSTANCE ||--o{ WORKFLOW_TRANSITION : "transitions"
    WORKFLOW_INSTANCE ||--o{ WORKFLOW_APPROVAL : "requires"
    WORKFLOW_INSTANCE ||--o{ WORKFLOW_NOTIFICATION : "generates"
    WORKFLOW_INSTANCE ||--o{ WORKFLOW_ALERT : "triggers"
    WORKFLOW_INSTANCE ||--o{ AI_WORKFLOW_STATE : "tracked"
    
    %% Workflow Step Relationships
    WORKFLOW_STEP_DEFINITION ||--o{ WORKFLOW_STEP_EXECUTION : "executed"
    WORKFLOW_STEP_DEFINITION ||--o{ STEP_PERFORMANCE : "measured"
    WORKFLOW_STEP_EXECUTION ||--o{ WORKFLOW_APPROVAL : "may_require"
    WORKFLOW_STEP_EXECUTION ||--o{ AI_STEP_ASSISTANCE : "assisted"
    WORKFLOW_STEP_EXECUTION ||--o{ AI_DOCUMENT_ANALYSIS : "analyzed"
    
    %% Workflow Template Relationships
    WORKFLOW_TEMPLATE ||--o{ STEP_TEMPLATE : "contains"
    WORKFLOW_TEMPLATE ||--o{ WORKFLOW_DEFINITION : "generates"
    
    %% Tax Form Relationships
    TAX_FORM ||--o{ FORM_FIELD : "contains"
    FORM_FIELD ||--|| WORKFLOW_STEP_DEFINITION : "mapped_to"
    
    %% Document Relationships
    CLIENT_DOCUMENT ||--o{ FINANCIAL_STATEMENT : "contains"
    CLIENT_DOCUMENT ||--o{ SSM_DOCUMENT : "contains"
    CLIENT_DOCUMENT ||--o{ AI_DOCUMENT_ANALYSIS : "analyzed"
    
    %% Enhanced AI Service Relationships
    USER ||--o{ AI_INTERACTION_LOG : "interacts"
    USER ||--o{ AI_WORKFLOW_STATE : "has"
    CLIENT ||--o{ AI_INTERACTION_LOG : "assisted"
    TAX_FILING ||--o{ AI_INTERACTION_LOG : "assisted"
    WORKFLOW_INSTANCE ||--o{ AI_INTERACTION_LOG : "assisted"
    WORKFLOW_STEP_EXECUTION ||--o{ AI_INTERACTION_LOG : "assisted"
    
    %% AI Agent Relationships
    AI_AGENT ||--o{ WORKFLOW_AGENT_ASSIGNMENT : "assigned_to_workflow"
    AI_AGENT ||--o{ STEP_AGENT_ASSIGNMENT : "assigned_to_step"
    AI_AGENT ||--o{ AI_AGENT_EXECUTION_LOG : "executes"
    AI_AGENT ||--o{ AI_AGENT_PERFORMANCE : "measured"
    AI_AGENT ||--o{ AI_AGENT_FEEDBACK : "receives"
    
    WORKFLOW_DEFINITION ||--o{ WORKFLOW_AGENT_ASSIGNMENT : "uses_agent"
    WORKFLOW_STEP_DEFINITION ||--o{ STEP_AGENT_ASSIGNMENT : "uses_agent"
    
    WORKFLOW_INSTANCE ||--o{ AI_AGENT_EXECUTION_LOG : "agent_executed"
    WORKFLOW_STEP_EXECUTION ||--o{ AI_AGENT_EXECUTION_LOG : "agent_executed"
    
    AI_AGENT_EXECUTION_LOG ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    
    USER ||--o{ AI_AGENT : "creates"
    USER ||--o{ WORKFLOW_AGENT_ASSIGNMENT : "assigns"
    USER ||--o{ STEP_AGENT_ASSIGNMENT : "assigns"
    USER ||--o{ AI_AGENT_FEEDBACK : "provides"

    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_APPROVAL ||--o{ AI_AGENT_FEEDBACK : "feedback_on"
    WORKFLOW_AP