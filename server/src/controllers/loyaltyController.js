import { VendorLoyalty } from '../models/VendorLoyalty.js';
import { User } from '../models/User.js';

// GET /api/loyalty/vendors
export async function listActiveLoyalty(req, res, next) {
  try {
    const rows = await VendorLoyalty.find({ active: true }).populate('vendor', 'companyName firstName lastName email').sort({ createdAt: -1 }).lean();
    const shaped = rows.map(r => {
      const v = r.vendor || {};
      const displayName = v.companyName || [v.firstName, v.lastName].filter(Boolean).join(' ') || v.email || 'Vendor';
      return {
        id: String(r._id),
        vendorId: v._id ? String(v._id) : null,
        displayName,
        discountRate: r.discountRate,
        promoCode: r.promoCode || null,
        termsText: r.termsText || null,
        appliedAt: r.createdAt
      };
    });
    res.json({ ok: true, vendors: shaped });
  } catch (e) { next(e); }
}
