import { VendorLoyalty } from '../models/VendorLoyalty.js';
import { User, Roles } from '../models/User.js';
import { Notification } from '../models/Notification.js';

// GET /api/vendor/loyalty  (vendor-only)
export async function getMyLoyalty(req, res, next) {
  try {
    const loyalty = await VendorLoyalty.findOne({ vendor: req.user.id, active: true }).lean();
    if (!loyalty) return res.json({ ok: true, loyalty: null });
    res.json({ ok: true, loyalty });
  } catch (e) { next(e); }
}

// POST /api/vendor/loyalty/apply
export async function applyLoyalty(req, res, next) {
  try {
    const { discountRate, promoCode, termsText } = req.body || {};
    const dr = Number(discountRate);
    const terms = String(termsText || '').trim();
    if (!terms) return res.status(400).json({ ok: false, message: 'You must provide the terms and conditions text' });
    if (terms.length > 2000) return res.status(400).json({ ok: false, message: 'Terms text is too long (max 2000 characters)' });
    if (!Number.isFinite(dr) || dr < 0 || dr > 100) return res.status(400).json({ ok: false, message: 'Invalid discount rate' });

    // Prevent duplicate active participation
    const existing = await VendorLoyalty.findOne({ vendor: req.user.id, active: true });
    if (existing) return res.status(400).json({ ok: false, message: 'You already have an active loyalty participation' });

    const doc = await VendorLoyalty.create({ vendor: req.user.id, discountRate: dr, promoCode: promoCode || null, termsText: terms, active: true });

    // Notify academic users (students, staff, ta, professor) about new loyalty partner
    try {
      const targetRoles = [Roles.STUDENT, Roles.STAFF, Roles.TA, Roles.PROFESSOR];
      const users = await User.find({ role: { $in: targetRoles }, blocked: { $ne: true } }).select('_id firstName lastName email companyName').lean();
      if (users && users.length) {
        const vendorName = req.user.companyName || [req.user.firstName, req.user.lastName].filter(Boolean).join(' ') || req.user.email || 'A vendor';
        const shortTerms = terms.length > 200 ? terms.slice(0, 197) + '...' : terms;
        const promoText = promoCode ? ` • Promo: ${promoCode}` : '';
        const message = `New loyalty partner: ${vendorName} — ${dr}% off${promoText}. Terms: ${shortTerms}`;

        const notifications = users.map(u => ({
          message,
          recipientUser: u._id,
          meta: { vendorId: req.user.id, loyaltyId: doc._id }
        }));

        // Insert many notifications (non-blocking, but await to ensure delivery)
        await Notification.insertMany(notifications);
      }
    } catch (notifErr) {
      console.error('Failed to create loyalty notifications:', notifErr.message || notifErr);
    }

    res.json({ ok: true, loyalty: doc });
  } catch (e) { next(e); }
}

// POST /api/vendor/loyalty/cancel
export async function cancelLoyalty(req, res, next) {
  try {
    const doc = await VendorLoyalty.findOne({ vendor: req.user.id, active: true });
    if (!doc) return res.status(400).json({ ok: false, message: 'No active participation found' });
    doc.active = false;
    doc.cancelledAt = new Date();
    await doc.save();
    res.json({ ok: true });
  } catch (e) { next(e); }
}
