import dayjs from 'dayjs';
import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import { Event } from '../models/Event.js';
import { VendorRequest } from '../models/VendorRequest.js';
import { WorkshopRequest } from '../models/WorkshopRequest.js';
import { Registration } from '../models/Registration.js';
import { User, Roles } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { sendMail } from '../services/mailer.js';
import XLSX from "xlsx"; // ← NEW IMPORT
import { generateQRCodeDataUrl, generateQRCodeBuffer, encodeVisitorQRData } from '../utils/qrcode.js';
import { getHistoricalMetrics, forecastEventCapacity, compareEventToBenchmark, forecastAllEventTypes } from '../services/demandForecasting.js';

export async function createEvent(req, res, next) {
  try {
    const {
      type, title, startAt, endAt, location, description, capacity, registrationDeadline,
      fullAgenda, faculty, professors, website, requiredBudget, fundingSource, extraResources, price,
      visibleToRoles, registerableRoles
    } = req.body;

    if (!['trip', 'bazaar', 'conference'].includes(type)) throw new Error('Invalid event type');

    // Ensure registerableRoles is a subset of visibleToRoles by implicitly including
    // any registerable role into visibleToRoles so registerable => visible.
    const regs = Array.isArray(registerableRoles) ? registerableRoles : [];
    const visibles = Array.isArray(visibleToRoles) ? visibleToRoles : [];
    const mergedVisible = Array.from(new Set([...visibles, ...regs]));

    const ev = await Event.create({
      type, title, startAt, endAt, location, description, capacity, registrationDeadline,
      fullAgenda, faculty, professors, website, requiredBudget, fundingSource, extraResources, price,
      visibleToRoles: mergedVisible.length ? mergedVisible : undefined,
      registerableRoles: regs.length ? regs : undefined,
      creator: req.user.id,
    });

    // Ensure explicit `price` field is set and keep a human-readable Price: line in description
    if (type === 'trip' && price != null) {
      ev.price = price;
      if (!((ev.description || '').match(/Price:\s*[0-9\.,]+/i))) {
        ev.description = `${ev.description || ''}\nPrice: ${price}`;
      }
      await ev.save();
    }

    // Send notifications to all relevant users
    try {
      const rolesNotification = [Roles.STUDENT, Roles.STAFF, Roles.TA, Roles.PROFESSOR, Roles.VENDOR];
      const users = await User.find({ role: { $in: rolesNotification } }).select('_id').lean();
      
      const notifications = users.map(user => ({
        message: `New event: ${ev.title} on ${dayjs(ev.startAt).format('YYYY-MM-DD HH:mm')}`,
        recipientUser: user._id,
        meta: { eventId: ev._id, eventType: ev.type, eventTitle: ev.title }
      }));
      
      if (notifications.length > 0) {
        await Notification.insertMany(notifications);
        console.log(`[createEvent] Created ${notifications.length} notifications for new event: ${ev.title}`);
      }
    } catch (notifErr) {
      console.error('[createEvent] Failed to send notifications:', notifErr.message);
      // Don't fail the request if notifications fail
    }

    res.status(201).json(ev);
  } catch (e) { next(e); }
}

