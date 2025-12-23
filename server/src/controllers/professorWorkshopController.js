import dayjs from "dayjs";
import { WorkshopRequest } from "../models/WorkshopRequest.js";
import { Event } from "../models/Event.js";
import { Registration } from "../models/Registration.js";
import { sendEmail } from "../services/mailer.js";

export async function createRequestFromEvent(req, res, next) {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    // only the event creator or listed professors can convert to a request
    const uid = String(req.user._id);
    const isCreator = String(ev.creator) === uid;
    const listed = (ev.professors || []).map(String).includes(uid) || (ev.professors || []).includes(req.user.email);
    if (!isCreator && !listed) return res.status(403).json({ message: 'Not allowed' });

    // build a WorkshopRequest from event fields
    const wrBody = {
      title: ev.title,
      location: ev.location || 'GUC Cairo',
      shortDescription: ev.description || '',
      fullAgenda: ev.fullAgenda || '',
      faculty: ev.faculty || '',
      professors: ev.professors || [],
      requiredBudget: ev.requiredBudget != null ? ev.requiredBudget : undefined,
      fundingSource: ev.fundingSource || undefined,
      extraResources: ev.extraResources || undefined,
      capacity: ev.capacity || undefined,
      startAt: ev.startAt,
      endAt: ev.endAt,
      registrationDeadline: ev.registrationDeadline || undefined,
      createdBy: req.user._id,
      status: 'pending',
      publishedEvent: ev._id
    };

    const wr = await WorkshopRequest.create(wrBody);
    // mark the event as linked
    ev.workshopRequestRef = wr._id;
    await ev.save();

    res.status(201).json({ ok: true, request: wr });
  } catch (e) { next(e); }
}

export async function getWorkshopRequest(req, res, next) {
  try {
    const wr = await WorkshopRequest.findById(req.params.id).lean();
    if (!wr) return res.status(404).json({ message: 'Not found' });
    if (String(wr.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });
    res.json(wr);
  } catch (e) { next(e); }
}

// create (prof)
export async function createWorkshopRequest(req, res, next) {
  try {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    console.log('[createWorkshopRequest] user=', req.user && req.user._id);
    // Persist `createdBy` (required by model). Keep `professor` for backward compatibility if other code expects it.
    const payload = { ...req.body, professor: req.user._id, createdBy: req.user._id, status: "pending" };
    // normalize numeric fields that may be sent as strings from the client
    if (payload.requiredBudget != null) payload.requiredBudget = Number(payload.requiredBudget);
    if (payload.capacity != null) payload.capacity = Number(payload.capacity);
    const doc = await WorkshopRequest.create(payload);
    res.status(201).json(doc);
  } catch (e) { next(e); }
}

// list mine
export async function listMyWorkshops(req, res, next) {
  try {
    // support both legacy `professor` and schema `createdBy`
    const mineReqs = await WorkshopRequest.find({ $or: [ { professor: req.user._id }, { createdBy: req.user._id } ] }).sort({ createdAt: -1 }).lean();
    // find events that were published for these requests (via workshopRequestRef), OR where the professor is the creator, OR listed in professors
    const reqIds = mineReqs.map(r => r._id).filter(Boolean);
    const mineEvents = await Event.find({
      type: 'workshop',
      $or: [
        { workshopRequestRef: { $in: reqIds } },
        { creator: req.user._id },
        { professors: { $in: [String(req.user._id), req.user.email, req.user.firstName, req.user.lastName] } }
      ]
    }).sort({ startAt: -1 }).lean();
    // Attach registrationsCount for each event so the UI can compute remaining spots
    try {
      const counts = await Promise.all(mineEvents.map(ev => Registration.countDocuments({ event: ev._id, status: 'registered' })));
      mineEvents.forEach((ev, idx) => { ev.registrationsCount = counts[idx] || 0; });
    } catch (e) {
      // non-fatal: if counting fails, leave events without registration counts
      console.log('[listMyWorkshops] countDocuments failed', e.message);
    }

    res.json({ requests: mineReqs, events: mineEvents });
  } catch (e) { next(e); }
}

