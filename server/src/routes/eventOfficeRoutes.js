import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import requireRole, { Roles } from '../middleware/requireRole.js';
import {
  createEvent,
  editEvent,
  deleteEventEO,
  decideWorkshop,
  listWorkshopQueue,
  exportEventRegistrations, // ← NEW IMPORT
  downloadAttendancePdf,
  getAttendanceReport,
  getSalesReport,
  registerExternalVisitor,
  generateExternalVisitorQRCodes,
  emailExternalVisitorQRCodes,
  demandHeatmap,
  forecastDemand,
  forecastEventCapacityRoute,
  compareToBenchmark
} from '../controllers/eventOfficeController.js';
import { Event } from '../models/Event.js'; // ← NEW IMPORT

const r = Router();
r.use(auth, requireRole(Roles.EVENT_OFFICE));

r.post('/events', createEvent);
r.put('/events/:id', editEvent);
r.delete('/events/:id', deleteEventEO);

// workshop queue
r.get('/workshops/queue', listWorkshopQueue);
r.post('/workshops/:id/decision', decideWorkshop);

// ← NEW ROUTE: Archive past events
r.patch('/events/archive-past', async (_req, res, next) => {
  try {
    const now = new Date();
    // include events that either have archived explicitly false OR don't have the field at all
    const query = {
      endAt: { $lt: now },
      $or: [ { archived: false }, { archived: { $exists: false } } ]
    };
    const result = await Event.updateMany(query, { $set: { archived: true } });
    // Different Mongo / driver versions may return modifiedCount or nModified
    const archivedCount = (result && (result.modifiedCount ?? result.nModified ?? 0)) || 0;
    res.json({ archivedCount });
  } catch (err) { next(err); }
});

// ← NEW ROUTE: Export event registrations to .xlsx
r.get('/events/:eventId/registrations/export', exportEventRegistrations);

// ← NEW ROUTE: Download per-event attendance PDF
r.get('/events/:eventId/attendance-pdf', downloadAttendancePdf);

// ← NEW ROUTE: Attendance report (EO)
r.get('/events/attendance-report', getAttendanceReport);

// ← NEW ROUTE: Sales report (EO)
r.get('/events/sales-report', getSalesReport);
// ← NEW ROUTES: External visitor management
r.post('/events/:eventId/external-visitors', registerExternalVisitor);
r.get('/events/:eventId/external-visitors/qr-codes', generateExternalVisitorQRCodes);
r.post('/events/:eventId/external-visitors/send-qr-emails', emailExternalVisitorQRCodes);

// demand heatmap / capacity alerts
r.get('/events/demand-heatmap', demandHeatmap);

// demand forecasting
r.get('/forecast', forecastDemand);
r.post('/forecast/capacity', forecastEventCapacityRoute);
r.get('/events/:eventId/benchmark', compareToBenchmark);

export default r;
