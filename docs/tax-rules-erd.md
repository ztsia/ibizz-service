# Tax Rules Management System - Entity Relationship Diagram

```mermaid
erDiagram
    %% TAX RULES MANAGEMENT SYSTEM
    
    TAX_RULE_SECTION {
        ObjectId _id PK
        string sectionNumber UK "e.g., 4, 4(a), 4(a)(i)"
        string sectionTitle "e.g., Business Income"
        text sectionDescription
        ObjectId parentSectionId FK "null for root sections"
        number hierarchyLevel "0 for root, 1 for subsection, etc."
        string hierarchyPath "e.g., /4/4a/4ai"
        number sortOrder "for ordering within same level"
        enum sectionType "act|regulation|guideline|interpretation|circular|amendment"
        enum status "active|inactive|superseded|draft|pending_approval"
        date effectiveDate
        date expiryDate
        string legalReference "e.g., Income Tax Act 1967"
        object metadata "additional structured data"
        ObjectId createdBy FK
        ObjectId lastModifiedBy FK
        date createdAt
        date updatedAt
        number currentVersion
        boolean isPublished
        boolean hasSubsections
        number totalSubsections
    }
    
    TAX_RULE_CONTENT {
        ObjectId _id PK
        ObjectId sectionId FK
        number version "incremental version number"
        text markdownContent "full markdown content"
        text plainTextContent "plain text for search"
        text htmlContent "rendered HTML"
        object contentStructure "parsed structure"
        array tags "searchable tags"
        object searchableFields "indexed fields"
        enum contentType "main|amendment|clarification|example|interpretation"
        enum status "draft|review|approved|published|archived"
        string approvalWorkflow "workflow identifier"
        ObjectId approvedBy FK
        date approvedAt
        ObjectId createdBy FK
        date createdAt
        date publishedAt
        string checksum "content integrity check"
        number wordCount
        number characterCount
        object formatMetadata "formatting information"
    }
    
    TAX_RULE_CHANGE_LOG {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        number fromVersion "previous version"
        number toVersion "new version"
        enum changeType "create|update|delete|merge|split|move|restructure"
        string changeReason "reason for change"
        text changeDescription "detailed description"
        object changeMetadata "additional change data"
        text beforeContent "content before change"
        text afterContent "content after change"
        object beforeStructure "structure before change"
        object afterStructure "structure after change"
        array changedFields "list of changed fields"
        object diffData "detailed diff information"
        text diffMarkdown "markdown diff representation"
        text diffHtml "HTML diff representation"
        ObjectId changedBy FK
        ObjectId approvedBy FK
        date changeDate
        date approvalDate
        string workflowStatus "approval workflow status"
        boolean isPublished
        boolean isMajorChange "significant change flag"
        string impactAssessment "impact of the change"
    }
    
    TAX_RULE_EXAMPLE {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        string exampleTitle
        text exampleDescription
        text exampleContent "markdown content"
        enum exampleType "calculation|scenario|case_study|illustration|practical_example"
        object exampleData "structured example data"
        array relatedSections "references to other sections"
        boolean isOfficial "official vs community example"
        number sortOrder "display order"
        ObjectId createdBy FK
        date createdAt
        date updatedAt
        number version
        enum status "active|inactive|outdated"
        object calculationSteps "for calculation examples"
        array attachments "supporting documents"
    }
    
    TAX_RULE_REFERENCE {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        string referenceTitle
        string referenceNumber "e.g., Section 4A, Section 15"
        enum referenceType "section|subsection|act|regulation|case_law|circular|guideline|form|schedule"
        string referenceUrl "external link if applicable"
        text referenceDescription
        ObjectId referencedSectionId FK "internal reference"
        boolean isBidirectional "mutual reference"
        enum relationshipType "depends_on|related_to|supersedes|superseded_by|clarifies|contradicts"
        ObjectId createdBy FK
        date createdAt
        date updatedAt
        boolean isActive
        number relevanceScore "importance of reference"
    }
    
    TAX_RULE_COMMENT {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        ObjectId userId FK
        ObjectId parentCommentId FK "for threaded comments"
        text commentText "markdown supported"
        enum commentType "question|clarification|suggestion|correction|discussion|interpretation"
        enum status "open|resolved|closed|escalated|under_review"
        enum visibility "public|internal|private|restricted"
        boolean isInternal "internal vs public comment"
        boolean isPublic "publicly visible"
        array attachments "supporting files"
        ObjectId assignedTo FK "assigned reviewer"
        ObjectId resolvedBy FK
        date resolvedAt
        text resolutionNote
        number upvotes
        number downvotes
        date createdAt
        date updatedAt
        boolean isPinned "important comment"
        array tags "comment categorization"
    }
    
    TAX_RULE_APPROVAL_WORKFLOW {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        ObjectId changeLogId FK
        string workflowName
        enum workflowType "content_creation|content_update|section_creation|major_change|structure_change|deletion"
        enum currentStage "draft|legal_review|technical_review|stakeholder_review|management_approval|final_approval|published|rejected"
        array approvalStages "workflow stage definitions"
        object stageHistory "history of stage transitions"
        ObjectId currentApprover FK
        ObjectId initiatedBy FK
        date initiatedAt
        date completedAt
        enum status "pending|in_progress|approved|rejected|cancelled|on_hold"
        text rejectionReason
        object workflowData "workflow-specific data"
        array requiredApprovers "list of required approvers"
        array completedApprovals "completed approval records"
        date deadline "approval deadline"
        enum priority "low|medium|high|urgent"
    }
    
    TAX_RULE_SEARCH_INDEX {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        text searchableText "processed searchable content"
        array keywords "extracted keywords"
        array phrases "important phrases"
        object searchMetadata "search optimization data"
        number relevanceScore "search relevance"
        array synonyms "alternative terms"
        object semanticTags "AI-generated semantic tags"
        date indexedAt
        date lastUpdated
        boolean isActive
        string language "content language"
        object searchWeights "field importance weights"
    }
    
    TAX_RULE_ANALYTICS {
        ObjectId _id PK
        ObjectId sectionId FK
        date periodStart
        date periodEnd
        number viewCount "page views"
        number searchCount "search appearances"
        number referenceCount "times referenced"
        number commentCount "comments received"
        number updateCount "number of updates"
        array popularKeywords "most searched terms"
        object userEngagement "engagement metrics"
        object usagePatterns "usage pattern analysis"
        array topReferrers "where users come from"
        number averageTimeOnPage
        number bounceRate
        date calculatedAt
        object demographicData "user demographic insights"
        array relatedSections "frequently accessed together"
    }
    
    TAX_RULE_VERSION_HISTORY {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId contentId FK
        number version
        text versionName "human-readable version name"
        text versionDescription "what changed in this version"
        object versionMetadata "version-specific metadata"
        text contentSnapshot "full content at this version"
        object structureSnapshot "structure at this version"
        ObjectId createdBy FK
        date createdAt
        boolean isPublished
        boolean isMajorVersion "major vs minor version"
        array changedSections "sections affected"
        string migrationNotes "notes for version migration"
        object backwardCompatibility "compatibility information"
    }
    
    TAX_RULE_NOTIFICATION {
        ObjectId _id PK
        ObjectId sectionId FK
        ObjectId userId FK
        enum notificationType "section_updated|comment_added|approval_required|deadline_approaching|new_version"
        string notificationTitle
        text notificationMessage
        object notificationData "structured notification data"
        enum status "pending|sent|read|dismissed"
        enum priority "low|medium|high|urgent"
        array deliveryChannels "email|in_app|sms|webhook"
        date scheduledAt
        date sentAt
        date readAt
        boolean isRead
        ObjectId triggeredBy FK "who triggered the notification"
        object preferences "user notification preferences"
    }
    
    TAX_RULE_SUBSCRIPTION {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId sectionId FK
        enum subscriptionType "section|subsections|comments|updates|all"
        enum frequency "immediate|daily|weekly|monthly"
        array eventTypes "types of events to notify about"
        boolean isActive
        object preferences "subscription preferences"
        date subscribedAt
        date lastNotified
        ObjectId createdBy FK
        date createdAt
        date updatedAt
    }
    
    %% USER MANAGEMENT FOR TAX RULES
    
    TAX_RULE_USER_ROLE {
        ObjectId _id PK
        ObjectId userId FK
        enum role "admin|editor|reviewer|contributor|viewer|legal_expert|tax_specialist"
        array permissions "specific permissions"
        array sectionAccess "accessible sections"
        boolean canApprove "approval permissions"
        boolean canPublish "publishing permissions"
        boolean canDelete "deletion permissions"
        ObjectId assignedBy FK
        date assignedAt
        date expiresAt
        boolean isActive
        object roleMetadata "role-specific data"
    }
    
    %% RELATIONSHIPS
    
    %% Section Hierarchy (Self-referencing for infinite nesting)
    TAX_RULE_SECTION ||--o{ TAX_RULE_SECTION : "parent_child"
    
    %% Section to Content
    TAX_RULE_SECTION ||--o{ TAX_RULE_CONTENT : "has_content"
    
    %% Content Versioning and History
    TAX_RULE_CONTENT ||--o{ TAX_RULE_CHANGE_LOG : "tracks_changes"
    TAX_RULE_CONTENT ||--o{ TAX_RULE_VERSION_HISTORY : "has_versions"
    
    %% Section Relationships
    TAX_RULE_SECTION ||--o{ TAX_RULE_CHANGE_LOG : "section_changes"
    TAX_RULE_SECTION ||--o{ TAX_RULE_EXAMPLE : "has_examples"
    TAX_RULE_SECTION ||--o{ TAX_RULE_REFERENCE : "has_references"
    TAX_RULE_SECTION ||--o{ TAX_RULE_COMMENT : "receives_comments"
    TAX_RULE_SECTION ||--o{ TAX_RULE_ANALYTICS : "tracked_analytics"
    TAX_RULE_SECTION ||--o{ TAX_RULE_SUBSCRIPTION : "subscribed_to"
    TAX_RULE_SECTION ||--o{ TAX_RULE_NOTIFICATION : "generates_notifications"
    
    %% Content Relationships
    TAX_RULE_CONTENT ||--o{ TAX_RULE_EXAMPLE : "content_examples"
    TAX_RULE_CONTENT ||--o{ TAX_RULE_REFERENCE : "content_references"
    TAX_RULE_CONTENT ||--o{ TAX_RULE_COMMENT : "content_comments"
    TAX_RULE_CONTENT ||--o{ TAX_RULE_SEARCH_INDEX : "indexed_content"
    
    %% Cross-references (Self-referencing)
    TAX_RULE_SECTION ||--o{ TAX_RULE_REFERENCE : "references_other_sections"
    
    %% Comments Threading (Self-referencing)
    TAX_RULE_COMMENT ||--o{ TAX_RULE_COMMENT : "parent_child_comments"
    
    %% Approval Workflows
    TAX_RULE_SECTION ||--o{ TAX_RULE_APPROVAL_WORKFLOW : "approval_required"
    TAX_RULE_CONTENT ||--o{ TAX_RULE_APPROVAL_WORKFLOW : "content_approval"
    TAX_RULE_CHANGE_LOG ||--o{ TAX_RULE_APPROVAL_WORKFLOW : "change_approval"
    
    %% User Relationships (assuming USER entity exists from main ERD)
    USER ||--o{ TAX_RULE_SECTION : "creates_sections"
    USER ||--o{ TAX_RULE_CONTENT : "creates_content"
    USER ||--o{ TAX_RULE_CHANGE_LOG : "makes_changes"
    USER ||--o{ TAX_RULE_COMMENT : "posts_comments"
    USER ||--o{ TAX_RULE_SUBSCRIPTION : "subscribes_to"
    USER ||--o{ TAX_RULE_NOTIFICATION : "receives_notifications"
    USER ||--o{ TAX_RULE_USER_ROLE : "has_roles"
    USER ||--o{ TAX_RULE_APPROVAL_WORKFLOW : "participates_in_approval"
    
    %% INTEGRATION WITH EXISTING IBIZZTAX ENTITIES
    
    %% Tax Filing Integration
    TAX_FILING ||--o{ TAX_RULE_REFERENCE : "references_applicable_rules"
    TAX_FILING ||--o{ TAX_RULE_ANALYTICS : "contributes_to_usage_analytics"
    
    %% Tax Form Integration
    TAX_FORM ||--o{ TAX_RULE_SECTION : "governed_by_rules"
    FORM_FIELD ||--o{ TAX_RULE_REFERENCE : "references_rule_sections"
    
    %% Workflow Integration
    WORKFLOW_DEFINITION ||--o{ TAX_RULE_REFERENCE : "references_compliance_rules"
    WORKFLOW_STEP_DEFINITION ||--o{ TAX_RULE_SECTION : "implements_rule_requirements"
    WORKFLOW_STEP_EXECUTION ||--o{ TAX_RULE_ANALYTICS : "tracks_rule_application"
    
    %% AI Agent Integration
    AI_AGENT ||--o{ TAX_RULE_SECTION : "trained_on_rules"
    AI_AGENT_EXECUTION_LOG ||--o{ TAX_RULE_REFERENCE : "cites_applicable_rules"
    AI_INTERACTION_LOG ||--o{ TAX_RULE_SECTION : "references_rules_in_assistance"
    
    %% Document Analysis Integration
    AI_DOCUMENT_ANALYSIS ||--o{ TAX_RULE_SECTION : "applies_rule_validation"
    CLIENT_DOCUMENT ||--o{ TAX_RULE_REFERENCE : "validated_against_rules"
    
    %% Tax Calculation Integration
    TAX_CALCULATION ||--o{ TAX_RULE_SECTION : "follows_calculation_rules"
    INCOME ||--o{ TAX_RULE_REFERENCE : "classified_by_rules"
    DEDUCTION ||--o{ TAX_RULE_REFERENCE : "validated_by_rules"
    
    %% Client and Entity Integration
    CLIENT ||--o{ TAX_RULE_SUBSCRIPTION : "subscribes_to_relevant_rules"
    COMPANY ||--o{ TAX_RULE_ANALYTICS : "corporate_rule_usage"
    PARTNERSHIP ||--o{ TAX_RULE_ANALYTICS : "partnership_rule_usage"
    
    %% Audit and Compliance Integration
    AUDIT_LOG ||--o{ TAX_RULE_CHANGE_LOG : "tracks_rule_change_compliance"
    LHDN_SUBMISSION ||--o{ TAX_RULE_REFERENCE : "cites_compliance_rules"
    
    %% Notification Integration
    NOTIFICATION ||--o{ TAX_RULE_NOTIFICATION : "includes_rule_notifications"
    WORKFLOW_NOTIFICATION ||--o{ TAX_RULE_SECTION : "notifies_rule_changes"
    
    %% Reporting Integration
    REPORT ||--o{ TAX_RULE_SECTION : "includes_applicable_rules"
    REPORT ||--o{ TAX_RULE_ANALYTICS : "reports_rule_usage_statistics"
```

