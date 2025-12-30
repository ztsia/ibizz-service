const Notification = require('../models/Notification');
const { TaxFilingRepository } = require('../repositories');
const NotificationService = require('./notificationService');
const { calculateDaysRemaining, getDueDateLabel, getAllDueDateTypes } = require('../utils/dueDateCalculator');

/**
 * Notification Scheduler Service
 * Handles scheduled notification generation for due date reminders
 */
class NotificationSchedulerService {
    // Reminder thresholds in days
    static REMINDER_THRESHOLDS = [45, 14];

    // Scheduler interval (24 hours in milliseconds)
    static SCHEDULER_INTERVAL = 24 * 60 * 60 * 1000;

    // Scheduler timer reference
    static schedulerTimer = null;

    /**
     * Start the notification scheduler
     * Runs daily to check for upcoming due dates
     */
    static startScheduler() {
        console.log('[NotificationScheduler] Starting notification scheduler...');

        // Run immediately on startup
        this.checkDueDateReminders().catch(err => {
            console.error('[NotificationScheduler] Initial check failed:', err);
        });

        // Schedule to run daily
        this.schedulerTimer = setInterval(() => {
            console.log('[NotificationScheduler] Running scheduled due date check...');
            this.checkDueDateReminders().catch(err => {
                console.error('[NotificationScheduler] Scheduled check failed:', err);
            });
        }, this.SCHEDULER_INTERVAL);

        console.log('[NotificationScheduler] Scheduler started - will check every 24 hours');
    }

    /**
     * Stop the notification scheduler
     */
    static stopScheduler() {
        if (this.schedulerTimer) {
            clearInterval(this.schedulerTimer);
            this.schedulerTimer = null;
            console.log('[NotificationScheduler] Scheduler stopped');
        }
    }

    /**
     * Check all tax filings for upcoming due dates and create reminder notifications
     */
    static async checkDueDateReminders() {
        console.log('[NotificationScheduler] Checking for upcoming due dates...');

        const taxFilingRepo = new TaxFilingRepository();
        const dueTypes = getAllDueDateTypes();
        let notificationsCreated = 0;
        let errorsOccurred = 0;

        try {
            // Get all tax filings with due dates
            const taxFilings = await taxFilingRepo.find({
                'dueDates.formC': { $exists: true }
            });

            console.log(`[NotificationScheduler] Found ${taxFilings.length} tax filings to check`);

            for (const taxFiling of taxFilings) {
                if (!taxFiling.dueDates) continue;

                const clientName = taxFiling.clientId?.name || 'Unknown Client';
                const userId = taxFiling.userId?._id || taxFiling.userId;

                if (!userId) {
                    console.warn(`[NotificationScheduler] No userId for tax filing ${taxFiling._id}`);
                    continue;
                }

                // Check each due date type
                for (const dueType of dueTypes) {
                    const dueDate = taxFiling.dueDates[dueType];
                    if (!dueDate) continue;

                    const daysRemaining = calculateDaysRemaining(dueDate);

                    // Check if we should send a reminder for any threshold
                    for (const threshold of this.REMINDER_THRESHOLDS) {
                        // Send notification when days remaining matches or just passed the threshold
                        if (daysRemaining <= threshold && daysRemaining > 0) {
                            try {
                                const sent = await this.createDueDateReminderIfNotExists(
                                    userId,
                                    taxFiling._id,
                                    dueType,
                                    dueDate,
                                    daysRemaining,
                                    threshold,
                                    clientName
                                );
                                if (sent) notificationsCreated++;
                            } catch (error) {
                                console.error(`[NotificationScheduler] Error creating notification:`, error);
                                errorsOccurred++;
                            }
                        }
                    }
                }
            }

            console.log(`[NotificationScheduler] Complete - Created ${notificationsCreated} notifications, ${errorsOccurred} errors`);
            return { notificationsCreated, errorsOccurred };

        } catch (error) {
            console.error('[NotificationScheduler] Error checking due dates:', error);
            throw error;
        }
    }

    /**
     * Create a due date reminder notification if one hasn't been sent already
     * @param {string} userId - User to notify
     * @param {string} taxFilingId - Tax filing ID
     * @param {string} dueType - Due date type (formC, cp204Original, etc.)
     * @param {Date} dueDate - The due date
     * @param {number} daysRemaining - Days until due date
     * @param {number} threshold - The threshold that triggered this reminder (45 or 14)
     * @param {string} clientName - Client name for the notification
     * @returns {Promise<boolean>} True if notification was created
     */
    static async createDueDateReminderIfNotExists(userId, taxFilingId, dueType, dueDate, daysRemaining, threshold, clientName) {
        // Create unique source ID for deduplication
        const sourceId = `dueDate_${taxFilingId}_${dueType}_${threshold}`;

        // Check if notification already exists
        const existingNotification = await Notification.findOne({
            'metadata.sourceId': sourceId,
            isActive: true
        });

        if (existingNotification) {
            return false; // Already sent
        }

        // Create the notification
        const formTypeLabel = getDueDateLabel(dueType);
        const dueDateFormatted = new Date(dueDate).toLocaleDateString('en-MY', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        const title = `${formTypeLabel} Due Date Reminder`;
        const message = `Reminder: ${formTypeLabel} for ${clientName} is due on ${dueDateFormatted}. Only ${daysRemaining} days remaining before the submission deadline.`;

        await NotificationService.createBackgroundTaskNotification({
            userId: userId.toString(),
            title,
            message,
            notificationType: 'reminder',
            category: 'reminder',
            priority: threshold <= 14 ? 'high' : 'medium',
            relatedEntity: {
                entityType: 'TaxFiling',
                entityId: taxFilingId,
                entityName: `${formTypeLabel} - ${clientName}`,
                entityDescription: `Due: ${dueDateFormatted}`
            },
            sourceId,
            customData: {
                dueType,
                dueDate,
                daysRemaining,
                threshold,
                clientName
            }
        });

        console.log(`[NotificationScheduler] Created ${threshold}-day reminder for ${formTypeLabel} (${clientName})`);
        return true;
    }
}

module.exports = NotificationSchedulerService;
