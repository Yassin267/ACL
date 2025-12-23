import { Router } from 'express';
import { isAuthenticated as auth } from '../middleware/auth.js';
import { myDashboard, myVendorRequests, myFavorites, myProfile, myNotifications, markNotificationRead } from '../controllers/meController.js';
import requireRole, { Roles } from '../middleware/requireRole.js';

const r = Router();
r.use(auth);

r.get('/dashboard', myDashboard);
r.get('/vendor/requests', requireRole(Roles.VENDOR), myVendorRequests);
r.get('/favorites', myFavorites);
r.get('/profile', myProfile);
// notifications
r.get('/notifications', myNotifications);
r.post('/notifications/:id/read', markNotificationRead);

export default r;