export async function editEvent(req, res, next) {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Not found' });
    if (new Date(ev.startAt) <= new Date()) throw new Error('Only upcoming events can be edited');

    const before = ev.toObject();
    const allowed = [
      'title','startAt','endAt','location','description','capacity','registrationDeadline',
      'fullAgenda','faculty','professors','website','requiredBudget','fundingSource','extraResources','price',
      'visibleToRoles','registerableRoles'
    ];
    for (const k of allowed) if (k in req.body) ev[k] = req.body[k];

    // If registerableRoles were provided, ensure visibleToRoles includes them
    if (Array.isArray(ev.registerableRoles) && ev.registerableRoles.length > 0) {
      ev.visibleToRoles = Array.isArray(ev.visibleToRoles) ? Array.from(new Set([...(ev.visibleToRoles || []), ...ev.registerableRoles])) : Array.from(new Set([...ev.registerableRoles]));
    }
    // If price updated for a trip, also update the Price: line in description
    if (ev.type === 'trip' && ('price' in req.body)) {
      try {
        const newPriceLine = `Price: ${req.body.price}`;
        const desc = ev.description || '';
        if (desc.match(/Price:\s*[0-9\.,]+/i)) {
          ev.description = desc.replace(/Price:\s*[0-9\.,]+/i, newPriceLine);
        } else {
          ev.description = (desc ? desc + '\n' : '') + newPriceLine;
        }
      } catch (e) {
        // ignore description update errors
      }
    }
    await ev.save();

    if (ev.type === 'trip') {
      const regs = await Registration.find({ event: ev._id }).populate('user');
      for (const r of regs) {
        await sendMail(r.user.email, 'Trip updated',
          `<p>Your trip "<b>${ev.title}</b>" has updated details. Please check the new schedule.</p>`);
      }
    }

    if (ev.type === 'bazaar') {
      if (String(before.startAt) !== String(ev.startAt) || String(before.endAt) !== String(ev.endAt)) {
        const accepted = await VendorRequest.find({ kind: 'bazaar', bazaarEvent: ev._id, status: 'accepted' }).populate('vendor');
        for (const vr of accepted) {
          vr.status = 'rejected';
          vr.decisionNote = 'Dates changed—please re-apply';
          await vr.save();
          await sendMail(vr.vendor.email, 'Bazaar dates changed',
            `<p>Dates changed for "<b>${ev.title}</b>". Please re-apply.</p>`);
        }
      }
    }

    res.json(ev);
  } catch (e) { next(e); }
}

export async function deleteEventEO(req, res, next) {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Not found' });
    if (ev.type === 'trip' || ev.type === 'workshop') {
      const count = await Registration.countDocuments({ event: ev._id, status: 'registered' });
      if (count > 0) throw new Error('Cannot delete event with registrations');
    }
    await cascadeDeleteEvent(ev, { notify: true });
    res.json({ ok: true });
  } catch (e) { next(e); }
}

export async function decideWorkshop(req, res, next) {
  try {
    const wr = await WorkshopRequest.findById(req.params.id).populate('createdBy');
    if (!wr) return res.status(404).json({ message: 'Not found' });

    const { action, note } = req.body;
    if (action === 'suggest') {
      await sendMail(
        wr.createdBy.email,
        'Workshop edit suggestions',
        `<p>Suggested edits for "<b>${wr.title}</b>": ${note || 'Please update your workshop details.'}</p>`
      );
      try {
        await Notification.create({
          message: `Suggested edits for "${wr.title}": ${note || 'Please update your workshop details.'}`,
          recipientUser: wr.createdBy._id,
          meta: { workshopRequest: wr._id, action: 'suggest' }
        });
      } catch (e) { console.log('Notification create failed', e.message); }
      return res.json({ ok: true });
    }
    if (action === 'reject') {
      wr.status = 'rejected'; wr.statusNote = note; await wr.save();
      try{
        await sendMail(
        wr.createdBy.email,
        'Rejected request for workshop',
        `<p>rejected"<b>${wr.title}</b>": ${note || 'rejected'}</p>`
      );
      } catch (e) {console.log('Email send failed', e.message);}
      try {
        await Notification.create({
          message: `Your workshop "${wr.title}" was rejected${note? ': ' + note : ''}`,
          recipientUser: wr.createdBy._id,
          meta: { workshopRequest: wr._id, action: 'reject' }
        });
      } catch (e) { console.log('Notification create failed', e.message); }
      return res.json(wr);
      
    }
    if (action === 'accept') {
      wr.status = 'accepted'; wr.statusNote = note; await wr.save();
      try {
        await Notification.create({
          message: `Your workshop "${wr.title}" was accepted${note? ': ' + note : ''}`,
          recipientUser: wr.createdBy._id,
          meta: { workshopRequest: wr._id, action: 'accept' }
        });
      } catch (e) { console.log('Notification create failed', e.message); }
      const ev = await Event.create({
        type: 'workshop',
        creator: wr.createdBy._id,
        title: wr.title,
        location: wr.location,
        description: wr.shortDescription,
        fullAgenda: wr.fullAgenda,
        faculty: wr.faculty,
        professors: wr.professors,
        requiredBudget: wr.requiredBudget,
        fundingSource: wr.fundingSource,
        extraResources: wr.extraResources,
        capacity: wr.capacity,
        startAt: wr.startAt,
        endAt: wr.endAt,
        registrationDeadline: wr.registrationDeadline,
      });
      return res.json({ ok: true, eventId: ev._id });
    }
    throw new Error('Invalid action');
  } catch (e) { next(e); }
}