## Key Features of the Tax Rules Management System

### 1. **Infinite Section Hierarchy**
- **Self-referencing structure**: `TAX_RULE_SECTION` can reference itself via `parentSectionId`
- **Hierarchy tracking**: `hierarchyLevel`, `hierarchyPath`, and `sortOrder` for navigation
- **Flexible numbering**: Support for complex section numbering like "4(a)(i)(A)"

### 2. **Comprehensive Change History**
- **Before/After tracking**: Complete content snapshots in `TAX_RULE_CHANGE_LOG`
- **Markdown diff support**: Visual representation of changes
- **Version management**: Full version history with `TAX_RULE_VERSION_HISTORY`
- **Impact assessment**: Track the significance and impact of changes

### 3. **Content Management**
- **Multi-format support**: Markdown, HTML, and plain text versions
- **Rich metadata**: Tags, search fields, and structured data
- **Content integrity**: Checksums and validation
- **Approval workflows**: Multi-stage approval process

### 4. **Advanced Features**
- **Examples and references**: Rich linking between sections
- **Comments system**: Threaded discussions with moderation
- **Search optimization**: Full-text search with semantic tagging
- **Analytics**: Usage tracking and insights
- **Notifications**: Real-time updates and subscriptions
- **Role-based access**: Granular permissions for different user types

