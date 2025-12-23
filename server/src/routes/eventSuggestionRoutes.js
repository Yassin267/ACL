import { Router } from 'express';
import {
  createSuggestion,
  getAllSuggestions,
  getMySuggestions,
  updateSuggestion,
  deleteSuggestion
} from '../controllers/eventSuggestionController.js';
import { isAuthenticated } from '../middleware/auth.js';
import { requireRole, Roles } from '../middleware/requireRole.js';

const router = Router();

// Authenticated user routes
router.post('/', isAuthenticated, createSuggestion);
router.get('/my', isAuthenticated, getMySuggestions);

// Admin/Event Office routes
router.get('/', isAuthenticated, requireRole(Roles.ADMIN, Roles.EVENT_OFFICE), getAllSuggestions);
router.patch('/:id', isAuthenticated, requireRole(Roles.ADMIN, Roles.EVENT_OFFICE), updateSuggestion);
router.delete('/:id', isAuthenticated, requireRole(Roles.ADMIN), deleteSuggestion);

export default router;
