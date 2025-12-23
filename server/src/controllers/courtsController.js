import dayjs from "dayjs";
import weekday from "dayjs/plugin/weekday.js";
import isBetween from "dayjs/plugin/isBetween.js";
import { CourtReservation } from "../models/CourtReservation.js";

dayjs.extend(weekday);
dayjs.extend(isBetween);

const SLOT_MINUTES = 30;
const OPEN_HOUR = 8;   // 08:00
const CLOSE_HOUR = 18; // last slot ends 17:30

function buildSlots() {
  const slots = [];
  let t = dayjs().hour(OPEN_HOUR).minute(0).second(0).millisecond(0);
  const end = dayjs().hour(CLOSE_HOUR).minute(0).second(0).millisecond(0);
  while (t.isBefore(end)) { slots.push(t.format("HH:mm")); t = t.add(SLOT_MINUTES, "minute"); }
  return slots;
}

/** GET /api/courts/occupancy?type=tennis&date=YYYY-MM-DD */
export async function getCourtOccupancy(req, res, next) {
  try {
    const userId = req.user?.id;
    const type = String(req.query.type || '').trim().toLowerCase();
    const dateStr = String(req.query.date || "").trim();
    if (!type) return res.status(400).json({ message: "type is required" });
    if (!dateStr) return res.status(400).json({ message: "date is required (YYYY-MM-DD)" });

    const day = dayjs(`${dateStr}T00:00:00`);
    if (day.weekday() === 5) { // Friday
      return res.json({ date: dateStr, slots: [], taken: [], courts: [type], note: "No Friday reservations" });
    }

    const dayStart = day.startOf('day').toDate();
    const dayEnd = day.add(1, "day").toDate();

    const reservations = await CourtReservation.find({
      type, startAt: { $gte: dayStart, $lt: dayEnd }
    }).select("_id startAt endAt user").lean();

    const slots = buildSlots();
    const taken = reservations.map(r => ({
      id: String(r._id),
      slot: dayjs(r.startAt).format("HH:mm"),
      byMe: userId && String(r.user) === String(userId)
    }));

    res.json({ type, date: dateStr, slotMinutes: SLOT_MINUTES, slots, taken, courts: [type] });
  } catch (err) { next(err); }
}

/** POST /api/courts/reserve { type, date: 'YYYY-MM-DD', slot: 'HH:mm' } */
export async function reserveCourtSlot(req, res, next) {
  try {
    const userId = req.user?.id;
    const { type, date, slot } = req.body || {};
    if (!type || !date || !slot) return res.status(400).json({ message: "type, date, and slot are required" });

    const day = dayjs(`${date}T00:00:00`);
    if (day.weekday() === 5) throw new Error('No Friday reservations');

    const startAt = dayjs(`${date}T${slot}:00`);
    const endAt = startAt.add(SLOT_MINUTES, "minute");

    const exists = await CourtReservation.findOne({ type, startAt: startAt.toDate(), endAt: endAt.toDate() }).lean();
    if (exists) return res.status(409).json({ message: "Slot already reserved" });

    // "no 2 hours consecutive" => max 3 consecutive slots (90 min)
    const dayStart = day.startOf('day').toDate();
    const dayEnd = day.add(1, "day").toDate();
    const myDay = await CourtReservation.find({ type, user: userId, startAt: { $gte: dayStart, $lt: dayEnd } })
      .select("startAt endAt").sort({ startAt: 1 }).lean();

    const minutes = t => t.getHours() * 60 + t.getMinutes();
    const candidate = { start: startAt.toDate(), end: endAt.toDate() };
    const timeline = [...myDay.map(x => ({ start: x.startAt, end: x.endAt })), candidate].sort((a,b) => a.start - b.start);

    let maxConsec = 1, current = 1;
    for (let i = 1; i < timeline.length; i++) {
      const prevEnd = minutes(timeline[i-1].end);
      const curStart = minutes(timeline[i].start);
      if (curStart === prevEnd) { current++; maxConsec = Math.max(maxConsec, current); }
      else current = 1;
    }
    if (maxConsec >= 4) throw new Error('Cannot reserve more than 90 minutes consecutively');

    await CourtReservation.create({ user: userId, type, startAt: startAt.toDate(), endAt: endAt.toDate() });

    req.query.type = type;
    req.query.date = date;
    return getCourtOccupancy(req, res, next);
  } catch (err) { next(err); }
}

/** DELETE /api/courts/reservations/:id */
export async function cancelCourtReservation(req, res, next) {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    const item = await CourtReservation.findById(id);
    if (!item) return res.status(404).json({ message: "Reservation not found" });
    if (String(item.user) !== String(userId)) return res.status(403).json({ message: "You can only cancel your own reservations" });
    const dateStr = dayjs(item.startAt).format("YYYY-MM-DD");
    const type = item.type;
    await item.deleteOne();
    req.query.type = type;
    req.query.date = dateStr;
    return getCourtOccupancy(req, res, next);
  } catch (err) { next(err); }
}

/** GET /api/courts/mine/today */
export async function myTodayReservations(req, res, next) {
  try {
    const userId = req.user?.id;
    const today = dayjs().format('YYYY-MM-DD');
    const start = dayjs(`${today}T00:00:00`).toDate();
    const end = dayjs(`${today}T23:59:59`).toDate();

    const items = await CourtReservation.find({ user: userId, startAt: { $gte: start, $lte: end } })
      .select('type startAt endAt').sort({ startAt: 1 }).lean();

    res.json({ date: today, reservations: items });
  } catch (e) { next(e); }
}

export async function getMyUpcomingReservations(req, res, next) {
  try {
    const userId = req.user.id;
    const now = new Date();

    const reservations = await CourtReservation.find({
      user: userId,
      startAt: { $gte: now }
    })
    .sort({ startAt: 1 })
    .lean();

    res.json({ reservations });
  } catch (err) {
    console.error('Get upcoming reservations error:', err);
    res.status(500).json({ message: err.message });
  }
}
