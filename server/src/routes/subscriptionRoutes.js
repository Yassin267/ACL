import { Router } from 'express';
import { 
  getSubscriptionStatus, 
  subscribe, 
  cancelSubscription,
  createSubscriptionIntent,
  confirmSubscription
} from '../controllers/subscriptionController.js';
import { isAuthenticated } from '../middleware/auth.js';

const router = Router();

router.get('/status', isAuthenticated, getSubscriptionStatus);
router.post('/subscribe', isAuthenticated, subscribe);
router.post('/create-intent', isAuthenticated, createSubscriptionIntent);
router.post('/confirm', isAuthenticated, confirmSubscription);
router.post('/cancel', isAuthenticated, cancelSubscription);

export default router;
