import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { listEvents, getEvent, searchEvents, rateEvent, commentOnEvent } from '../controllers/eventController.js';

const r = Router();
r.use(auth);
r.get('/', listEvents);
r.get('/search', searchEvents);
r.get('/:id', getEvent);
r.post('/:eventId/rate', rateEvent);
r.post('/:eventId/comment', commentOnEvent);
export default r;
