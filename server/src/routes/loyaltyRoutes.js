import { Router } from 'express';
import { listActiveLoyalty } from '../controllers/loyaltyController.js';
import { requireAuth } from '../middleware/auth.js';
import requireRole, { Roles } from '../middleware/requireRole.js';

const r = Router();

// Allow authenticated academic users, event office and admin to view the list
r.get('/vendors', requireAuth, requireRole(Roles.STUDENT, Roles.STAFF, Roles.TA, Roles.PROFESSOR, Roles.EVENTS_OFFICE, Roles.ADMIN), listActiveLoyalty);

export default r;
