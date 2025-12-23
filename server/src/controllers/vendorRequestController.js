import dayjs from 'dayjs';
import { VendorRequest } from '../models/VendorRequest.js';
import { Event } from '../models/Event.js';
import { User, Roles } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { sendMail } from '../services/mailer.js';
import { Registration } from '../models/Registration.js';
import { Poll } from '../models/Poll.js';
import { createPollIfConflict } from './pollController.js';
import { generateQRCodeDataUrl, encodeVisitorQRData } from '../utils/qrcode.js';

const BLOCKED_CELLS = (process.env.PLATFORM_BLOCKED_CELLS || '')
  .split(',').map(s => s.trim()).filter(Boolean);

function windowFor(startAt, durationWeeks) {
  const start = dayjs(startAt);
  const end = start.add(durationWeeks, 'week');
  return { start: start.toDate(), end: end.toDate() };
}

async function overlapsAccepted(cellIds, startAt, durationWeeks) {
  const { start, end } = windowFor(startAt, durationWeeks);
  const evs = await Event.find({
    type: 'platform',
    locationCells: { $in: cellIds },
    startAt: { $lt: end },
    endAt: { $gt: start },
  }).select('_id');
  return evs.length > 0;
}

// // Cancel a vendor request (soft delete)
// export async function cancelVendorRequest(req, res, next) {
//   try {
//     const { id } = req.params;
//     const vr = await VendorRequest.findById(id);
//     if (!vr) return res.status(404).json({ message: 'Not found' });

//     // Only the vendor who created it can cancel
//     if (String(vr.vendor) !== String(req.user.id)) 
//       return res.status(403).json({ message: 'Not your request' });

//     // Mark as canceled
//     vr.canceled = true;
//     await vr.save();

//     res.json({ ok: true, message: 'Request canceled' });
//   } catch (e) {
//     next(e);
//   }
// }


// vendor can't overlap their own accepted booth
async function vendorHasOverlappingPlatform(vendorId, startAt, durationWeeks) {
  const { start, end } = windowFor(startAt, durationWeeks);
  const acceptedReqs = await VendorRequest.find({
    kind: 'platform', vendor: vendorId, status: 'accepted',
  }).select('_id');
  if (!acceptedReqs.length) return false;
  const acceptedEvents = await Event.find({
    type: 'platform',
    vendorRequestRef: { $in: acceptedReqs.map(r => r._id) },
    startAt: { $lt: end },
    endAt: { $gt: start },
  }).select('_id');
  return acceptedEvents.length > 0;
}

/* -------------------- Bazaar -------------------- */
export async function createBazaarRequest(req, res, next) {
  try {
    // NEW: always try to use signed-in vendor's company name
    let companyName = req.user?.companyName || "";
    if (!companyName) {
      const me = await User.findById(req.user.id).select('companyName').lean();
      companyName = me?.companyName || "";
    }

    const { bazaarEvent, people, boothSize } = req.body;

    if (!companyName) throw new Error('companyName required');
    if (!bazaarEvent) throw new Error('bazaarEvent required');

    const active = await VendorRequest.findOne({
      kind: 'bazaar', vendor: req.user.id, bazaarEvent,
      status: { $in: ['pending', 'accepted'] },
    });
    if (active) throw new Error('You already have an active request for this bazaar');

    const attendees = Array.isArray(people) ? people.filter(p => p?.email).slice(0, 5) : [];
    if (attendees.length < 1) throw new Error('At least one attendee is required');
    if (!['2x2', '4x4'].includes(boothSize)) throw new Error('Invalid boothSize (2x2 | 4x4)');

    const vr = await VendorRequest.create({
      kind: 'bazaar',
      vendor: req.user.id,
      companyName,
      bazaarEvent,
      boothSize,
      people: attendees,
    });

    // Notify Events Office and Admin users about the new pending bazaar request
    try {
      const targets = await User.find({ role: { $in: [Roles.EVENTS_OFFICE, Roles.ADMIN] }, blocked: { $ne: true } }).select('_id').lean();
      if (targets && targets.length) {
        const vendorName = companyName || req.user.email || 'Vendor';
        const message = `New vendor request (${vr.kind}) from ${vendorName} — pending review.`;
        const notes = targets.map(u => ({ message, recipientUser: u._id, meta: { vendorRequestId: vr._id, kind: vr.kind } }));
        await Notification.insertMany(notes);
      }
    } catch (ntfErr) {
      console.error('Failed to create vendor-request notifications:', ntfErr && ntfErr.message ? ntfErr.message : ntfErr);
    }

    res.status(201).json(vr);
  } catch (e) { next(e); }
}

