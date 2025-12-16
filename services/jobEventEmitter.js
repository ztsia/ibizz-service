/**
 * Job Event Emitter Service
 * Manages WebSocket/SSE connections for real-time job updates
 * Clients connect via SSE, and webhooks emit events to all connected clients
 */

const EventEmitter = require('events');

class JobEventEmitter extends EventEmitter {
  constructor() {
    super();
    // Map of clientId -> { res, jobIds, taxFilingIds }
    this.clients = new Map();
    this.clientIdCounter = 0;
    
    // Track recently broadcasted updates to prevent duplicates
    // Key: `${jobId}-${status}-${progress}-${timestamp}`, Value: timestamp
    this.recentBroadcasts = new Map();
    // Clean up old entries every 5 minutes
    this.broadcastCleanupInterval = setInterval(() => {
      const now = Date.now();
      const maxAge = 5 * 60 * 1000; // 5 minutes
      for (const [key, timestamp] of this.recentBroadcasts.entries()) {
        if (now - timestamp > maxAge) {
          this.recentBroadcasts.delete(key);
        }
      }
    }, 5 * 60 * 1000);
  }

  /**
   * Register a new SSE client connection
   * @param {Object} res - Express response object
   * @param {Array<string>} jobIds - Job IDs to listen for (optional)
   * @param {Array<string>} taxFilingIds - Tax filing IDs to listen for (optional)
   * @param {string} userId - User ID (optional, for fixed client ID per user)
   * @returns {string} Client ID
   */
  registerClient(res, jobIds = [], taxFilingIds = [], userId = null) {
    // Use fixed client ID based on userId if provided, otherwise use incremental ID
    let clientId;
    if (userId) {
      clientId = `user-${userId}`;
      
      // If user already has a connection, close the old one
      const existingClient = this.clients.get(clientId);
      if (existingClient && existingClient.connected) {
        console.log(`[JobEventEmitter] Replacing existing connection for user ${userId}`);
        try {
          // Try to close the old connection gracefully
          if (existingClient.res && !existingClient.res.writableEnded) {
            existingClient.res.write('event: replaced\n');
            existingClient.res.write('data: {"message": "Connection replaced by new connection"}\n\n');
            existingClient.res.end();
          }
        } catch (error) {
          // Ignore errors when closing old connection
        }
        this.unregisterClient(clientId);
      }
    } else {
      clientId = `client-${++this.clientIdCounter}-${Date.now()}`;
    }
    
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    // Keep connection alive with heartbeat
    const heartbeat = setInterval(() => {
      if (this.clients.has(clientId)) {
        const client = this.clients.get(clientId);
        if (client && client.connected && client.res && !client.res.writableEnded) {
          try {
            client.res.write(': heartbeat\n\n');
          } catch (error) {
            // Client disconnected
            clearInterval(heartbeat);
            this.unregisterClient(clientId);
          }
        } else {
          clearInterval(heartbeat);
          this.unregisterClient(clientId);
        }
      } else {
        clearInterval(heartbeat);
      }
    }, 30000); // Every 30 seconds

    // Store client with heartbeat interval ID for cleanup FIRST
    // This must be done before calling sendToClient to avoid race condition
    this.clients.set(clientId, {
      res,
      jobIds: new Set(jobIds),
      taxFilingIds: new Set(taxFilingIds),
      connected: true,
      userId: userId || null,
      heartbeat: heartbeat, // Store interval ID for cleanup
    });

    // Now send initial connection event (client is already in map)
    try {
      const eventLine = `event: connected\n`;
      const dataLine = `data: ${JSON.stringify({
        clientId,
        message: 'Connected to job updates stream',
        timestamp: new Date().toISOString(),
      })}\n\n`;
      res.write(eventLine + dataLine);
      if (typeof res.flush === 'function') {
        res.flush();
      }
    } catch (error) {
      console.warn(`[JobEventEmitter] Error sending connected event to ${clientId}:`, error.message);
      // Don't unregister here - let the error handler in sendToClient handle it
    }

    // Handle client disconnect
    res.on('close', () => {
      this.unregisterClient(clientId);
    });

    return clientId;
  }

  /**
   * Unregister a client
   * @param {string} clientId - Client ID
   */
  unregisterClient(clientId) {
    const client = this.clients.get(clientId);
    if (client) {
      // Mark as disconnected first to prevent new messages
      client.connected = false;
      
      // Clear heartbeat interval
      if (client.heartbeat) {
        clearInterval(client.heartbeat);
        client.heartbeat = null;
      }
      
      // Remove from map
      this.clients.delete(clientId);
      console.log(`[JobEventEmitter] Unregistered client ${clientId}`, {
        userId: client.userId,
        remainingClients: this.clients.size
      });
    } else {
      console.debug(`[JobEventEmitter] Attempted to unregister non-existent client ${clientId}`);
    }
  }

