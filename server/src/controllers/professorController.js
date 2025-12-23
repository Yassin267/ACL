import dayjs from "dayjs";
import { WorkshopRequest } from "../models/WorkshopRequest.js";
import { Event } from "../models/Event.js";
import { Registration } from "../models/Registration.js";
import { sendEmail } from "../services/mailer.js";

// create (prof)
export async function createWorkshopRequest(req, res, next) {
  try {
    const payload = { ...req.body, professor: req.user._id, status: "pending" };
    const doc = await WorkshopRequest.create(payload);
    res.status(201).json(doc);
  } catch (e) { next(e); }
}

// list mine
export async function listMyWorkshops(req, res, next) {
  try {
    const mineReqs = await WorkshopRequest.find({ professor: req.user._id }).sort({ createdAt: -1 });
    let mineEvents = await Event.find({ type: "workshop", professors: req.user._id }).sort({ startAt: -1 }).lean();

    // ← NEW: add registrationsCount for each workshop
    for (let ev of mineEvents) {
      ev.registrationsCount = await Registration.countDocuments({ event: ev._id, status: 'registered' });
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
    if (String(reqDoc.professor) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden." });

    const updates = req.body || {};
    const newReq = await WorkshopRequest.create({
      ...reqDoc.toObject(),
      ...updates,
      _id: undefined,
      status: "pending",
      previousRequest: reqDoc._id,
    });

    if (reqDoc.status === "accepted") {
      const ev = await Event.findOne({ type: "workshop", professors: req.user._id, title: reqDoc.title });
      if (ev) {
        const regs = await Registration.find({ event: ev._id }).lean();
        await Event.deleteOne({ _id: ev._id });
        for (const r of regs) {
          if (r?.email) {
            await sendEmail(r.email, "Workshop updated — please re-register",
              `<p>The workshop "${reqDoc.title}" has changed and your previous registration was cleared. Please re-apply when it is approved again.</p>`);
          }
        }
      }
    }

    res.json(newReq);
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
      if (String(wr.professor) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden." });
      ev = await Event.findOne({ type: "workshop", title: wr.title, professors: wr.professor });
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
