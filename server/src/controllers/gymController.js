import dayjs from 'dayjs';
import { GymSession } from '../models/GymSession.js';
import { Roles } from '../models/User.js';
import { sendMail } from '../services/mailer.js';

export async function createSession(req, res, next) {
  try {
    const { type, date, durationMinutes, maxParticipants } = req.body;
    console.log('Creating session:', { type, date, durationMinutes, maxParticipants });
    
    if (dayjs(date).isBefore(dayjs())) {
      return res.status(400).json({ message: 'Cannot create sessions in the past' });
    }
    
    const s = await GymSession.create({ 
      type, 
      date, 
      durationMinutes: Number(durationMinutes),
      maxParticipants: Number(maxParticipants),
      createdBy: req.user.id 
    });
    res.status(201).json(s);
  } catch (e) { 
    console.error('Create error:', e);
    next(e); 
  }
}

export async function updateSession(req, res, next) {
  try {
    const s = await GymSession.findById(req.params.id).populate('participants', 'email firstName');
    if (!s) return res.status(404).json({ message: 'Not found' });
    if (dayjs(s.date).isBefore(dayjs())) throw new Error('Cannot edit a started session');

    const { date, durationMinutes } = req.body;
    if (date && dayjs(date).isBefore(dayjs())) throw new Error('New date cannot be past');
    
    const changes = [];
    if (date && date !== s.date.toISOString()) {
      changes.push(`Date: ${dayjs(s.date).format('MMM DD, YYYY HH:mm')} → ${dayjs(date).format('MMM DD, YYYY HH:mm')}`);
      s.date = date;
    }
    if (durationMinutes && durationMinutes !== s.durationMinutes) {
      changes.push(`Duration: ${s.durationMinutes} min → ${durationMinutes} min`);
      s.durationMinutes = durationMinutes;
    }
    
    await s.save();

    // Notify participants if changes were made
    if (changes.length > 0 && s.participants.length > 0) {
      const changesSummary = changes.join('\n');
      s.participants.forEach(participant => {
        sendMail(participant.email, `Gym Session Updated: ${s.type}`, `<p>Hi ${participant.firstName},</p>
          <p>A gym session you registered for has been updated:</p>
          <p><strong>Session:</strong> ${s.type}</p>
          <p><strong>Changes:</strong></p>
          <pre>${changesSummary}</pre>
          <p>Please update your schedule accordingly.</p>`
        ).catch(err => console.error('Email failed:', err));
      });
    }

    res.json(s);
  } catch (e) { next(e); }
}

export async function deleteSession(req, res, next) {
  try {
    const s = await GymSession.findById(req.params.id).populate('participants', 'email firstName');
    if (!s) return res.status(404).json({ message: 'Not found' });
    if (dayjs(s.date).isBefore(dayjs())) throw new Error('Cannot delete a started session');
    
    const sessionInfo = {
      type: s.type,
      date: dayjs(s.date).format('MMM DD, YYYY HH:mm'),
      duration: s.durationMinutes
    };

    await s.deleteOne();

    // Notify all registered participants
    if (s.participants.length > 0) {
      s.participants.forEach(participant => {
        sendMail(participant.email, `Gym Session Cancelled: ${s.type}`, `<p>Hi ${participant.firstName},</p>
          <p>A gym session you registered for has been <strong>cancelled</strong>:</p>
          <p><strong>Session:</strong> ${sessionInfo.type}</p>
          <p><strong>Date:</strong> ${sessionInfo.date}</p>
          <p><strong>Duration:</strong> ${sessionInfo.duration} minutes</p>
          <p>We apologize for any inconvenience.</p>`
        ).catch(err => console.error('Email failed:', err));
      });
    }

    res.json({ ok: true });
  } catch (e) { next(e); }
}

export async function listSessions(req, res, next) {
  try {
    const { month, day } = req.query; // month: YYYY-MM, day: YYYY-MM-DD
    const q = {};
    if (month) {
      const start = dayjs(`${month}-01T00:00:00`);
      const end = start.add(1, 'month');
      q.date = { $gte: start.toDate(), $lt: end.toDate() };
    }
    if (day) {
      const start = dayjs(`${day}T00:00:00`);
      const end = start.add(1, 'day');
      q.date = { $gte: start.toDate(), $lt: end.toDate() };
    }
    const items = await GymSession.find(q).sort({ date: 1 }).lean();
    res.json(items);
  } catch (e) { next(e); }
}

export async function registerSession(req, res, next) {
  try {
    const s = await GymSession.findById(req.params.id);
    if (!s) return res.status(404).json({ message: 'Not found' });

    const alreadyRegistered = s.participants.some(id => id.equals(req.user.id));
    const alreadyWaitlisted = (s.waitlist || []).some(id => id.equals(req.user.id));

    if (alreadyRegistered) return res.status(400).json({ message: 'Already registered' });
    if (alreadyWaitlisted) return res.json({ ok: true, waitlisted: true, message: 'Already on waitlist' });

    const isFull = s.participants.length >= s.maxParticipants;
    if (isFull) {
      if (req.body?.joinWaitlist) {
        s.waitlist = s.waitlist || [];
        s.waitlist.push(req.user.id);
        await s.save();
        return res.status(201).json({ ok: true, waitlisted: true, position: s.waitlist.length });
      }
      return res.status(409).json({ message: 'Session is full', waitlistAvailable: true });
    }

    s.participants.push(req.user.id);
    await s.save();
    res.json({ ok: true, message: 'Registered successfully' });
  } catch (e) { next(e); }
}

export async function unregisterSession(req, res, next) {
  try {
    const s = await GymSession.findById(req.params.id);
    if (!s) return res.status(404).json({ message: 'Not found' });

    const before = s.participants.length;
    s.participants = s.participants.filter(id => !id.equals(req.user.id));
    const removed = before !== s.participants.length;

    let promotedUserId = null;
    if (removed && (s.waitlist && s.waitlist.length > 0)) {
      // promote first waitlisted user
      promotedUserId = s.waitlist.shift();
      s.participants.push(promotedUserId);
    }

    await s.save();

    if (promotedUserId) {
      try {
        const { User } = await import('../models/User.js');
        const { Notification } = await import('../models/Notification.js');
        const u = await User.findById(promotedUserId);
        if (u?.email) {
          await sendMail(u.email, `Gym spot available: ${s.type}`, `<p>A spot opened up for the gym session <strong>${s.type}</strong> on ${dayjs(s.date).format('MMM DD, YYYY HH:mm')}. You have been moved from the waitlist to registered.</p>`);
        }
        if (u?._id) {
          await Notification.create({
            message: `Gym spot available: ${s.type}. You are now registered.`,
            recipientUser: u._id,
            meta: { gymSessionId: s._id, status: 'promoted_from_waitlist' }
          });
        }
      } catch (err) {
        console.log('[unregisterSession] failed to notify promoted user', err.message);
      }
    }

    res.json({ ok: true, message: promotedUserId ? 'Unregistered. Someone from waitlist was promoted.' : 'Unregistered successfully' });
  } catch (e) { next(e); }
}
