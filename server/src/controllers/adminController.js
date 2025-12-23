import bcrypt from 'bcryptjs';
import validator from 'validator';
import { User, Roles } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { VendorRequest } from '../models/VendorRequest.js';
import { sendVerificationEmail, makeVerificationWindow } from '../utils/verification.js';
import { cascadeDeleteEvent } from './eventOfficeController.js';
import { sendMail } from '../services/mailer.js';

const isGuc = (email) => String(email || '').toLowerCase().endsWith('@guc.edu.eg');
const isStudentGuc = (email) => String(email || '').toLowerCase().endsWith('@student.guc.edu.eg');

function validateAdminCreate(body) {
  const role = String(body.role || '').toLowerCase();
  const email = String(body.email || '').toLowerCase();

  if (!role) throw new Error('Role is required');
  if (!validator.isEmail(email)) throw new Error('Valid email required');

  switch (role) {
    case Roles.STUDENT:
      if (!isStudentGuc(email)) throw new Error('Student email must be @student.guc.edu.eg');
      if (!body.studentId) throw new Error('studentId is required');
      if (!body.firstName || !body.lastName) throw new Error('First & last name required');
      return { mustVerifyMail: true, verified: false };
    case Roles.STAFF:
    case Roles.PROFESSOR:
      if (!isGuc(email)) throw new Error(`${role} email must be @guc.edu.eg`);
      if (!body.staffId) throw new Error('staffId is required');
      if (!body.firstName || !body.lastName) throw new Error('First & last name required');
      return { mustVerifyMail: true, verified: false };
    case Roles.TA:
      if (!(isGuc(email) || isStudentGuc(email))) {
        throw new Error('TA email must be @guc.edu.eg or @student.guc.edu.eg');
      }
      if (!body.staffId) throw new Error('staffId is required');
      if (!body.firstName || !body.lastName) throw new Error('First & last name required');
      return { mustVerifyMail: true, verified: false };
    case Roles.VENDOR:
      if (!body.companyName) throw new Error('companyName is required');
      return { mustVerifyMail: false, verified: true };
    case Roles.EVENT_OFFICE:
    case Roles.ADMIN:
      if (!isGuc(email)) throw new Error('Email must end with @guc.edu.eg');
      return { mustVerifyMail: false, verified: true };
    default:
      throw new Error('Invalid role');
  }
}

// Users
export async function listUsers(req, res, next) {
  try {
    const users = await User.find().select('-password').lean();
    const stats = {
      total: users.length,
      blocked: users.filter(u => u.blocked).length,
      unverified: users.filter(u => !u.verified).length
    };
    res.json({ users, stats });
  } catch (e) { next(e); }
}

export async function createUserByAdmin(req, res, next) {
  try {
    const { role, email, password } = req.body;
    if (!password || String(password).length < 6) throw new Error('Password >= 6 chars');

    const flags = validateAdminCreate(req.body);
    const hashed = await bcrypt.hash(password, 10);

    const u = await User.create({
      ...req.body,
      email: String(email).toLowerCase(),
      password: hashed,
      role,
      ...flags
    });

    // Auto-send verification only for STUDENT
    if (String(role).toLowerCase() === Roles.STUDENT) {
      const { token, expires } = makeVerificationWindow();
      u.emailVerificationToken = token;
      u.emailVerificationExpires = expires;
      await u.save();
      await sendVerificationEmail(u, token);
    }

    res.status(201).json({ id: u._id });
  } catch (e) {
    // Friendly duplicate-email handling for admin-created users as well
    if (e && (e.code === 11000 || (e.name === 'MongoServerError' && e.code === 11000))) {
      return res.status(409).json({ message: 'Account already created' });
    }
    next(e);
  }
}

export async function toggleBlock(req, res, next) {
  try {
    if (String(req.user.id) === String(req.params.id)) throw new Error('Cannot block/unblock yourself');
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ message: 'Not found' });
    u.blocked = !u.blocked;
    await u.save();
    res.json({ blocked: u.blocked });
  } catch (e) { next(e); }
}