/* -------------------- Platform -------------------- */
export async function createPlatformRequest(req, res, next) {
  try {
    // NEW: always try to use signed-in vendor's company name
    let companyName = req.user?.companyName || "";
    if (!companyName) {
      const me = await User.findById(req.user.id).select('companyName').lean();
      companyName = me?.companyName || "";
    }

    const { locationCells = [], durationWeeks, startAt, boothSize, people } = req.body;

    if (!companyName) throw new Error('companyName required');

    if (!['2x2', '4x4'].includes(boothSize)) throw new Error('Invalid boothSize (2x2 | 4x4)');
    if (!Array.isArray(locationCells) || locationCells.length === 0) throw new Error('Select grid cells');
    if (locationCells.some(c => BLOCKED_CELLS.includes(c))) throw new Error('Chosen cells include blocked area');
    if (![1, 2, 3, 4].includes(Number(durationWeeks))) throw new Error('durationWeeks must be 1-4');
    if (!startAt) throw new Error('startAt required');

    if (await vendorHasOverlappingPlatform(req.user.id, startAt, durationWeeks))
      throw new Error('You already have an active platform booth during this time');

    if (await overlapsAccepted(locationCells, startAt, durationWeeks))
      throw new Error('Overlaps with accepted platform booths');

    const attendees = Array.isArray(people) ? people.filter(p => p?.email).slice(0, 5) : [];
    if (attendees.length < 1) throw new Error('At least one attendee is required');

    const vr = await VendorRequest.create({
      kind: 'platform',
      vendor: req.user.id,
      companyName,
      locationCells,
      durationWeeks,
      startAt,
      boothSize,
      people: attendees,
      // canceled: { type: Boolean, default: false },
    });

    console.log('✅ Created vendor request:', vr._id);

    // Notify Events Office and Admin users about the new pending platform request
    try {
      const targets = await User.find({ role: { $in: [Roles.EVENTS_OFFICE, Roles.ADMIN] }, blocked: { $ne: true } }).select('_id').lean();
      if (targets && targets.length) {
        const vendorName = companyName || req.user.email || 'Vendor';
        const message = `New vendor request (${vr.kind}) from ${vendorName} — pending review.`;
        const notes = targets.map(u => ({ message, recipientUser: u._id, meta: { vendorRequestId: vr._id, kind: vr.kind } }));
        await Notification.insertMany(notes);
      }
    } catch (ntfErr) {
      console.error('Failed to create vendor-request notifications:', ntfErr && ntfErr.message ? ntfErr.message : ntfErr);
    }

    // NEW: Auto-create poll if conflict detected
    const poll = await createPollIfConflict(vr._id, locationCells, startAt, durationWeeks);
    
    if (poll) {
      console.log('✅ Poll created:', poll._id, 'with vendors:', poll.vendorRequests);
      return res.status(201).json({
        vendorRequest: vr,
        poll: poll,
        message: 'Request submitted. A poll has been created with competing vendors.'
      });
    }

    console.log('ℹ️ No conflicts found, request is pending admin decision');
    res.status(201).json(vr);
  } catch (e) { next(e); }
}

