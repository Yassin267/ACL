import express from 'express';
import { isAuthenticated, isAdmin } from '../middleware/auth.js';
import { getEventComments, deleteComment, blockUser, createComment } from '../controllers/commentsController.js';

const router = express.Router();

// view comments for an event
router.get('/events/:eventId', isAuthenticated, getEventComments);

// create comment
router.post('/events/:eventId', isAuthenticated, createComment);

// delete comment (admin only)
router.delete('/:id', isAuthenticated, isAdmin, deleteComment);

// block user (admin only)
router.patch('/users/:userId/block', isAuthenticated, isAdmin, blockUser);

export default router;