  /**
   * Check if a client connection is healthy and writable
   * @param {string} clientId - Client ID
   * @returns {boolean} True if connection is healthy
   */
  isClientConnectionHealthy(clientId) {
    const client = this.clients.get(clientId);
    if (!client) {
      return false;
    }
    if (!client.connected) {
      return false;
    }
    const res = client.res;
    if (!res || res.writableEnded || res.destroyed || !res.writable) {
      return false;
    }
    return true;
  }

  /**
   * Send event to a specific client
   * @param {string} clientId - Client ID
   * @param {string} event - Event name
   * @param {Object} data - Event data
   */
  sendToClient(clientId, event, data) {
    // First check if client exists and is connected
    if (!this.isClientConnectionHealthy(clientId)) {
      const client = this.clients.get(clientId);
      if (!client) {
        console.debug(`[JobEventEmitter] Cannot send to client ${clientId}: client not found in map`);
      } else if (!client.connected) {
        console.debug(`[JobEventEmitter] Cannot send to client ${clientId}: marked as not connected`);
      } else {
        // Connection is unhealthy, unregister it
        const res = client.res;
        console.warn(`[JobEventEmitter] Client ${clientId} connection is unhealthy. Unregistering.`, {
          writableEnded: res?.writableEnded,
          destroyed: res?.destroyed,
          writable: res?.writable,
          connected: client.connected
        });
        this.unregisterClient(clientId);
      }
      return;
    }

    const client = this.clients.get(clientId);
    const res = client.res;

    try {
      const eventLine = `event: ${event}\n`;
      const dataLine = `data: ${JSON.stringify(data)}\n\n`;
      
      // Write both lines together to ensure they're sent as one message
      const message = eventLine + dataLine;
      const written = res.write(message);
      
      // If write returns false, the stream is backpressured
      // We should wait for 'drain' event, but for SSE we'll just log it
      if (!written) {
        console.debug(`[JobEventEmitter] Write buffer full for client ${clientId}, message queued`);
      }
      
      // Flush the response to ensure data is sent immediately
      // Try multiple flush methods for compatibility
      if (typeof res.flush === 'function') {
        res.flush();
      } else if (typeof res.flushHeaders === 'function') {
        // Some frameworks use flushHeaders
        res.flushHeaders();
      }
      
      console.debug(`[JobEventEmitter] Successfully sent ${event} to client ${clientId}`, {
        jobId: data.jobId,
        status: data.status,
        progress: data.progress
      });
    } catch (error) {
      // Client disconnected or error writing, remove it
      console.error(`[JobEventEmitter] Error sending to client ${clientId}:`, {
        error: error.message,
        stack: error.stack,
        event,
        jobId: data?.jobId
      });
      this.unregisterClient(clientId);
    }
  }