export async function toggleVerify(req, res, next) {
  try {
    if (String(req.user.id) === String(req.params.id)) throw new Error('Cannot verify/unverify yourself');
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ message: 'Not found' });
    // If currently unverified and admin is trying to verify, instead of flipping
    // to `verified = true` immediately, require the user to click a verification
    // link. This mirrors the `changeRole` flow: create a token, mark user as
    // mustVerifyMail, clear verified, and send the verification email.
    if (!u.verified) {
      const { token, expires } = makeVerificationWindow();
      u.emailVerificationToken = token;
      u.emailVerificationExpires = expires;
      u.mustVerifyMail = true;
      u.verified = false; // ensure not marked verified until they click link
      await u.save();
      try {
        // Use reason 'role-change' so the email subject/body emphasize role
        await sendVerificationEmail(u, token, { reason: 'role-change' });
      } catch (e) {
        // swallow mail errors; verification token is stored regardless
      }
      return res.json({ emailed: true });
    }

    // If user is currently verified, toggling will unverify them.
    u.verified = false;
    u.mustVerifyMail = true;
    await u.save();
    res.json({ verified: false });
  } catch (e) { next(e); }
}

export async function resendVerification(req, res, next) {
  try {
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ message: 'Not found' });

    if (![Roles.STUDENT, Roles.STAFF, Roles.TA, Roles.PROFESSOR].includes(u.role)) {
      return res.json({ ok: true });
    }
    const { token, expires } = makeVerificationWindow();
    u.emailVerificationToken = token;
    u.emailVerificationExpires = expires;
    await u.save();
    await sendVerificationEmail(u, token);
    res.json({ ok: true });
  } catch (e) { next(e); }
}

export async function changeRole(req, res, next) {
  try {
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ message: 'Not found' });
    const { role } = req.body;
    if (![Roles.STAFF, Roles.TA, Roles.PROFESSOR].includes(role)) throw new Error('Target role must be staff/ta/professor');

    if ([Roles.ADMIN, Roles.EVENT_OFFICE, Roles.VENDOR].includes(u.role)) {
      throw new Error('Cannot change role of admin/EO/vendor here');
    }

    u.role = role;
    u.verified = false;
    u.mustVerifyMail = true;

    const { token, expires } = makeVerificationWindow();
    u.emailVerificationToken = token;
    u.emailVerificationExpires = expires;
    await u.save();
    await sendVerificationEmail(u, token);

    if (role !== Roles.PROFESSOR) {
      const myEvents = await Event.find({ type: 'workshop', creator: u._id });
      for (const ev of myEvents) await cascadeDeleteEvent(ev, { notify: true });
    }

    res.json({ ok: true });
  } catch (e) { next(e); }
}

export async function deleteUser(req, res, next) {
  try {
    if (String(req.user.id) === String(req.params.id)) throw new Error('Cannot delete yourself');
    const u = await User.findById(req.params.id);
    if (!u) return res.status(404).json({ message: 'Not found' });

    await Registration.deleteMany({ user: u._id });
    await VendorRequest.deleteMany({ vendor: u._id });
    const created = await Event.find({ creator: u._id });
    for (const ev of created) await cascadeDeleteEvent(ev, { notify: true });

    await u.deleteOne();
    res.json({ ok: true });
  } catch (e) { next(e); }
}

// Events
export async function forceDeleteEvent(req, res, next) {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Not found' });
    await cascadeDeleteEvent(ev, { notify: true });
    res.json({ ok: true });
  } catch (e) { next(e); }
}

// Admin Registrations
export async function listAllRegistrations(req, res, next) {
  try {
    const email = String(req.query.email || '').toLowerCase();
    const q = email ? { email } : {};
    const regs = await Registration.find(q)
      .populate('event')
      .populate('user', 'email role firstName lastName name')
      .lean();
    res.json({ total: regs.length, registrations: regs });
  } catch (e) { next(e); }
}

export async function deleteRegistrationAdmin(req, res, next) {
  try {
    const reg = await Registration.findById(req.params.id).populate('user').populate('event');
    if (!reg) return res.status(404).json({ message: 'Not found' });
    await reg.deleteOne();
    try {
      await sendMail(reg.user.email, 'Registration deleted',
        `<p>Your registration for <b>${reg.event?.title || 'an event'}</b> was deleted by admin.</p>`);
    } catch {}
    res.json({ ok: true });
  } catch (e) { next(e); }
}

