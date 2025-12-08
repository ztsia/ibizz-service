const mongoose = require('mongoose');

const userActionLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  username: {
    type: String,
    required: true
  },
  action: {
    type: String,
    required: true,
    enum: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT']
  },
  resource: {
    type: String,
    required: true // e.g., 'client', 'user', 'profile'
  },
  resourceId: {
    type: String // ID of the affected resource
  },
  method: {
    type: String,
    required: true // HTTP method
  },
  endpoint: {
    type: String,
    required: true // API endpoint
  },
  description: {
    type: String,
    required: true // Human-readable description
  },
  details: {
    oldData: mongoose.Schema.Types.Mixed, // Previous data for updates
    newData: mongoose.Schema.Types.Mixed, // New data for creates/updates
    metadata: mongoose.Schema.Types.Mixed // Additional context
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for efficient querying
userActionLogSchema.index({ userId: 1, timestamp: -1 });
userActionLogSchema.index({ action: 1, resource: 1 });
userActionLogSchema.index({ timestamp: -1 });

// Static method to create a log entry
userActionLogSchema.statics.createLog = async function(logData) {
  try {
    const log = new this(logData);
    await log.save();
    return log;
  } catch (error) {
    // Use logger if available, fallback to console
    const logError = (typeof require !== 'undefined') ? 
      (() => {
        try {
          const loggerModule = require('../logger.js');
          return loggerModule.logger || loggerModule.default?.logger || console;
        } catch (e) {
          return console;
        }
      })() : console;
    logError.error('Error creating action log:', error);
    throw error;
  }
};

// Method to generate human-readable description
userActionLogSchema.statics.generateDescription = function(action, resource, username, details = {}) {
  const { resourceName, oldData, newData } = details;
  
  switch (action) {
    case 'CREATE':
      if (resource === 'client') {
        return `User ${username} created a new client${resourceName ? ` named "${resourceName}"` : ''}`;
      }
      return `User ${username} created a new ${resource}`;
    
    case 'UPDATE':
      if (resource === 'client' && oldData && newData) {
        const changes = [];
        if (oldData.name !== newData.name) {
          changes.push(`name from "${oldData.name}" to "${newData.name}"`);
        }
        if (oldData.email !== newData.email) {
          changes.push(`email from "${oldData.email}" to "${newData.email}"`);
        }
        if (oldData.phone !== newData.phone) {
          changes.push(`phone from "${oldData.phone}" to "${newData.phone}"`);
        }
        
        if (changes.length > 0) {
          return `User ${username} updated client ${changes.join(', ')}`;
        }
      }
      return `User ${username} updated ${resource}${resourceName ? ` "${resourceName}"` : ''}`;
    
    case 'DELETE':
      return `User ${username} deleted ${resource}${resourceName ? ` "${resourceName}"` : ''}`;
    
    case 'READ':
      return `User ${username} viewed ${resource}${resourceName ? ` "${resourceName}"` : ''}`;
    
    case 'LOGIN':
      return `User ${username} logged in`;
    
    case 'LOGOUT':
      return `User ${username} logged out`;
    
    default:
      return `User ${username} performed ${action} on ${resource}`;
  }
};

module.exports = mongoose.model('UserActionLog', userActionLogSchema);