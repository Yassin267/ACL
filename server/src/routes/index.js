import { Router } from "express";

import authRoutes from "./authRoutes.js";
import publicRoutes from "./publicRoutes.js";
import meRoutes from "./meRoutes.js";
import adminRoutes from "./adminRoutes.js";
import eventOfficeRoutes from "./eventOfficeRoutes.js";
import vendorRoutes from "./vendorRoutes.js";
import loyaltyRoutes from "./loyaltyRoutes.js";
import vendorRequestRoutes from "./vendorRequestRoutes.js";
import registrationRoutes from "./registrationRoutes.js";
import { handleWebhook, createPaymentIntent } from '../controllers/paymentController.js';
import gymRoutes from "./gymRoutes.js";
import courtsRoutes from "./courtsRoutes.js";
import eventRoutes from "./eventRoutes.js";
import { auth } from '../middleware/auth.js';
import workshopRoutes from "./workshopRoutes.js";
import profRoutes from "./profRoutes.js";
import commentRoutes from './commentRoutes.js';
import favoriteRoutes from './favoriteRoutes.js';
import pollRoutes from './pollRoutes.js';
import eventSuggestionRoutes from './eventSuggestionRoutes.js';
import subscriptionRoutes from './subscriptionRoutes.js';

// Dev-only helpers
async function devAddTransactionHandler(req, res, next) {
	try {
		if (process.env.NODE_ENV === 'production') return res.status(404).json({ message: 'Not found' });
		const { userId, email, amount = 0, type = 'topup', description = '', sourceId } = req.body || {};
		const UserModel = (await import('../models/User.js')).User;
		let user = null;
		if (userId) user = await UserModel.findById(userId);
		if (!user && email) user = await UserModel.findOne({ email });
		if (!user) return res.status(404).json({ message: 'User not found' });
		user.transactions = user.transactions || [];
		user.transactions.push({ amount: Number(amount), type, description, status: 'ok', sourceId: sourceId || `dev_${Date.now()}`, createdAt: new Date() });
		await user.save();
		return res.json({ ok: true, userId: user._id });
	} catch (e) { next(e); }
}

const router = Router();

router.use("/auth", authRoutes);
router.use("/public", publicRoutes);
router.use("/me", meRoutes);
router.use("/admin", adminRoutes);
router.use("/eo", eventOfficeRoutes);
router.use("/vendor", vendorRoutes);
router.use('/loyalty', loyaltyRoutes);
router.use("/vendor-requests", vendorRequestRoutes);
router.use("/registrations", registrationRoutes);
// Stripe webhook (use raw body middleware when mounting in index.js)
router.post('/payments/create-intent', auth, createPaymentIntent);
router.post('/payments/webhook', handleWebhook);
router.use("/gym", gymRoutes);
router.use("/courts", courtsRoutes);
router.use("/events", eventRoutes);
router.use("/workshops", workshopRoutes);
router.use("/prof", profRoutes);
router.use("/comments", commentRoutes);
router.use("/favorites", favoriteRoutes);
router.use('/polls', pollRoutes);
router.use("/suggestions", eventSuggestionRoutes);
router.use("/subscription", subscriptionRoutes);

// Dev-only route for testing transactions (only active when NODE_ENV !== 'production')
if (process.env.NODE_ENV !== 'production') {
    router.post('/dev/add-transaction', devAddTransactionHandler);
}

export default router;