// edit = new pending request
export async function editWorkshopRequest(req, res, next) {
  try {
    const { id } = req.params;
    const reqDoc = await WorkshopRequest.findById(id);
    if (!reqDoc) return res.status(404).json({ message: "Request not found." });
    // compare against createdBy (schema uses `createdBy`)
    if (String(reqDoc.createdBy) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden." });

    const updates = req.body || {};
    // apply updates to the existing request and mark it pending
    Object.assign(reqDoc, updates);
    reqDoc.status = "pending";
    // keep a pointer to previous request if desired
    try { reqDoc.previousRequest = reqDoc.previousRequest || undefined; } catch (e) { /* noop */ }

    // if original was accepted -> delete associated event + notify registrants
    if (reqDoc.status === 'pending' || reqDoc.status === 'accepted') {
      // if it was previously accepted, remove any published Event with same title/professor
      if (reqDoc.status === 'pending' && reqDoc.previousRequest) {
        // noop: previousRequest handling kept for compatibility
      }
    }

    // If the original request had been accepted before this edit, remove the published event and notify registrants
    if (String(reqDoc._id) && reqDoc.status === 'pending') {
      // Prefer to find the published event by reference on the request
      let ev = null;
      if (reqDoc.publishedEvent) {
        ev = await Event.findById(reqDoc.publishedEvent);
      }
      // fallback: find by workshopRequestRef or by title/professor match
      if (!ev) ev = await Event.findOne({ $or: [ { workshopRequestRef: reqDoc._id }, { type: 'workshop', title: reqDoc.title, professors: req.user._id } ] });
      if (ev) {
        const regs = await Registration.find({ event: ev._id }).lean();
        await Event.deleteOne({ _id: ev._id });
        for (const r of regs) {
          const to = r?.email || r?.user?.email;
          if (to) {
            await sendEmail(to, 'Workshop updated — please re-register',
              `<p>The workshop "${reqDoc.title}" has changed and your previous registration was cleared. Please re-apply when it is approved again.</p>`);
          }
        }
      }
    }

    await reqDoc.save();
    res.json(reqDoc);
  } catch (e) { next(e); }
}

// delete accepted workshop
export async function deleteAcceptedWorkshop(req, res, next) {
  try {
    const { id } = req.params;
    let ev = await Event.findById(id);
    if (!ev) {
      const wr = await WorkshopRequest.findById(id);
      if (!wr) return res.status(404).json({ message: "Not found." });
      if (String(wr.createdBy) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden." });
      // try to find event linked to this request
      ev = null;
      if (wr.publishedEvent) ev = await Event.findById(wr.publishedEvent);
      if (!ev) ev = await Event.findOne({ $or: [ { workshopRequestRef: wr._id }, { type: 'workshop', title: wr.title, professors: wr.professor } ] });
      if (!ev) return res.status(404).json({ message: "Accepted workshop event not found." });
    } else {
      if (!ev.professors?.some(p => String(p) === String(req.user._id))) return res.status(403).json({ message: "Forbidden." });
    }

    const regs = await Registration.find({ event: ev._id }).lean();
    await Event.deleteOne({ _id: ev._id });
    for (const r of regs) {
      if (r?.email) {
        await sendEmail(r.email, "Workshop cancelled",
          `<p>The workshop "${ev.title}" was removed by the professor. Please check events for alternatives.</p>`);
      }
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
}

// ----------------- NEW FUNCTION for Requirement 1 -----------------
export async function listWorkshopParticipants(req, res, next) {
  try {
    const { workshopId } = req.params;

    // 1️⃣ Find the workshop event
    const workshop = await Event.findById(workshopId);
    if (!workshop) return res.status(404).json({ message: "Workshop not found." });

    // 2️⃣ Allow access if the requester is the event creator OR is listed in the `professors` array
    const isCreator = String(workshop.creator) === String(req.user._id);
    const listedAsProfessor = (workshop.professors || []).some(p => {
      const ps = String(p || '');
      return ps === String(req.user._id) || ps === String(req.user.email) || ps === String(req.user.firstName) || ps === String(req.user.lastName);
    });
    if (!isCreator && !listedAsProfessor) {
      return res.status(403).json({ message: "Forbidden." });
    }

    // 3️⃣ Get registrations (populate minimal user ids in case idNumber was not supplied on registration)
    const regs = await Registration.find({ event: workshop._id }).populate('user', 'studentId staffId').lean();

    // 4️⃣ Number of remaining spots
    const remainingSpots = workshop.capacity - regs.length;

    res.json({
      workshop: {
        id: workshop._id,
        title: workshop.title,
        capacity: workshop.capacity,
        remainingSpots,
        registrations: regs.map(r => ({
          // `idNumber` is the student/staff ID supplied at registration; fall back to linked user's studentId/staffId
          id: r.idNumber || (r.user && (r.user.studentId || r.user.staffId)) || null,
          name: r.name,
          email: r.email,
        }))
      }
    });
  } catch (e) {
    next(e);
  }
}