/** EO/Admin helper used by Admin controller too */
export async function cascadeDeleteEvent(ev, { notify }) {
  if (ev.type === 'workshop') {
    const regs = await Registration.find({ event: ev._id }).populate('user');
    await Registration.deleteMany({ event: ev._id });
    if (notify) for (const r of regs) await sendMail(r.user.email, 'Workshop deleted', `<p>Workshop "<b>${ev.title}</b>" was deleted.</p>`);
  }
  if (ev.type === 'trip') {
    const regs = await Registration.find({ event: ev._id }).populate('user');
    await Registration.deleteMany({ event: ev._id });
    if (notify) for (const r of regs) await sendMail(r.user.email, 'Trip deleted', `<p>Trip "<b>${ev.title}</b>" was deleted.</p>`);
  }
  if (ev.type === 'bazaar') {
    const reqs = await VendorRequest.find({ kind: 'bazaar', bazaarEvent: ev._id }).populate('vendor');
    await VendorRequest.deleteMany({ kind: 'bazaar', bazaarEvent: ev._id });
    if (notify) for (const vr of reqs) await sendMail(vr.vendor.email, 'Bazaar "<b>${ev.title}</b>" was deleted.</p>');
  }
  if (ev.type === 'platform') {
    const req = await VendorRequest.findOne({ kind: 'platform', _id: ev.vendorRequestRef }).populate('vendor');
    if (req) {
      await VendorRequest.deleteOne({ _id: req._id });
      if (notify && req.vendor) await sendMail(req.vendor.email, 'Platform booth deleted', `<p>Your platform booth was deleted.</p>`);
    }
  }
  await ev.deleteOne();
}

/* NEW: EO — list full workshop queue */
export async function listWorkshopQueue(_req, res, next) {
  try {
    const items = await WorkshopRequest.find({})
      .populate('createdBy', 'email firstName lastName role')
      .sort({ createdAt: -1 })
      .lean();

    const shaped = items.map(w => ({
      id: String(w._id),
      title: w.title,
      location: w.location,
      startAt: w.startAt,
      endAt: w.endAt,
      registrationDeadline: w.registrationDeadline,
      faculty: w.faculty,
      professors: w.professors || [],
      status: w.status,
      statusNote: w.statusNote || null,
      createdBy: w.createdBy
        ? { id: String(w.createdBy._id), email: w.createdBy.email, firstName: w.createdBy.firstName, lastName: w.createdBy.lastName }
        : null,
      createdAt: w.createdAt,
    }));

    res.json({
      pending: shaped.filter(x => x.status === 'pending'),
      accepted: shaped.filter(x => x.status === 'accepted'),
      rejected: shaped.filter(x => x.status === 'rejected'),
      all: shaped,
    });
  } catch (e) { next(e); }
}

