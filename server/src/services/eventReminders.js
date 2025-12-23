import cron from 'node-cron';
import dayjs from 'dayjs';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Notification } from '../models/Notification.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { sendMail } from './mailer.js';

// In-memory set kept for quick runtime dedupe, but persistent store `ReminderLog` is authoritative
const sentReminders = new Set();

/**
 * Send reminder notifications for events
 * Runs every 10 minutes to check for events starting in 1 day or 1 hour
 */
export function startEventReminderJobs() {
  // Run every minute (was every 10 minutes) — more responsive reminders
  cron.schedule('*/1 * * * *', async () => {
    try {
      console.log('[eventReminders] Running reminder check...');
      await sendEventReminders();
    } catch (err) {
      console.error('[eventReminders] Error in scheduler:', err.message);
    }
  });

  console.log('[eventReminders] Scheduler started - will check every 10 minutes');
}

async function sendEventReminders() {
  try {
    const now = new Date();
    
    // We'll look back a limited window to catch missed reminders (late sends)
    // Lookback window: 48 hours (so we can still send a late reminder if missed)
    const lookbackHours = 48;
    const lookbackStart = dayjs(now).subtract(lookbackHours, 'hour').toDate();
    // Future window: an hour ahead for 1-hour reminders and 1.5 day for 1-day
    const futureWindow = dayjs(now).add(26, 'hour').toDate();

    // Fetch events whose startAt falls between lookbackStart and futureWindow
    const candidateEvents = await Event.find({
      startAt: { $gte: lookbackStart, $lte: futureWindow }
    }).lean();

    console.log(`[sendEventReminders] Candidates: ${candidateEvents.length} events between ${lookbackStart} and ${futureWindow}`);

    for (const event of candidateEvents) {
      // compute intended reminder times
      const oneHourBefore = dayjs(event.startAt).subtract(1, 'hour').toDate();
      const oneDayBefore = dayjs(event.startAt).subtract(1, 'day').toDate();

      // If intended time has arrived (or passed) and we haven't logged a send, deliver
      if (oneHourBefore <= now) await sendReminderForEvent(event, '1 hour');
      if (oneDayBefore <= now) await sendReminderForEvent(event, '1 day');
    }

  } catch (err) {
    console.error('[sendEventReminders] Error:', err.message);
  }
}

async function sendReminderForEvent(event, timeframe) {
  try {
    const reminderId = `${event._id}_${timeframe}`;
    
    // Skip if already sent (first check in-memory set for speed)
    if (sentReminders.has(reminderId)) {
      console.log(`[sendReminderForEvent] Already sent (memory) ${timeframe} reminder for: ${event.title}`);
      return;
    }

    // Check persistent log to handle restarts / missed runs
    const already = await ReminderLog.findOne({ eventId: event._id, timeframe });
    if (already) {
      // mark in-memory for this run
      sentReminders.add(reminderId);
      console.log(`[sendReminderForEvent] Already sent (db) ${timeframe} reminder for: ${event.title}`);
      return;
    }

    // Get all registered users for this event
    const registrations = await Registration.find({ event: event._id, status: 'registered' })
      .populate('user', 'email firstName')
      .lean();

    console.log(`[sendReminderForEvent] Found ${registrations.length} registrations for event: ${event.title}`);

    if (registrations.length === 0) {
      console.log(`[sendReminderForEvent] No registrations for ${timeframe} reminder - ${event.title}`);
      return;
    }

    const eventTime = dayjs(event.startAt).format('YYYY-MM-DD HH:mm');
    const notificationsToCreate = [];

    for (const reg of registrations) {
      if (!reg.user) continue;

      // Create in-system notification
      notificationsToCreate.push({
        message: `Reminder: "${event.title}" starts in ${timeframe} (${eventTime})`,
        recipientUser: reg.user._id,
        meta: { eventId: event._id, eventType: event.type, eventTitle: event.title, reminderTime: timeframe }
      });

      // We only create in-app notifications; email reminders disabled per user preference
    }

    // Batch insert notifications
    if (notificationsToCreate.length > 0) {
      await Notification.insertMany(notificationsToCreate);
      console.log(`[sendReminderForEvent] Created ${notificationsToCreate.length} ${timeframe} reminders for: ${event.title}`);
    }
    // Email sending intentionally omitted - reminders delivered in-app only

    // Mark as sent (persist and memory)
    try {
      await ReminderLog.create({ eventId: event._id, timeframe });
    } catch (e) {
      console.error('[sendReminderForEvent] Failed to write ReminderLog:', e.message);
    }
    sentReminders.add(reminderId);

  } catch (err) {
    console.error('[sendReminderForEvent] Error:', err.message);
  }
}
