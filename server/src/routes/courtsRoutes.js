import { Router } from "express";
import { auth } from "../middleware/auth.js";
import requireRole, { Roles } from "../middleware/requireRole.js";
import { getCourtOccupancy, reserveCourtSlot, cancelCourtReservation, myTodayReservations, getMyUpcomingReservations } from "../controllers/courtsController.js";

const ACADEMIC = [Roles.STUDENT, Roles.STAFF, Roles.TA, Roles.PROFESSOR];

const r = Router();
r.use(auth);

r.get("/occupancy", requireRole(...ACADEMIC), getCourtOccupancy);
r.get("/mine/today", requireRole(Roles.STUDENT), myTodayReservations);
r.get("/mine/upcoming", requireRole(...ACADEMIC), getMyUpcomingReservations);
r.post("/reserve", requireRole(...ACADEMIC), reserveCourtSlot);
r.delete("/reservations/:id", requireRole(...ACADEMIC), cancelCourtReservation);

export default r;