  /**
   * Broadcast job update to all relevant clients
   * @param {Object} jobUpdate - Job update data
   * @param {string} jobUpdate.jobId - Job ID
   * @param {string} jobUpdate.taxFilingId - Tax filing ID (optional)
   * @param {string} jobUpdate.userId - User ID (optional, for filtering by user)
   * @param {string} jobUpdate.status - Job status
   * @param {Object} jobUpdate.data - Full job data
   */
  broadcastJobUpdate(jobUpdate) {
    const { jobId, taxFilingId, userId, status, data } = jobUpdate;
    
    // Create a unique key for this update to prevent duplicates
    // Use jobId, status, progress, and a rounded timestamp (to the second) to identify duplicates
    const progress = data?.progress ?? 0;
    const timestamp = Math.floor(Date.now() / 1000); // Round to nearest second
    const broadcastKey = `${jobId}-${status}-${progress}-${timestamp}`;
    
    // Check if we've already broadcasted this exact update recently (within last 10 seconds)
    const recentBroadcast = this.recentBroadcasts.get(broadcastKey);
    if (recentBroadcast && (Date.now() - recentBroadcast) < 10000) {
      console.debug(`[JobEventEmitter] Duplicate broadcast detected and blocked:`, {
        jobId,
        status,
        progress,
        broadcastKey,
        timeSinceLastBroadcast: Date.now() - recentBroadcast
      });
      return; // Skip duplicate broadcast
    }
    
    // Record this broadcast
    this.recentBroadcasts.set(broadcastKey, Date.now());
    
    const eventData = {
      jobId,
      taxFilingId,
      status,
      ...data,
      timestamp: new Date().toISOString(),
    };

    let broadcastCount = 0;
    let skippedCount = 0;
    const clientDetails = [];
    const userIdString = userId ? String(userId) : null;

    // Broadcast to all clients that are listening for this job or tax filing
    this.clients.forEach((client, clientId) => {
      if (!client.connected) {
        skippedCount++;
        return;
      }

      // Check if response is still valid
      const res = client.res;
      if (!res || res.writableEnded || res.destroyed || !res.writable) {
        // Response is closed, remove client
        this.unregisterClient(clientId);
        skippedCount++;
        return;
      }

      // CRITICAL: If userId is provided, ONLY send to that user's connection
      // This ensures job updates only go to the user who owns the job
      // This is a security and privacy requirement
      if (userIdString) {
        if (!client.userId || client.userId !== userIdString) {
          // Skip clients that don't match the userId
          console.debug(`[JobEventEmitter] Skipping client ${clientId} - userId mismatch:`, {
            requiredUserId: userIdString,
            clientUserId: client.userId,
            jobId,
            taxFilingId
          });
          return;
        }
      } else {
        // If no userId provided, log a warning (should not happen for user-specific jobs)
        console.warn(`[JobEventEmitter] Broadcasting without userId filter:`, {
          jobId,
          taxFilingId,
          status,
          warning: 'This update will be sent to all connected clients without userId filtering'
        });
      }

      const shouldReceive = 
        // Client is listening for this specific job
        (jobId && client.jobIds.has(jobId)) ||
        // Client is listening for this tax filing
        (taxFilingId && client.taxFilingIds.has(taxFilingId)) ||
        // Client is listening to all jobs (no filters) - but only if userId matches or no userId filter
        (client.jobIds.size === 0 && client.taxFilingIds.size === 0 && (!userIdString || client.userId === userIdString));

      if (shouldReceive) {
        this.sendToClient(clientId, 'job-update', eventData);
        broadcastCount++;
        clientDetails.push({
          clientId,
          userId: client.userId,
          hasJobId: jobId && client.jobIds.has(jobId),
          hasTaxFilingId: taxFilingId && client.taxFilingIds.has(taxFilingId),
          noFilters: client.jobIds.size === 0 && client.taxFilingIds.size === 0,
          jobIds: Array.from(client.jobIds),
          taxFilingIds: Array.from(client.taxFilingIds)
        });
        console.log(`[JobEventEmitter] Broadcasted job update to client ${clientId}:`, {
          jobId,
          taxFilingId,
          userId: userIdString,
          clientUserId: client.userId,
          status,
          progress: data.progress,
          progressMessage: data.progressMessage,
          reason: jobId && client.jobIds.has(jobId) ? 'jobId match' :
                  taxFilingId && client.taxFilingIds.has(taxFilingId) ? 'taxFilingId match' :
                  'no filters (all updates)'
        });
      }
    });

    if (broadcastCount === 0) {
      console.warn(`[JobEventEmitter] No clients to receive update for job ${jobId}`, {
        totalClients: this.clients.size,
        skippedClients: skippedCount,
        jobId,
        taxFilingId,
        clientDetails: Array.from(this.clients.entries()).map(([id, client]) => ({
          clientId: id,
          connected: client.connected,
          jobIds: Array.from(client.jobIds),
          taxFilingIds: Array.from(client.taxFilingIds),
          writable: client.res?.writable,
          writableEnded: client.res?.writableEnded,
          destroyed: client.res?.destroyed
        }))
      });
    } else {
      console.log(`[JobEventEmitter] Successfully broadcasted to ${broadcastCount} client(s)`, {
        jobId,
        taxFilingId,
        status,
        clientDetails
      });
    }
  }

  /**
   * Get number of connected clients
   * @returns {number}
   */
  getClientCount() {
    return this.clients.size;
  }

  /**
   * Cleanup resources (for graceful shutdown)
   */
  cleanup() {
    // Clear broadcast cleanup interval
    if (this.broadcastCleanupInterval) {
      clearInterval(this.broadcastCleanupInterval);
      this.broadcastCleanupInterval = null;
    }
    
    // Clear all client heartbeats
    this.clients.forEach((client) => {
      if (client.heartbeat) {
        clearInterval(client.heartbeat);
      }
    });
    
    // Clear all clients
    this.clients.clear();
    this.recentBroadcasts.clear();
  }
}

// Singleton instance
const jobEventEmitter = new JobEventEmitter();

// Cleanup on process exit
process.on('SIGTERM', () => {
  jobEventEmitter.cleanup();
});

process.on('SIGINT', () => {
  jobEventEmitter.cleanup();
});

module.exports = jobEventEmitter;

