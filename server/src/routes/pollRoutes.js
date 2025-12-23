import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import requireRole, { Roles } from '../middleware/requireRole.js';
import {
  getActivePolls,
  voteOnPoll,
  concludePoll,
  getPollDetails
} from '../controllers/pollController.js';

const r = Router();

// DEBUG: Get polls without auth (dev only)
r.get('/active', getActivePolls);  // ✅ Use the imported function

r.use(auth);

// Anyone can view active polls and details
r.get('/:pollId', getPollDetails);

// Student/staff/ta/professor can vote
r.post('/:pollId/vote', voteOnPoll);

// Admin/EventOffice can conclude poll
r.post('/:pollId/conclude', requireRole(Roles.ADMIN, Roles.EVENT_OFFICE), concludePoll);

export default r;