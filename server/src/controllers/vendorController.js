import { Event } from "../models/Event.js";
import { VendorRequest } from "../models/VendorRequest.js";
import { parsePagination } from "../utils/pagination.js";
import dayjs from "dayjs";

// Vendor: my accepted events
export async function myEvents(req, res, next) {
  try {
    const accepted = await VendorRequest.find({ vendor: req.user.id, status: "accepted" })
      .select("_id kind bazaarEvent").lean();

    const bazaarIds = accepted.filter(x => x.kind === 'bazaar' && x.bazaarEvent).map(x => x.bazaarEvent);
    const platformReqIds = accepted.filter(x => x.kind === 'platform').map(x => x._id);

    const events = await Event.find({
      $or: [
        { _id: { $in: bazaarIds } },
        { type: "platform", vendorRequestRef: { $in: platformReqIds } }
      ],
      startAt: { $gt: new Date() }
    }).select("type title startAt endAt location boothSize locationCells vendorRequestRef").sort({ startAt: 1 }).lean();

    const shaped = events.map(ev => ({
      id: String(ev._id),
      type: ev.type,
      title: ev.title,
      startAt: ev.startAt,
      endAt: ev.endAt,
      location: ev.location || null,
      boothSize: ev.boothSize || null,
      locationCells: Array.isArray(ev.locationCells) ? ev.locationCells : []
    }));

    res.json({ events: shaped });
  } catch (e) { next(e); }
}

// Vendor: list upcoming bazaars (+ optionally only open)
export async function listBazaarsForVendor(req, res, next) {
  try {
    const openOnly = String(req.query.openOnly || "false").toLowerCase() === "true";
    const now = dayjs();
    const { page, limit, skip } = parsePagination(req.query);

    const eventFilter = { type: "bazaar" };
    if (openOnly) {
      eventFilter.$and = [
        { $or: [{ endAt: null }, { endAt: { $gt: now.toDate() } }] },
        { $or: [{ registrationDeadline: null }, { registrationDeadline: { $gt: now.toDate() } }] }
      ];
    }

    const [events, total] = await Promise.all([
      Event.find(eventFilter)
        .select("title startAt endAt location description registrationDeadline createdAt")
        .sort({ startAt: 1, createdAt: -1 })
        .skip(skip).limit(limit).lean(),
      Event.countDocuments(eventFilter),
    ]);

    const ids = events.map(e => e._id);
    let myReqs = [];
    if (ids.length) {
      myReqs = await VendorRequest.find({
        vendor: req.user.id, kind: "bazaar", bazaarEvent: { $in: ids }
      }).select("bazaarEvent status boothSize people createdAt").lean();
    }
    const reqMap = new Map(myReqs.map(r => [String(r.bazaarEvent), r]));

    const shaped = events.map(e => {
      const m = reqMap.get(String(e._id));
      return {
        id: String(e._id),
        title: e.title,
        startAt: e.startAt,
        endAt: e.endAt,
        location: e.location || null,
        description: e.description || null,
        registrationDeadline: e.registrationDeadline || null,
        myRequest: m ? {
          status: m.status,
          boothSize: m.boothSize || null,
          attendeesCount: Array.isArray(m.people) ? m.people.length : 0,
          requestedAt: m.createdAt || null
        } : { status: "none" }
      };
    });

    res.json({ ok: true, bazaars: shaped, meta: { page, limit, total } });
  } catch (e) { next(e); }
}

export async function createPlatformReq(req, res) {
  try {
    const { startAt, durationWeeks, boothSize, locationCells, people } = req.body;
    const vendorId = req.user.id;

    // Check for duplicate request
    const existingReq = await PlatformRequest.findOne({
      vendor: vendorId,
      startAt: new Date(startAt),
      durationWeeks: Number(durationWeeks),
      boothSize: boothSize,
      locationCells: locationCells
    });

    if (existingReq) {
      return res.status(400).json({ 
        message: 'You already have a request for this location, time, and duration' 
      });
    }

    const newReq = new PlatformRequest({
      vendor: vendorId,
      startAt,
      durationWeeks: Number(durationWeeks),
      boothSize,
      locationCells,
      people
    });

    await newReq.save();
    res.json({ message: 'Platform request submitted', request: newReq });
  } catch (err) {
    console.error('Platform request error:', err);
    res.status(500).json({ message: err.message });
  }
}
