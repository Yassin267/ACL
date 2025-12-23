import { Router } from "express";
import { auth } from "../middleware/auth.js";
import requireRole, { Roles } from "../middleware/requireRole.js";
import {
  listUsers, toggleBlock, toggleVerify, resendVerification,
  changeRole, deleteUser, forceDeleteEvent, createUserByAdmin,
  listAllRegistrations, deleteRegistrationAdmin, getAttendeeReport, getSalesReport
} from "../controllers/adminController.js";
import { getAttendanceReport, downloadAttendancePdf } from '../controllers/eventOfficeController.js';
import { listAllVendorRequests } from "../controllers/vendorRequestController.js";

const r = Router();
r.use(auth, requireRole(Roles.ADMIN));

r.get("/users", listUsers);
r.post("/users", createUserByAdmin);
r.post("/users/:id/block", toggleBlock);
r.post("/users/:id/verify", toggleVerify);
r.post("/users/:id/resend", resendVerification);
r.post("/users/:id/role", changeRole);
r.delete("/users/:id", deleteUser);

// events
r.delete("/events/:id", forceDeleteEvent);

// registrations
r.get("/registrations", listAllRegistrations);
r.delete("/registrations/:id", deleteRegistrationAdmin);

// attendance report (admin access)
r.get('/events/attendance-report', getAttendanceReport);

// attendance PDF download (admin access)
r.get('/events/:eventId/attendance-pdf', downloadAttendancePdf);

// sales report (admin)
r.get('/events/sales-report', getSalesReport);

// shared vendor queue
r.get("/vendor-requests", listAllVendorRequests);

export default r;