// Admin/EO decide, respondToSuggestion, platformOccupancy, listAllVendorRequests remain unchanged…
export async function decideVendorRequest(req, res, next) {
  try {
    const { id } = req.params;
    const { action, note, suggestStartAt, suggestDurationWeeks } = req.body;
    const vr = await VendorRequest.findById(id).populate('bazaarEvent').populate('vendor');
    if (!vr) return res.status(404).json({ message: 'Not found' });

    if (action === 'suggest') {
      vr.lastSuggestedStartAt = suggestStartAt || null;
      vr.lastSuggestedDurationWeeks = suggestDurationWeeks || null;
      vr.vendorSuggestionResponse = null;
      await vr.save();

      if (vr.vendor?.email) {
        await sendMail(
          vr.vendor.email,
          'Platform window suggestion',
          `<p>Suggested window for <b>${vr.companyName}</b>: <b>${suggestStartAt || 'TBD'}</b> for <b>${suggestDurationWeeks || '?'}</b> week(s).</p>`
        );
      }
      return res.json(vr);
    }

    if (vr.status !== 'pending' && action !== 'suggest') return res.json(vr);

    if (action === 'reject') {
      vr.status = 'rejected';
      vr.decidedBy = req.user.id;
      vr.decisionAt = new Date();
      vr.decisionNote = note || 'Rejected';
      await vr.save();

      if (vr.vendor?.email) {
        await sendMail(vr.vendor.email, `Vendor request rejected`,
          `<p>Your ${vr.kind} request for <b>${vr.companyName}</b> was rejected.</p><p>Reason: ${vr.decisionNote}</p>`);
      }
      return res.json(vr);
    }

    if (action === 'accept') {
      if (vr.kind === 'platform') {
        const finalStart = vr.lastSuggestedStartAt || vr.startAt;
        const finalWeeks = vr.lastSuggestedDurationWeeks || vr.durationWeeks;

        if (await vendorHasOverlappingPlatform(vr.vendor, finalStart, finalWeeks))
          throw new Error('Vendor has another platform booth during that time');
        if (await overlapsAccepted(vr.locationCells, finalStart, finalWeeks))
          throw new Error('Overlaps with accepted platform booths');

        const start = dayjs(finalStart).toDate();
        const end = dayjs(finalStart).add(finalWeeks, 'week').toDate();

        await Event.create({
          type: 'platform',
          title: `Platform Booth — ${vr.companyName}`,
          startAt: start,
          endAt: end,
          location: 'Platform',
          creator: req.user.id,
          vendorRequestRef: vr._id,
          locationCells: vr.locationCells,
          boothSize: vr.boothSize,
          description: `Booth for ${vr.companyName}`,
        });
      }

      vr.status = 'accepted';
      vr.decidedBy = req.user.id;
      vr.decisionAt = new Date();
      vr.decisionNote = note || 'Accepted';
      await vr.save();

      if (vr.vendor?.email) {
        await sendMail(vr.vendor.email, `Vendor request accepted`,
          `<p>Your ${vr.kind} request for <b>${vr.companyName}</b> has been accepted.</p>`);
      }
      return res.json(vr);
    }

    throw new Error('Invalid action');
  } catch (e) { next(e); }
}

export async function respondToSuggestion(req, res, next) {
  try {
    const { id } = req.params;
    const { action } = req.body || {};
    const vr = await VendorRequest.findById(id);
    if (!vr) return res.status(404).json({ message: 'Not found' });
    if (String(vr.vendor) !== String(req.user.id)) throw new Error('Not your request');
    if (!vr.lastSuggestedStartAt || !vr.lastSuggestedDurationWeeks) throw new Error('No suggestion to respond to');

    if (action === 'accept') vr.vendorSuggestionResponse = 'accepted';
    else if (action === 'reject') vr.vendorSuggestionResponse = 'rejected';
    else throw new Error('Invalid action');

    await vr.save();
    res.json({ ok: true, status: vr.vendorSuggestionResponse });
  } catch (e) { next(e); }
}