### 5. **Integration Ready**
- **User management**: Links to existing USER entity
- **Workflow integration**: Can connect to existing workflow systems
- **API friendly**: Structured for REST/GraphQL APIs
- **Audit trail**: Complete tracking of all changes and actions

This system provides the foundation for a comprehensive tax rules management platform that can handle complex hierarchical structures, maintain detailed change history, and support collaborative editing with proper governance controls.

## Implementation Examples

### 1. **Section Hierarchy Example**
```
Section 4: Charge of Income Tax
├── Section 4(a): Business Income
│   ├── Section 4(a)(i): Trading profits from retail business
│   ├── Section 4(a)(ii): Professional fees from legal practice
│   └── Section 4(a)(iii): Commission from insurance agency
├── Section 4(b): Investment Income
│   ├── Section 4(b)(i): Dividend income
│   └── Section 4(b)(ii): Interest income
└── Section 4(c): Other Income
```

### 2. **Change History Example**
When Section 4(a) is updated to include digital economy provisions:

```json
{
  "changeType": "update",
  "changeReason": "Updated to include digital economy provisions as per Finance Act 2024",
  "beforeContent": "Gains or profits from a business for the purposes of this Act include gains or profits from any trade, business, profession, vocation or isolated business transactions.",
  "afterContent": "Gains or profits from a business for the purposes of this Act include gains or profits from any trade, business, profession, vocation, digital economy activities, or isolated business transactions.",
  "diffMarkdown": "- Gains or profits from any trade, business, profession, vocation **or** isolated business transactions.\n+ Gains or profits from any trade, business, profession, vocation**, digital economy activities,** or isolated business transactions.",
  "changedBy": "Tax Policy Team",
  "changeDate": "2024-01-15T18:30:00Z",
  "impactAssessment": "Affects all digital service providers and e-commerce businesses"
}
```

