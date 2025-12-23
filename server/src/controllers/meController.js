import dayjs from 'dayjs';
import { Roles, User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { GymSession } from '../models/GymSession.js';
import { CourtReservation } from '../models/CourtReservation.js';
import { Registration } from '../models/Registration.js';
import { VendorRequest } from '../models/VendorRequest.js';
import { Notification } from '../models/Notification.js';

export async function myDashboard(req, res, next) {
  try {
    const role = req.user?.role;
    const today = dayjs().startOf('day');
    const t0 = today.toDate();
    const t1 = today.endOf('day').toDate();

    const commonTodayEvents = await Event.find({ startAt: { $gte: t0, $lte: t1 } }).sort({ startAt: 1 }).lean();
    const todayGym = await GymSession.find({ date: { $gte: t0, $lte: t1 } }).sort({ date: 1 }).lean();

    if (role === Roles.ADMIN) {
      const [users, regs, events] = await Promise.all([
        User.find().lean(),
        Registration.countDocuments(),
        Event.countDocuments({ startAt: { $gt: new Date() } })
      ]);
      const stats = {
        usersTotal: users.length,
        usersBlocked: users.filter(u => u.blocked).length,
        usersUnverified: users.filter(u => !u.verified).length,
        regsTotal: regs,
        upcomingEvents: events
      };
      return res.json({ role, stats, today: { events: commonTodayEvents } });
    }

    if (role === Roles.VENDOR) {
      const accepted = await VendorRequest.find({ vendor: req.user.id, status: 'accepted' })
        .select('_id kind bazaarEvent').lean();
      const bazaarIds = accepted.filter(x => x.kind === 'bazaar' && x.bazaarEvent).map(x => x.bazaarEvent);
      const platformReqIds = accepted.filter(x => x.kind === 'platform').map(x => x._id);

      const vendorEvents = await Event.find({
        $or: [
          { _id: { $in: bazaarIds } },
          { type: 'platform', vendorRequestRef: { $in: platformReqIds } }
        ],
        startAt: { $gte: t0, $lte: t1 }
      }).sort({ startAt: 1 }).lean();

      return res.json({ role, today: { events: vendorEvents } });
    }

    // Academics, EO
    const regMine = await Registration.find({ user: req.user.id }).populate('event').lean();
    const todayMyCourts = await CourtReservation.find({
      user: req.user.id, startAt: { $gte: t0, $lte: t1 }
    }).select('type startAt endAt').sort({ startAt: 1 }).lean();

    const upcoming = regMine.filter(r => r.event && r.event.startAt > new Date());
    return res.json({
      role,
      today: {
        events: commonTodayEvents,
        gym: role !== Roles.ADMIN && role !== Roles.VENDOR ? todayGym : [],
        myCourts: role === Roles.STUDENT ? todayMyCourts : []
      },
      myUpcomingRegistrations: upcoming
    });
  } catch (e) { next(e); }
}

export async function myVendorRequests(req, res, next) {
  try {
    const reqs = await VendorRequest.find({ vendor: req.user.id }).sort({ createdAt: -1 }).lean();
    const accepted = reqs.filter(r => r.status === 'accepted');
    const pendingOrRejected = reqs.filter(r => r.status === 'pending');
    
    // Prevent caching
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    
    res.json({ accepted, pendingOrRejected });
  } catch (e) { next(e); }
}

export async function myFavorites(req, res, next) {
  try {
    const me = await User.findById(req.user.id)
      .populate({
        path: 'favorites',
        select: 'title description startAt endAt location type status ratings comments creator'
      })
      .lean();
    
    const favorites = (me?.favorites || []).map(ev => ({
      ...ev,
      favorited: true
    }));
    
    res.json({ favorites });
  } catch (e) { next(e); }
}

export async function myProfile(req, res, next) {
  try {
    const me = await User.findById(req.user.id).select('-password -__v').lean();
    if (!me) return res.status(404).json({ message: 'User not found' });
    res.json({ user: me });
  } catch (e) { next(e); }
}

export async function myNotifications(req, res, next) {
  try {
    const uid = req.user.id;
    const notes = await Notification.find({ recipientUser: uid }).sort({ createdAt: -1 }).lean();
    res.json({ notifications: notes });
  } catch (e) { next(e); }
}

export async function markNotificationRead(req, res, next) {
  try {
    const uid = req.user.id;
    const id = req.params.id;
    const n = await Notification.findOne({ _id: id, recipientUser: uid });
    if (!n) return res.status(404).json({ message: 'Not found' });
    n.read = true;
    await n.save();
    res.json({ ok: true });
  } catch (e) { next(e); }
}