export async function cancelVendorRequest(req, res, next) {
  try {
    const { id } = req.params;
    console.log('[cancelVendorRequest] Attempting to cancel request:', id, 'by user:', req.user.id);
    
    const vr = await VendorRequest.findById(id).populate('bazaarEvent vendor');
    console.log('[cancelVendorRequest] Found request:', !!vr, 'status:', vr?.status);
    
    if (!vr) return res.status(404).json({ message: 'Not found' });
    if (String(vr.vendor._id) !== String(req.user.id)) return res.status(403).json({ message: 'Not your request' });

    const wasPending = vr.status === 'pending' || vr.status === 'accepted';
    console.log('[cancelVendorRequest] Was pending/accepted:', wasPending, 'old status:', vr.status);
    
    vr.status = 'rejected';
    const saved = await vr.save();
    console.log('[cancelVendorRequest] Saved with new status:', saved.status);

    // Send email notification if it was a bazaar request
    if (vr.kind === 'bazaar' && wasPending && vr.vendor?.email) {
      const bazaarTitle = vr.bazaarEvent?.title || 'the bazaar';
      const html = `
        <h2>Bazaar Request Canceled</h2>
        <p>Hello ${vr.vendor.firstName || 'Vendor'},</p>
        <p>Your request to apply for booth at <strong>${bazaarTitle}</strong> has been canceled.</p>
        <p><strong>Company:</strong> ${vr.companyName}</p>
        <p><strong>Booth Size:</strong> ${vr.boothSize}</p>
        <p>If you wish to reapply, you can submit a new request at any time.</p>
        <p>Regards,<br/>CampusConnect Team</p>
      `;
      await sendMail(vr.vendor.email, `Bazaar Request Canceled: ${bazaarTitle}`, html);
    }

    res.json({ ok: true, message: 'Request canceled', status: saved.status });
  } catch (e) { 
    console.error('[cancelVendorRequest] Error:', e.message);
    next(e); 
  }
}

export async function platformOccupancy(req, res, next) {
  try {
    const from = req.query.from ? new Date(`${req.query.from}T00:00:00`) : new Date();
    const to = req.query.to ? new Date(`${req.query.to}T23:59:59`) : dayjs().add(6, 'month').toDate();
    const evs = await Event.find({
      type: 'platform',
      startAt: { $lt: to },
      endAt: { $gt: from },
    }).select('startAt endAt locationCells');

    const map = {};
    evs.forEach(e => {
      (e.locationCells || []).forEach(c => {
        map[c] = map[c] || [];
        map[c].push({ start: e.startAt, end: e.endAt });
      });
    });

    BLOCKED_CELLS.forEach(c => {
      map[c] = map[c] || [];
      map[c].push({ start: new Date('1970-01-01'), end: new Date('2999-01-01') });
    });

    res.json(map);
  } catch (e) { next(e); }
}

