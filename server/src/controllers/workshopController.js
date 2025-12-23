import Joi from "joi";
import dayjs from "dayjs";
import { WorkshopRequest } from "../models/WorkshopRequest.js";
import { Event } from "../models/Event.js";
import { Registration } from "../models/Registration.js";
import { sendEmail } from "../services/mailer.js";

const WORKSHOP_CREATE = Joi.object({
  title: Joi.string().min(3).max(120).required(),
  location: Joi.string().valid("GUC Cairo", "GUC Berlin").required(),
  startAt: Joi.date().required(),
  endAt: Joi.date().greater(Joi.ref("startAt")).required(),
  shortDescription: Joi.string().min(10).max(1000).required(),
  fullAgenda: Joi.string().min(10).max(10000).required(),
  faculty: Joi.string().min(2).max(32).required(),
  professors: Joi.array().items(Joi.string()).min(0).required(),
  requiredBudget: Joi.number().min(0).allow(null),
  fundingSource: Joi.string().valid("external", "GUC").required(),
  extraResources: Joi.string().allow("", null),
  capacity: Joi.number().integer().min(1).required(),
  registrationDeadline: Joi.date().less(Joi.ref("startAt")).required()
});

const WORKSHOP_EDIT = Joi.object({
  title: WORKSHOP_CREATE.extract("title").optional(),
  location: WORKSHOP_CREATE.extract("location").optional(),
  startAt: WORKSHOP_CREATE.extract("startAt").optional(),
  endAt: WORKSHOP_CREATE.extract("endAt").optional(),
  shortDescription: WORKSHOP_CREATE.extract("shortDescription").optional(),
  fullAgenda: WORKSHOP_CREATE.extract("fullAgenda").optional(),
  faculty: WORKSHOP_CREATE.extract("faculty").optional(),
  professors: WORKSHOP_CREATE.extract("professors").optional(),
  requiredBudget: WORKSHOP_CREATE.extract("requiredBudget").optional(),
  fundingSource: WORKSHOP_CREATE.extract("fundingSource").optional(),
  extraResources: WORKSHOP_CREATE.extract("extraResources").optional(),
  capacity: WORKSHOP_CREATE.extract("capacity").optional(),
  registrationDeadline: WORKSHOP_CREATE.extract("registrationDeadline").optional()
}).min(1);

export async function createWorkshopRequest(req, res, next) {
  try {
    const { value, error } = WORKSHOP_CREATE.validate(req.body);
    if (error) return res.status(400).json({ message: error.message });

    const wr = await WorkshopRequest.create({ ...value, createdBy: req.user.id, status: "pending" });
    res.status(201).json({ ok: true, request: wr });
  } catch (e) { next(e); }
}

export async function editWorkshopRequest(req, res, next) {
  try {
    const { id } = req.params;
    const wr = await WorkshopRequest.findById(id);
    if (!wr) return res.status(404).json({ message: "Request not found" });
    if (String(wr.createdBy) !== String(req.user.id)) return res.status(403).json({ message: "Not your request" });

    const { value, error } = WORKSHOP_EDIT.validate(req.body);
    if (error) return res.status(400).json({ message: error.message });

    const nextStart = value.startAt ?? wr.startAt;
    const nextDeadline = value.registrationDeadline ?? wr.registrationDeadline;
    if (nextStart && nextDeadline && !dayjs(nextDeadline).isBefore(dayjs(nextStart))) {
      return res.status(400).json({ message: "registrationDeadline must be before startAt" });
    }

    Object.assign(wr, value);

    // If Event already exists for this request -> delete it & regs; notify registrants
    const ev = await Event.findOne({ type: 'workshop', creator: wr.createdBy, title: wr.title });
    if (ev) {
      const regs = await Registration.find({ event: ev._id }).populate("user", "email firstName lastName").lean();
      for (const r of regs) {
        const to = r.user?.email || r.email;
        if (to) {
          await sendEmail(
            to,
            `Workshop updated — re-registration required`,
            `<p>The workshop <b>${ev.title}</b> has been updated.</p>
             <p>The previous session was cancelled. Please re-register once re-approved.</p>`
          );
        }
      }
      if (regs.length) await Registration.deleteMany({ event: ev._id });
      await Event.deleteOne({ _id: ev._id });
    }

    wr.status = "pending";
    await wr.save();
    res.json({ ok: true, request: wr });
  } catch (e) { next(e); }
}

export async function myWorkshopRequests(req, res, next) {
  try {
    const mine = await WorkshopRequest.find({ createdBy: req.user.id }).sort({ createdAt: -1 }).lean();
    res.json({
      accepted: mine.filter(r => r.status === "accepted"),
      pendingOrRejected: mine.filter(r => r.status !== "accepted")
    });
  } catch (e) { next(e); }
}