/* NEW: Requirement 6 — EO exports registrants to .xlsx */
export async function exportEventRegistrations(req, res, next) {
  try {
    const { eventId } = req.params;
    const ev = await Event.findById(eventId);
    if (!ev) return res.status(404).json({ message: "Event not found" });
    if (ev.type === "conference") return res.status(400).json({ message: "Cannot export conference registrations" });

    const regs = await Registration.find({ event: ev._id }).populate("user", "firstName lastName email");

    const wsData = [["First Name", "Last Name", "Email"]];
    for (const r of regs) {
      wsData.push([r.user.firstName, r.user.lastName, r.user.email]);
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, "Registrations");

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", `attachment; filename="${ev.title}_registrations.xlsx"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buf);
  } catch (e) {
    next(e);
  }
}

/**
 * GET /eo/events/attendance-report
 * Query params: name (partial match), type, from (ISO), to (ISO)
 * Returns per-event aggregation: totalRegistrations, totalAttended
 */
export async function getAttendanceReport(req, res, next) {
  try {
    const { name, type, from, to } = req.query;

    // Build match conditions for event fields after lookup
    const matchConditions = {};
    if (name) matchConditions['event.title'] = { $regex: name, $options: 'i' };
    if (type) matchConditions['event.type'] = type;
    if (from || to) {
      matchConditions['event.startAt'] = {};
      if (from) matchConditions['event.startAt'].$gte = new Date(from);
      if (to) matchConditions['event.startAt'].$lte = new Date(to);
    }

    const pipeline = [
      // join events
      { $lookup: { from: 'events', localField: 'event', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      // optionally filter by event fields
      ...(Object.keys(matchConditions).length ? [{ $match: matchConditions }] : []),
      // group by event
      { $group: {
        _id: '$event._id',
        title: { $first: '$event.title' },
        type: { $first: '$event.type' },
        startAt: { $first: '$event.startAt' },
        endAt: { $first: '$event.endAt' },
        totalRegistrations: { $sum: 1 },
        totalAttended: { $sum: { $cond: [ '$attended', 1, 0 ] } }
      }},
      { $sort: { startAt: -1 } }
    ];

    const results = await Registration.aggregate(pipeline);
    // shape output
    const shaped = results.map(r => ({
      eventId: String(r._id),
      title: r.title,
      type: r.type,
      startAt: r.startAt,
      endAt: r.endAt,
      totalRegistrations: r.totalRegistrations || 0,
      totalAttended: r.totalAttended || 0
    }));

    res.json({ data: shaped });
  } catch (e) { next(e); }
}

/**
 * GET /eo/events/:eventId/attendance-pdf
 * Generates a per-event attendance PDF that lists each registrant with
 * name, email, ID, status (registered/attended/no-show), and the total number
 * of historical no-shows for that person. No-shows are highlighted.
 */
export async function downloadAttendancePdf(req, res, next) {
  try {
    const { eventId } = req.params;
    const ev = await Event.findById(eventId).lean();
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    const regs = await Registration.find({ event: eventId })
      .populate('user', 'firstName lastName email studentId staffId role')
      .lean();

    // Build lookup keys to fetch historical no-show counts in a single aggregate
    const userIds = Array.from(new Set(regs.filter(r => r.user).map(r => String(r.user._id))));
    const externalEmails = Array.from(new Set(regs.filter(r => !r.user && r.email).map(r => r.email)));

    let noShowMap = {};
    const orConditions = [];
    if (userIds.length) orConditions.push({ user: { $in: userIds.map(id => new mongoose.Types.ObjectId(id)) } });
    if (externalEmails.length) orConditions.push({ user: null, email: { $in: externalEmails } });

    if (orConditions.length) {
      const agg = await Registration.aggregate([
        { $match: { $or: orConditions, status: 'registered', attended: { $ne: true } } },
        { $group: { _id: { user: '$user', email: '$email' }, count: { $sum: 1 } } }
      ]);

      noShowMap = agg.reduce((acc, row) => {
        const key = row._id.user ? `user:${row._id.user.toString()}` : `email:${row._id.email}`;
        acc[key] = row.count;
        return acc;
      }, {});
    }

    // Prepare PDF response
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const safeTitle = (ev.title || 'event').replace(/[^a-z0-9_-]/gi, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}_attendance.pdf"`);
    doc.pipe(res);

    // Header
    doc.fontSize(16).fillColor('#000').text(ev.title || 'Event', { align: 'left' });
    doc.moveDown(0.6);
    doc.fontSize(11).fillColor('#333');
    doc.text(`Type: ${ev.type || '—'}`);
    doc.moveDown(0.15);
    if (ev.startAt) doc.text(`Starts: ${new Date(ev.startAt).toLocaleString()}`);
    doc.moveDown(0.15);
    if (ev.endAt) doc.text(`Ends: ${new Date(ev.endAt).toLocaleString()}`);

    const totalAttended = regs.filter(r => r.attended).length;
    const totalNoShows = regs.filter(r => !r.attended && r.status === 'registered').length;
    doc.moveDown(0.6);
    doc.text(`Registrations: ${regs.length}`);
    doc.moveDown(0.15);
    doc.text(`Attended: ${totalAttended}`);
    doc.moveDown(0.15);
    doc.text(`No-shows: ${totalNoShows}`);
    doc.moveDown(1.2);

    // Table columns - sized to fit portrait page
    const cols = [
      { label: 'Name', width: 95 },
      { label: 'Email', width: 135 },
      { label: 'ID', width: 60 },
      { label: 'Status', width: 85 },
      { label: 'No-show Count', width: 45 }
    ];

    const startX = doc.page.margins.left;
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colGap = 8;
    const totalColWidth = cols.reduce((acc, col) => acc + col.width, 0) + (cols.length - 1) * colGap;
    
    // Scale columns to fit page width
    const scale = totalColWidth > pageWidth ? (pageWidth - 10) / totalColWidth : 1;
    const scaledCols = cols.map(col => ({ ...col, width: Math.floor(col.width * scale) }));

    let y = doc.y;

    // Draw header
    doc.fontSize(9).fillColor('#000').font('Helvetica-Bold');
    let hx = startX;
    scaledCols.forEach(col => {
      doc.text(col.label, hx, y, { width: col.width, align: 'left' });
      hx += col.width + colGap;
    });
    y += 16;
    doc.font('Helvetica');

    const rowHeight = 20;
    const drawHeader = () => {
      doc.fontSize(9).fillColor('#000').font('Helvetica-Bold');
      let hx = startX;
      scaledCols.forEach(col => {
        doc.text(col.label, hx, y, { width: col.width, align: 'left' });
        hx += col.width + colGap;
      });
      y += 16;
      doc.font('Helvetica');
    };

    const ensureSpace = () => {
      if (y > doc.page.height - doc.page.margins.bottom - rowHeight - 5) {
        doc.addPage();
        y = doc.page.margins.top;
        drawHeader();
      }
    };

    const drawRow = (row) => {
      ensureSpace();

      // Draw background FIRST without covering text, then text on top
      const bgWidth = scaledCols.reduce((acc, col) => acc + col.width + colGap, 0) - colGap;
      if (row.isNoShow) {
        doc.save();
        doc.fillColor('#ffe6e0').fillOpacity(0.6);
        doc.rect(startX, y - 1, bgWidth, rowHeight).fill();
        doc.fillOpacity(1);
        doc.restore();
      }

      const color = row.isNoShow ? '#d32f2f' : '#000';
      let x = startX;
      doc.fontSize(8).fillColor(color);
      
      // Truncate text that's too long
      const truncate = (text, width) => {
        if (!text) return '—';
        const maxChars = Math.max(3, Math.floor(width / 2.9));
        return text.length > maxChars ? text.substring(0, maxChars - 1) + '..' : text;
      };

      doc.text(truncate(row.name, scaledCols[0].width), x, y + 2, { width: scaledCols[0].width, height: rowHeight - 4 });
      x += scaledCols[0].width + colGap;
      doc.text(truncate(row.email, scaledCols[1].width), x, y + 2, { width: scaledCols[1].width, height: rowHeight - 4 });
      x += scaledCols[1].width + colGap;
      doc.text(truncate(row.idValue, scaledCols[2].width), x, y + 2, { width: scaledCols[2].width, height: rowHeight - 4 });
      x += scaledCols[2].width + colGap;
      doc.text(truncate(row.statusLabel, scaledCols[3].width), x, y + 2, { width: scaledCols[3].width, height: rowHeight - 4 });
      x += scaledCols[3].width + colGap;
      doc.text(String(row.noShowCount ?? 0), x, y + 2, { width: scaledCols[4].width, align: 'center', height: rowHeight - 4 });

      y += rowHeight;
    };

    const rows = regs.map(reg => {
      const fullName = `${reg.user?.firstName || ''} ${reg.user?.lastName || ''}`.trim() || reg.name || '—';
      const email = reg.user?.email || reg.email || '—';
      const idValue = reg.user?.studentId || reg.user?.staffId || reg.idNumber || reg.visitorIdNumber || String(reg._id);
      const key = reg.user ? `user:${reg.user._id}` : `email:${reg.email}`;
      const noShowCount = noShowMap[key] || 0;
      const isNoShow = !reg.attended && reg.status === 'registered';
      const statusLabel = reg.attended
        ? 'Attended'
        : isNoShow
          ? 'No Show'
          : reg.status === 'waitlisted'
            ? 'Waitlisted'
            : 'Cancelled';

      return { name: fullName, email, idValue, statusLabel, noShowCount, isNoShow };
    }).sort((a, b) => a.name.localeCompare(b.name));

    if (rows.length === 0) {
      doc.fontSize(11).fillColor('#666').text('No registrations for this event.');
    } else {
      rows.forEach(drawRow);
    }

    doc.end();
  } catch (e) { next(e); }
}

/**
 * GET /eo/events/sales-report
 * Query params: name (partial match), type, from (ISO), to (ISO), sort (revenue_asc|revenue_desc)
 * Returns per-event sales aggregation: totalPayments, totalRefunds, netRevenue
 */
export async function getSalesReport(req, res, next) {
  try {
    const { name, type, from, to, sort } = req.query;

    const matchConditions = {};
    if (name) matchConditions['event.title'] = { $regex: name, $options: 'i' };
    if (type) matchConditions['event.type'] = type;
    if (from || to) {
      matchConditions['event.startAt'] = {};
      if (from) matchConditions['event.startAt'].$gte = new Date(from);
      if (to) matchConditions['event.startAt'].$lte = new Date(to);
    }

    const pipeline = [
      // join events
      { $lookup: { from: 'events', localField: 'event', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      // optionally filter by event fields
      ...(Object.keys(matchConditions).length ? [{ $match: matchConditions }] : []),
      // only consider paid registrations (paid=true) or include all and sum amountPaid
      { $group: {
        _id: '$event._id',
        title: { $first: '$event.title' },
        type: { $first: '$event.type' },
        startAt: { $first: '$event.startAt' },
        endAt: { $first: '$event.endAt' },
        totalPayments: { $sum: '$amountPaid' },
        totalRefunds: { $sum: '$refundAmount' },
        paidCount: { $sum: { $cond: [ '$paid', 1, 0 ] } },
        registrants: { $sum: 1 }
      } },
      // compute netRevenue
      { $addFields: { netRevenue: { $subtract: [ '$totalPayments', '$totalRefunds' ] } } },
    ];

    // apply sorting
    if (sort === 'revenue_asc') pipeline.push({ $sort: { netRevenue: 1 } });
    else if (sort === 'revenue_desc') pipeline.push({ $sort: { netRevenue: -1 } });
    else pipeline.push({ $sort: { startAt: -1 } });

    const results = await Registration.aggregate(pipeline);

    const shaped = results.map(r => ({
      eventId: String(r._id),
      title: r.title,
      type: r.type,
      startAt: r.startAt,
      endAt: r.endAt,
      totalPayments: r.totalPayments || 0,
      totalRefunds: r.totalRefunds || 0,
      netRevenue: r.netRevenue || 0,
      paidCount: r.paidCount || 0,
      registrants: r.registrants || 0
    }));

    res.json({ data: shaped });
     } catch (e) { next(e); }
}
/* NEW: EO — register external visitors (no user account needed) */
export async function registerExternalVisitor(req, res, next) {
  try {
    const { eventId } = req.params;
    const { name, email, visitorPhone, visitorIdNumber } = req.body;

    if (!name || !email) throw new Error('Name and email are required');

    const ev = await Event.findById(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    const exists = await Registration.findOne({ event: eventId, email, isExternal: true });
    if (exists) return res.json({ ok: true, id: exists._id, message: 'Already registered' });

    const reg = await Registration.create({
      event: eventId,
      user: null,
      name,
      email: email.toLowerCase().trim(),
      isExternal: true,
      visitorPhone,
      visitorIdNumber,
      paid: true, // external visitors don't require payment
      amountPaid: 0
    });

    console.log('[registerExternalVisitor] created registration id=', String(reg._id), 'for event=', String(eventId));

    res.status(201).json({ ok: true, id: reg._id });
  } catch (e) { next(e); }
}

/* NEW: EO — generate and download QR codes for external visitors of an event */
export async function generateExternalVisitorQRCodes(req, res, next) {
  try {
    const { eventId } = req.params;
    const { format = 'json' } = req.query; // 'json' returns data URLs, 'pdf' returns PDF

    const ev = await Event.findById(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    // Fetch all external visitor registrations for this event
    const externalRegs = await Registration.find({ event: eventId, isExternal: true }).lean();

    if (externalRegs.length === 0) {
      return res.status(400).json({ message: 'No external visitors registered for this event' });
    }

    // Generate QR codes for each external visitor
    const qrCodes = [];
    for (const reg of externalRegs) {
      const qrData = encodeVisitorQRData(String(reg._id), reg.name, String(ev._id));
      const qrDataUrl = await generateQRCodeDataUrl(qrData);
      qrCodes.push({
        visitorId: String(reg._id),
        visitorName: reg.name,
        visitorEmail: reg.email,
        qrData,
        qrDataUrl
      });
    }

    // Return format
    if (format === 'pdf') {
      // For now, return JSON with data URLs (client can use a PDF library to generate)
      // In production, could use a library like `pdfkit` to generate PDF directly
      return res.json({
        eventId: String(ev._id),
        eventTitle: ev.title,
        totalVisitors: qrCodes.length,
        visitors: qrCodes
      });
    }

    res.json({
      eventId: String(ev._id),
      eventTitle: ev.title,
      totalVisitors: qrCodes.length,
      visitors: qrCodes
    });
  } catch (e) { next(e); }
}

/* NEW: EO — email QR codes to external visitors */
export async function demandHeatmap(_req, res, next) {
  try {
    const regAgg = await Registration.aggregate([
      {
        $group: {
          _id: '$event',
          registered: {
            $sum: {
              $cond: [{ $eq: ['$status', 'registered'] }, 1, 0]
            }
          },
          waitlisted: {
            $sum: {
              $cond: [{ $eq: ['$status', 'waitlisted'] }, 1, 0]
            }
          }
        }
      }
    ]);

    const eventIds = regAgg.map(r => r._id).filter(Boolean);
    const events = await Event.find({ _id: { $in: eventIds } }).lean();

    const vendorAgg = await VendorRequest.aggregate([
      { $match: { bazaarEvent: { $in: eventIds }, kind: 'bazaar' } },
      { $group: { _id: '$bazaarEvent', vendorInterest: { $sum: 1 } } }
    ]);
    const vendorMap = new Map(vendorAgg.map(v => [String(v._id), v.vendorInterest]));

    const shaped = regAgg.map(r => {
      const ev = events.find(e => String(e._id) === String(r._id));
      if (!ev) return null;
      const capacity = ev.capacity || 0;
      const registered = r.registered || 0;
      const waitlisted = r.waitlisted || 0;
      const utilization = capacity > 0 ? registered / capacity : null;
      const demandScore = capacity > 0 ? (registered + waitlisted) / capacity : (registered + waitlisted);
      const vendorInterest = vendorMap.get(String(ev._id)) || 0;
      return {
        eventId: String(ev._id),
        title: ev.title,
        type: ev.type,
        startAt: ev.startAt,
        capacity,
        registered,
        waitlisted,
        utilization,
        demandScore,
        vendorInterest
      };
    }).filter(Boolean);

    const sorted = shaped.sort((a, b) => {
      if (b.waitlisted !== a.waitlisted) return b.waitlisted - a.waitlisted;
      if (b.demandScore !== a.demandScore) return b.demandScore - a.demandScore;
      return b.registered - a.registered;
    });

    res.json({ data: sorted });
  } catch (e) { next(e); }
}

export async function emailExternalVisitorQRCodes(req, res, next) {
  try {
    const { eventId } = req.params;

    const ev = await Event.findById(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    const externalRegs = await Registration.find({ event: eventId, isExternal: true }).lean();

    if (externalRegs.length === 0) {
      return res.status(400).json({ message: 'No external visitors registered for this event' });
    }

    let emailCount = 0;
    for (const reg of externalRegs) {
      try {
        const qrData = encodeVisitorQRData(String(reg._id), reg.name, String(ev._id));
        const qrDataUrl = await generateQRCodeDataUrl(qrData);

        await sendMail(
          reg.email,
          `Your QR Code for ${ev.title}`,
          `<p>Hello ${reg.name},</p><p>Your QR code for <b>${ev.title}</b> is below:</p><img src="${qrDataUrl}" alt="QR Code" style="width:300px;height:300px;"/><p>Please present this QR code at the event entrance.</p>`
        );
        emailCount++;
      } catch (emailErr) {
        console.error('[emailExternalVisitorQRCodes] failed to send to', reg.email, emailErr.message);
      }
    }

    res.json({ ok: true, emailsSent: emailCount, totalVisitors: externalRegs.length });
  } catch (e) { next(e); }
}

export async function forecastDemand(req, res, next) {
  try {
    const { eventType } = req.query; // Optional: filter by event type
    
    if (eventType) {
      // Forecast for a specific event type
      const metrics = await getHistoricalMetrics(eventType);
      return res.json({ forecast: metrics });
    }

    // Forecast for all event types
    const allForecasts = await forecastAllEventTypes();
    res.json(allForecasts);
  } catch (e) { next(e); }
}

export async function forecastEventCapacityRoute(req, res, next) {
  try {
    const { eventType, proposedCapacity } = req.body;
    
    if (!eventType || proposedCapacity == null) {
      return res.status(400).json({ message: 'eventType and proposedCapacity required' });
    }

    const forecast = await forecastEventCapacity(eventType, proposedCapacity);
    res.json(forecast);
  } catch (e) { next(e); }
}

export async function compareToBenchmark(req, res, next) {
  try {
    const { eventId } = req.params;
    
    if (!eventId) {
      return res.status(400).json({ message: 'eventId required' });
    }

    const comparison = await compareEventToBenchmark(eventId);
    if (comparison.error) {
      return res.status(404).json(comparison);
    }

    res.json(comparison);
  } catch (e) { next(e); }
}