export async function listAllVendorRequests(req, res, next) {
  try {
    const reqs = await VendorRequest.find({})
      .populate('vendor', 'email companyName name')
      .populate('bazaarEvent', 'title startAt endAt registrationDeadline')
      .sort({ createdAt: -1 })
      .lean();

    // collect uploader ids across all requests to resolve names/emails
    const uploaderSet = new Set();
    reqs.forEach(r => {
      if (r.taxCardMeta?.uploadedBy) uploaderSet.add(String(r.taxCardMeta.uploadedBy));
      if (r.logoMeta?.uploadedBy) uploaderSet.add(String(r.logoMeta.uploadedBy));
      (r.people || []).forEach(p => { if (p.idDocMeta?.uploadedBy) uploaderSet.add(String(p.idDocMeta.uploadedBy)); });
    });
    const uploaders = uploaderSet.size ? await User.find({ _id: { $in: Array.from(uploaderSet) } }).select('firstName lastName name email').lean() : [];
    const uploaderMap = {};
    uploaders.forEach(u => uploaderMap[String(u._id)] = u);

    const shaped = reqs.map(r => ({
      id: String(r._id),
      kind: r.kind,
      status: r.status,
      companyName: r.companyName,
      vendor: r.vendor ? { id: String(r.vendor._id), email: r.vendor.email, companyName: r.vendor.companyName || r.companyName } : null,
      taxCardUrl: r.taxCardUrl || null,
      logoUrl: r.logoUrl || null,
      taxCardMeta: r.taxCardMeta ? { url: r.taxCardMeta.url || r.taxCardUrl || null, uploadedAt: r.taxCardMeta.uploadedAt || null, uploadedBy: r.taxCardMeta.uploadedBy ? (uploaderMap[String(r.taxCardMeta.uploadedBy)] ? { id: String(r.taxCardMeta.uploadedBy), name: uploaderMap[String(r.taxCardMeta.uploadedBy)].name || `${uploaderMap[String(r.taxCardMeta.uploadedBy)].firstName || ''} ${uploaderMap[String(r.taxCardMeta.uploadedBy)].lastName || ''}`.trim(), email: uploaderMap[String(r.taxCardMeta.uploadedBy)].email || null } : { id: String(r.taxCardMeta.uploadedBy) }) : null } : null,
      logoMeta: r.logoMeta ? { url: r.logoMeta.url || r.logoUrl || null, uploadedAt: r.logoMeta.uploadedAt || null, uploadedBy: r.logoMeta.uploadedBy ? (uploaderMap[String(r.logoMeta.uploadedBy)] ? { id: String(r.logoMeta.uploadedBy), name: uploaderMap[String(r.logoMeta.uploadedBy)].name || `${uploaderMap[String(r.logoMeta.uploadedBy)].firstName || ''} ${uploaderMap[String(r.logoMeta.uploadedBy)].lastName || ''}`.trim(), email: uploaderMap[String(r.logoMeta.uploadedBy)].email || null } : { id: String(r.logoMeta.uploadedBy) }) : null } : null,
      people: (r.people || []).map(p => ({ name: p.name, email: p.email, ID: p.ID, idDocUrl: p.idDocUrl || null, idDocMeta: p.idDocMeta ? { url: p.idDocMeta.url || p.idDocUrl || null, uploadedAt: p.idDocMeta.uploadedAt || null, uploadedBy: p.idDocMeta.uploadedBy ? (uploaderMap[String(p.idDocMeta.uploadedBy)] ? { id: String(p.idDocMeta.uploadedBy), name: uploaderMap[String(p.idDocMeta.uploadedBy)].name || `${uploaderMap[String(p.idDocMeta.uploadedBy)].firstName || ''} ${uploaderMap[String(p.idDocMeta.uploadedBy)].lastName || ''}`.trim(), email: uploaderMap[String(p.idDocMeta.uploadedBy)].email || null } : { id: String(p.idDocMeta.uploadedBy) }) : null } : null })),
      bazaar: r.kind === 'bazaar' && r.bazaarEvent ? {
        id: String(r.bazaarEvent._id),
        title: r.bazaarEvent.title,
        startAt: r.bazaarEvent.startAt,
        endAt: r.bazaarEvent.endAt,
        registrationDeadline: r.bazaarEvent.registrationDeadline,
      } : null,
      platform: r.kind === 'platform' ? {
        locationCells: r.locationCells || [],
        durationWeeks: r.durationWeeks || null,
        startAt: r.startAt || null,
        lastSuggestedStartAt: r.lastSuggestedStartAt || null,
        lastSuggestedDurationWeeks: r.lastSuggestedDurationWeeks || null,
        vendorSuggestionResponse: r.vendorSuggestionResponse || null,
        boothSize: r.boothSize || null,
      } : null,
      attendeesCount: Array.isArray(r.people) ? r.people.length : 0,
      decisionNote: r.decisionNote || null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

    res.json({
      pending: shaped.filter(x => x.status === 'pending'),
      accepted: shaped.filter(x => x.status === 'accepted'),
      rejected: shaped.filter(x => x.status === 'rejected'),
      all: shaped,
    });
  } catch (e) { next(e); }
}

export async function vendorQueue(req, res, next) {
  try {
    const pending = await VendorRequest.find({ status: 'pending', pollId: { $exists: false } })
      .populate('vendor', 'companyName')
      .populate('bazaar', 'title');
    
    const accepted = await VendorRequest.find({ status: 'accepted' })
      .populate('vendor', 'companyName')
      .populate('bazaar', 'title');
    
    const rejected = await VendorRequest.find({ status: 'rejected' })
      .populate('vendor', 'companyName')
      .populate('bazaar', 'title');

    const data = {
      pending: pending.map(formatRequest),
      accepted: accepted.map(formatRequest),
      rejected: rejected.map(formatRequest)
    };

    res.json(data);
  } catch (e) {
    next(e);
  }
}

export async function sendBazaarQRCodes(req, res, next) {
  try {
    const { requestId } = req.params;
    console.log('[sendBazaarQRCodes] requestId=', requestId, 'userId=', req.user.id);
    
    // Verify vendor owns this request
    const vr = await VendorRequest.findById(requestId)
      .populate('vendor')
      .populate('bazaarEvent');
    
    console.log('[sendBazaarQRCodes] vr found:', !!vr);
    if (vr) console.log('[sendBazaarQRCodes] details:', { 
      id: vr._id, 
      kind: vr.kind, 
      status: vr.status,
      vendor: vr.vendor?._id,
      bazaarEvent: vr.bazaarEvent?._id,
      vendorEmail: vr.vendor?.email,
      peopleCount: vr.people?.length || 0
    });
    
    if (!vr) return res.status(404).json({ message: 'Vendor request not found' });
    if (String(vr.vendor._id) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not your request' });
    }
    if (vr.kind !== 'bazaar') {
      return res.status(400).json({ message: 'Only bazaar requests can have visitor QR codes' });
    }
    if (vr.status !== 'accepted') {
      return res.status(400).json({ message: `Request must be accepted to generate visitor codes. Current status: ${vr.status}` });
    }
    
    if (!vr.bazaarEvent) {
      return res.status(400).json({ message: 'Bazaar event not found' });
    }
    if (!vr.vendor?.email) {
      return res.status(400).json({ message: 'Vendor email not configured' });
    }

    // Use vendor's booth staff (people) as the list to generate QR codes for
    const people = vr.people || [];
    console.log('[sendBazaarQRCodes] booth staff=', people.length);
    
    if (people.length === 0) {
      return res.status(400).json({ message: 'No booth staff listed in your request. Add staff members to generate QR codes.' });
    }

    // Generate QR codes for each booth staff member. Attach images as inline attachments (cid) for reliable display in email clients.
    const qrCodesHtml = [];
    const attachments = [];
    for (let i = 0; i < people.length; i++) {
      try {
        const person = people[i];
        const qrData = encodeVisitorQRData(String(vr._id), person.name || `Staff ${i+1}`, String(vr.bazaarEvent._id));
        const qrDataUrl = await generateQRCodeDataUrl(qrData);

        // qrDataUrl expected like: data:image/png;base64,XXXX
        const m = String(qrDataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
        let imgTag = '';
        if (m) {
          const mime = m[1];
          const base64 = m[2];
          const ext = mime.split('/')[1] || 'png';
          const cid = `qr-${String(vr._id)}-${i}@campusconnect`;
          const filename = `qr-staff-${i + 1}.${ext}`;
          attachments.push({ filename, content: Buffer.from(base64, 'base64'), cid, contentType: mime });
          imgTag = `<img src="cid:${cid}" alt="QR Code for ${person.name}" style="width: 200px; height: 200px;" />`;
        } else {
          // fallback to embedding the data URL (some clients will still show it)
          imgTag = `<img src="${qrDataUrl}" alt="QR Code for ${person.name}" style="width: 200px; height: 200px;" />`;
        }

        qrCodesHtml.push(`
          <div style="page-break-inside: avoid; border: 1px solid #ddd; padding: 20px; margin: 10px 0; text-align: center;">
            <h3>${person.name || `Booth Staff ${i+1}`}</h3>
            <p><strong>Email:</strong> ${person.email || 'N/A'}</p>
            ${person.ID ? `<p><strong>ID:</strong> ${person.ID}</p>` : ''}
            ${imgTag}
            <p style="font-size: 12px; margin-top: 10px;">Booth Staff</p>
          </div>
        `);
      } catch (err) {
        console.error(`Failed to generate QR code for staff ${i}:`, err.message);
      }
    }

    // Send email with all QR codes (use attachments if any)
    const html = `
      <h2>Bazaar Booth Staff QR Codes</h2>
      <p>Hello ${vr.vendor.firstName || 'Vendor'},</p>
      <p>Here are the QR codes for your booth staff at <strong>${vr.bazaarEvent.title}</strong>.</p>
      <p><strong>Booth Staff Count:</strong> ${people.length}</p>
      <p><strong>Company:</strong> ${vr.companyName}</p>
      <p><strong>Booth Size:</strong> ${vr.boothSize}</p>
      <p><strong>Event Date:</strong> ${dayjs(vr.bazaarEvent.startAt).format('YYYY-MM-DD HH:mm')} to ${dayjs(vr.bazaarEvent.endAt).format('YYYY-MM-DD HH:mm')}</p>
      
      <hr style="margin: 30px 0;" />
      
      <h3>Booth Staff QR Codes:</h3>
      <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px;">
        ${qrCodesHtml.join('')}
      </div>
      
      <hr style="margin: 30px 0;" />
      
      <p><strong>How to use these QR codes:</strong></p>
      <ul>
        <li>Print these QR codes for your booth staff members</li>
        <li>Each staff member should wear/display their QR code at the booth</li>
        <li>This helps track staff attendance and verify booth setup</li>
        <li>Visitors can scan codes to get staff contact information</li>
      </ul>
      
      <p>Regards,<br/>CampusConnect Team</p>
    `;

    await sendMail(vr.vendor.email, `Booth Staff QR Codes for: ${vr.bazaarEvent.title}`, html, attachments);
    
    res.json({ 
      ok: true, 
      message: 'QR codes sent to vendor email',
      staffCount: people.length 
    });
  } catch (e) { 
    console.error('[sendBazaarQRCodes] error:', e.message);
    next(e); 
  }
}

export async function getBazaarQRCodesDiagnostics(req, res, next) {
  try {
    const { requestId } = req.params;
    const vr = await VendorRequest.findById(requestId)
      .populate('vendor')
      .populate('bazaarEvent');
    
    if (!vr) return res.status(404).json({ message: 'Vendor request not found' });
    if (String(vr.vendor._id) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not your request' });
    }

    const regs = await Registration.find({ event: vr.bazaarEvent?._id })
      .select('_id name email')
      .lean();

    res.json({
      request: {
        id: vr._id,
        kind: vr.kind,
        status: vr.status,
        companyName: vr.companyName
      },
      bazaarEvent: vr.bazaarEvent ? {
        id: vr.bazaarEvent._id,
        title: vr.bazaarEvent.title,
        startAt: vr.bazaarEvent.startAt,
        endAt: vr.bazaarEvent.endAt
      } : null,
      vendor: {
        id: vr.vendor._id,
        email: vr.vendor.email,
        firstName: vr.vendor.firstName
      },
      registrations: {
        total: regs.length,
        list: regs.slice(0, 5)
      },
      errors: []
        .concat(vr.kind !== 'bazaar' ? ['Not a bazaar request'] : [])
        .concat(vr.status !== 'accepted' ? [`Status is ${vr.status}, must be accepted`] : [])
        .concat(!vr.bazaarEvent ? ['Bazaar event not linked'] : [])
        .concat(!vr.vendor?.email ? ['Vendor email missing'] : [])
        .concat(regs.length === 0 ? ['No registrations yet'] : [])
    });
  } catch (e) { next(e); }
}
