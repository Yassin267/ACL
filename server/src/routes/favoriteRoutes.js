import { Router } from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { getFavorites, addFavorite, removeFavorite } from '../controllers/favoritesController.js';

const router = Router();

// GET /api/favorites
router.get('/', isAuthenticated, getFavorites);

// POST /api/favorites/:eventId  -> add
router.post('/:eventId', isAuthenticated, addFavorite);

// DELETE /api/favorites/:eventId -> remove
router.delete('/:eventId', isAuthenticated, removeFavorite);

export default router;