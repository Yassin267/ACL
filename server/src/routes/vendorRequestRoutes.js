import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import requireRole, { Roles } from '../middleware/requireRole.js';
import {
  createBazaarRequest, createPlatformRequest, decideVendorRequest,
  platformOccupancy, respondToSuggestion, listAllVendorRequests, cancelVendorRequest,
  sendBazaarQRCodes, getBazaarQRCodesDiagnostics,
} from '../controllers/vendorRequestController.js';
import { downloadVendorDocument } from '../controllers/vendorUploadController.js';

const r = Router();
r.use(auth);

r.post('/bazaar', requireRole(Roles.VENDOR), createBazaarRequest);
r.post('/platform', requireRole(Roles.VENDOR), createPlatformRequest);
r.patch('/:id/respond-suggestion', requireRole(Roles.VENDOR), respondToSuggestion);
r.patch('/:id/cancel', requireRole(Roles.VENDOR), cancelVendorRequest);
r.post('/:requestId/send-qr-codes', requireRole(Roles.VENDOR), sendBazaarQRCodes);
r.get('/:requestId/qr-codes-diagnostic', requireRole(Roles.VENDOR), getBazaarQRCodesDiagnostics);

r.get('/platform/occupancy', platformOccupancy);

// download documents (admin/eo or vendor owner)
r.get('/:requestId/documents/download', requireRole(Roles.ADMIN, Roles.EVENTS_OFFICE, Roles.VENDOR), downloadVendorDocument);

// shared queue
r.get('/all', requireRole(Roles.ADMIN, Roles.EVENT_OFFICE), listAllVendorRequests);
r.post('/:id/decision', requireRole(Roles.ADMIN, Roles.EVENT_OFFICE), decideVendorRequest);

export default r;