/* NEW: Admin attendee count report with filtering and sorting */
export async function getAttendeeReport(req, res, next) {
  try {
    const { eventName, eventType, startDate, endDate, sortBy = 'count' } = req.query;

    // Build event query
    const eventQuery = {};
    if (eventName) eventQuery.title = new RegExp(String(eventName).trim(), 'i');
    if (eventType) eventQuery.type = String(eventType);
    if (startDate || endDate) {
      eventQuery.startAt = {};
      if (startDate) eventQuery.startAt.$gte = new Date(startDate);
      if (endDate) eventQuery.startAt.$lte = new Date(endDate);
    }

    // Fetch matching events
    const events = await Event.find(eventQuery).select('_id title type startAt').lean();
    const eventIds = events.map(e => e._id);

    if (eventIds.length === 0) {
      return res.json({ report: [], totalEvents: 0, totalAttendees: 0 });
    }

    // Aggregate registrations per event
    const registrations = await Registration.find({ event: { $in: eventIds } }).lean();

    const eventMap = {};
    events.forEach(e => {
      eventMap[String(e._id)] = { ...e, count: 0, registered: 0, external: 0, attended: 0 };
    });

    registrations.forEach(reg => {
      const key = String(reg.event);
      if (eventMap[key]) {
        eventMap[key].registered++;
        if (reg.isExternal) eventMap[key].external++;
        if (reg.attended) eventMap[key].attended++;
      }
    });

    let report = Object.values(eventMap).map(e => ({
      eventId: String(e._id),
      eventTitle: e.title,
      eventType: e.type,
      eventDate: e.startAt,
      registeredCount: e.registered,
      externalCount: e.external,
      internalCount: e.registered - e.external,
      attendedCount: e.attended
    }));

    // Apply sorting
    if (sortBy === 'count-desc') report.sort((a, b) => b.registeredCount - a.registeredCount);
    else if (sortBy === 'count-asc') report.sort((a, b) => a.registeredCount - b.registeredCount);
    else if (sortBy === 'date') report.sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

    const totalAttendees = report.reduce((sum, e) => sum + e.registeredCount, 0);

    res.json({
      report,
      totalEvents: report.length,
      totalAttendees,
      filters: { eventName, eventType, startDate, endDate }
    });
  } catch (e) { next(e); }
}

/* NEW: Admin sales report with filtering and sorting */
export async function getSalesReport(req, res, next) {
  try {
    const { eventName, eventType, startDate, endDate, sortBy = 'revenue-desc' } = req.query;

    // Build event query
    const eventQuery = {};
    if (eventName) eventQuery.title = new RegExp(String(eventName).trim(), 'i');
    if (eventType) eventQuery.type = String(eventType);
    if (startDate || endDate) {
      eventQuery.startAt = {};
      if (startDate) eventQuery.startAt.$gte = new Date(startDate);
      if (endDate) eventQuery.startAt.$lte = new Date(endDate);
    }

    // Fetch matching events
    const events = await Event.find(eventQuery).select('_id title type startAt').lean();
    const eventIds = events.map(e => e._id);

    if (eventIds.length === 0) {
      return res.json({ report: [], totalEvents: 0, totalRevenue: 0 });
    }

    // Fetch all paid registrations for these events
    const registrations = await Registration.find({
      event: { $in: eventIds },
      paid: true,
      amountPaid: { $gt: 0 }
    }).lean();

    const eventMap = {};
    events.forEach(e => {
      eventMap[String(e._id)] = { ...e, totalRevenue: 0, paidRegistrations: 0 };
    });

    registrations.forEach(reg => {
      const key = String(reg.event);
      if (eventMap[key]) {
        eventMap[key].totalRevenue += (reg.amountPaid || 0);
        eventMap[key].paidRegistrations++;
      }
    });

    let report = Object.values(eventMap)
      .filter(e => e.totalRevenue > 0) // Only include events with revenue
      .map(e => ({
        eventId: String(e._id),
        eventTitle: e.title,
        eventType: e.type,
        eventDate: e.startAt,
        totalRevenue: parseFloat(e.totalRevenue.toFixed(2)),
        paidRegistrations: e.paidRegistrations,
        averagePerRegistration: parseFloat((e.totalRevenue / e.paidRegistrations).toFixed(2))
      }));

    // Apply sorting
    if (sortBy === 'revenue-asc') report.sort((a, b) => a.totalRevenue - b.totalRevenue);
    else if (sortBy === 'revenue-desc') report.sort((a, b) => b.totalRevenue - a.totalRevenue);
    else if (sortBy === 'registrations') report.sort((a, b) => b.paidRegistrations - a.paidRegistrations);
    else if (sortBy === 'date') report.sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

    const totalRevenue = report.reduce((sum, e) => sum + e.totalRevenue, 0);

    res.json({
      report,
      totalEvents: report.length,
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      filters: { eventName, eventType, startDate, endDate }
    });
  } catch (e) { next(e); }
}