### 3. **Integration Use Cases**

#### **AI Agent Integration**
- AI agents can reference specific tax rule sections when providing guidance
- Agents can be trained on the latest rule versions automatically
- Rule changes trigger AI model retraining workflows

#### **Workflow Integration**
- Tax filing workflows automatically reference applicable rule sections
- Workflow steps validate against current rule requirements
- Rule changes can trigger workflow updates

#### **Document Analysis Integration**
- Documents are validated against current tax rules
- AI analysis cites specific rule sections for compliance checks
- Rule violations are flagged with specific section references

### 4. **API Usage Examples**

#### **Get Section Hierarchy**
```javascript
// Get all subsections of Section 4
GET /api/tax-rules/sections/4/hierarchy

// Response includes infinite nesting
{
  "section": "4",
  "title": "Charge of Income Tax",
  "subsections": [
    {
      "section": "4(a)",
      "title": "Business Income",
      "subsections": [
        {
          "section": "4(a)(i)",
          "title": "Trading profits from retail business",
          "subsections": []
        }
      ]
    }
  ]
}
```

#### **Track Changes**
```javascript
// Get change history for a section
GET /api/tax-rules/sections/4a/changes

// Get diff between versions
GET /api/tax-rules/sections/4a/diff?from=v2&to=v3
```

#### **Search Rules**
```javascript
// Semantic search across all rules
POST /api/tax-rules/search
{
  "query": "digital economy taxation",
  "includeExamples": true,
  "includeReferences": true
}
```

### 5. **Notification Examples**

#### **Rule Change Notifications**
- Users subscribed to Section 4(a) receive notifications when it's updated
- Workflow owners are notified when rules affecting their workflows change
- AI agents are automatically updated with new rule versions

#### **Approval Workflow Notifications**
- Legal reviewers are notified when new rule content needs approval
- Stakeholders are notified of pending rule changes
- Deadline reminders for approval workflows

This comprehensive system ensures that tax rules are properly managed, versioned, and integrated throughout the iBizzTax platform, providing a solid foundation for compliance and automation.