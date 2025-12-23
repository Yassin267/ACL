import { Event } from '../models/Event.js';
import { VendorRequest } from '../models/VendorRequest.js';
import { User, Roles } from '../models/User.js';
import { Registration } from '../models/Registration.js';

export async function listEvents(req, res, next) {
  try {
    const role = req.user?.role;
    const userId = req.user?._id;
    const now = new Date();
    const { type, location, date, sortBy = 'date' } = req.query;

    console.log('listEvents called:', { userId, role, type, location, date, sortBy });

    const base = {};
    const isPrivileged = [Roles.EVENT_OFFICE, Roles.ADMIN].includes(role);
    
    // For regular users: always show upcoming only
    if (!isPrivileged) {
      base.startAt = { $gt: now };
    } else {
      // For admin/EO: filter based on sortBy
      if (sortBy === 'date') {
        // "Nearest Upcoming" = show upcoming events only
        base.startAt = { $gt: now };
      } else if (sortBy === 'date-desc') {
        // "Past Events" = show past events only
        base.startAt = { $lt: now };
      }
    }

    // Apply filters
    if (type) {
      const types = String(type).split(',').map(s => s.trim()).filter(Boolean);
      if (types.length) base.type = { $in: types };
    }

    if (location) {
      base.location = new RegExp(String(location).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    if (date) {
      const targetDate = new Date(date);
      const nextDay = new Date(targetDate);
      nextDay.setDate(nextDay.getDate() + 1);
      base.startAt = { $gte: targetDate, $lt: nextDay };
    }

    // Apply sorting
    let sortObj = { startAt: 1 };  // default: ascending (closest upcoming first)
    if (sortBy === 'date-desc') sortObj = { startAt: -1 };  // furthest upcoming (reverse chronological)
    else if (sortBy === 'rating') sortObj = { 'ratings.score': -1 };
    else if (sortBy === 'created') sortObj = { createdAt: -1 };
    else if (sortBy === 'created-asc') sortObj = { createdAt: 1 };

    const events = await Event.find(base).sort(sortObj).lean();
    console.log('Found events:', events.length);
    
    // Get registration counts for capacity calculations
    const eventIds = events.map(e => e._id);
    const registrationCounts = await Registration.aggregate([
      { $match: { event: { $in: eventIds }, status: 'confirmed' } },
      { $group: { _id: '$event', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    registrationCounts.forEach(r => {
      countMap[r._id.toString()] = r.count;
    });
    
    // Add favorited status for authenticated users
    let userFavorites = [];
    if (userId) {
      const user = await User.findById(userId).select('favorites').lean();
      userFavorites = (user?.favorites || []).map(f => f.toString());
      console.log('User favorites:', userFavorites);
    }

    // Enforce role-based visibility: if an event specifies `visibleToRoles`, only users
    // whose role is included should see it (except admins and event office).

    const eventsWithFavorited = events
      .filter(ev => {
        if (isPrivileged) return true;
        if (!ev.visibleToRoles || !Array.isArray(ev.visibleToRoles) || ev.visibleToRoles.length === 0) return true;
        return !!(role && ev.visibleToRoles.map(String).includes(String(role)));
      })
      .map(ev => {
        const registeredCount = countMap[ev._id.toString()] || 0;
        const capacity = ev.capacity || 0;
        const spotsLeft = capacity > 0 ? Math.max(0, capacity - registeredCount) : null;
        const isFullyBooked = capacity > 0 && registeredCount >= capacity;
        
        // Flash sale: registration deadline within 24 hours AND not fully booked
        const deadlineDate = ev.registrationDeadline ? new Date(ev.registrationDeadline) : null;
        const hoursUntilDeadline = deadlineDate ? (deadlineDate - now) / (1000 * 60 * 60) : null;
        const isFlashSale = !!(deadlineDate && hoursUntilDeadline !== null && hoursUntilDeadline > 0 && hoursUntilDeadline <= 24 && !isFullyBooked);
        
        return {
          ...ev,
          favorited: userFavorites.includes(ev._id.toString()),
          registeredCount,
          spotsLeft,
          isFlashSale
        };
      });

    console.log('Returning events with favorited:', eventsWithFavorited.length);
    const flashSaleCount = eventsWithFavorited.filter(e => e.isFlashSale).length;
    if (flashSaleCount > 0) {
      console.log('⚡ Flash sale events:', flashSaleCount);
    }
    res.json(eventsWithFavorited);
  } catch (e) { 
    console.error('listEvents error:', e);
    next(e); 
  }
}

export async function getEvent(req, res, next) {
  try {
    const userId = req.user?._id;
    const event = await Event.findById(req.params.id)
      .populate('creator', 'firstName lastName email role')
      .populate('ratings.user', 'firstName lastName email')
      .populate('comments.user', 'firstName lastName email')
      .lean();
    if (!event) return res.status(404).json({ message: 'Not found' });

    // enforce visibility for single-event fetch
    const role = req.user?.role;
    const isPrivileged = [Roles.EVENT_OFFICE, Roles.ADMIN].includes(role);
    if (!isPrivileged && event.visibleToRoles && Array.isArray(event.visibleToRoles) && event.visibleToRoles.length > 0) {
      if (!(role && event.visibleToRoles.map(String).includes(String(role)))) {
        // do not reveal existence
        return res.status(404).json({ message: 'Not found' });
      }
    }

    // accepted vendors for bazaar
    let acceptedVendors = [];
    if (event.type === 'bazaar') {
      const reqs = await VendorRequest.find({
        kind: 'bazaar',
        bazaarEvent: event._id,
        status: 'accepted',
      })
        .select('companyName vendor')
        .populate('vendor', 'email companyName name')
        .lean();
      acceptedVendors = reqs.map(r => ({
        companyName: r.companyName || r.vendor?.companyName || '',
        vendorId: r.vendor?._id || null,
        vendorEmail: r.vendor?.email || null,
      }));
    }

    // Add favorited status
    let favorited = false;
    if (userId) {
      const user = await User.findById(userId).select('favorites').lean();
      favorited = (user?.favorites || []).some(f => f.toString() === event._id.toString());
    }

    res.json({ ...event, acceptedVendors, favorited });
  } catch (e) { next(e); }
}

export async function searchEvents(req, res, next) {
  try {
    const { q = '', type, prof, sortBy = 'date' } = req.query;
    const role = req.user?.role;
    const now = new Date();
    const rx = s => new RegExp(String(s).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const where = {};
    const isPrivilegedSearch = [Roles.EVENT_OFFICE, Roles.ADMIN].includes(role);
    
    // For regular users: always show upcoming only
    if (!isPrivilegedSearch) {
      where.startAt = { $gt: now };
    } else {
      // For admin/EO: filter based on sortBy
      if (sortBy === 'date') {
        // "Nearest Upcoming" = show upcoming events only
        where.startAt = { $gt: now };
      } else if (sortBy === 'date-desc') {
        // "Past Events" = show past events only
        where.startAt = { $lt: now };
      }
    }
    if (type) {
      const types = String(type).split(',').map(s => s.trim()).filter(Boolean);
      if (types.length) where.type = { $in: types };
    }

    const or = [];
    if (q) {
      const r = rx(q);
      or.push({ title: r }, { location: r }, { description: r }, { faculty: r }, { professors: r }, { type: r });
    }

    if (prof) {
      const pr = rx(prof);
      or.push({ professors: pr }, { faculty: pr });

      const profUsers = await User.find({ role: Roles.PROFESSOR, lastName: pr }).select('_id').lean();
      if (profUsers.length) {
        const profIds = profUsers.map(u => u._id);
        or.push({ type: 'workshop', creator: { $in: profIds } });
      }
    }

    if (or.length) where.$or = or;

    // Apply sorting
    let sortObj = { startAt: 1 };  // default: ascending (closest upcoming first)
    if (sortBy === 'date-desc') sortObj = { startAt: -1 };  // furthest upcoming (reverse chronological)
    else if (sortBy === 'rating') sortObj = { 'ratings.score': -1 };
    else if (sortBy === 'created') sortObj = { createdAt: -1 };
    else if (sortBy === 'created-asc') sortObj = { createdAt: 1 };

    const items = await Event.find(where).sort(sortObj).lean();
    res.json(items);
  } catch (e) { next(e); }
}

export async function rateEvent(req, res, next) {
  try {
    const { eventId } = req.params;
    const { score } = req.body;
    const userId = req.user._id;

    if (!score || score < 1 || score > 5) {
      return res.status(400).json({ message: 'Rating score must be between 1 and 5' });
    }

    // role restriction: only allowed academic roles may rate
    const role = String(req.user?.role || '').toLowerCase();
    const allowed = new Set(['student','staff','ta','professor']);
    if (!allowed.has(role)) return res.status(403).json({ message: 'Only students/staff/TA/professors may rate events' });

    // Require that the user registered and was marked attended
    const registration = await Registration.findOne({ event: eventId, user: userId });
    if (!registration) return res.status(403).json({ message: 'You must register and attend the event to rate it' });

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    // Allow rating if: (1) attended flag is true, OR (2) event has ended
    const now = new Date();
    const eventEnded = event.endAt && new Date(event.endAt) < now;
    if (!registration.attended && !eventEnded) {
      return res.status(403).json({ message: 'You must attend the event or wait until it ends to rate it' });
    }

    // Remove existing rating by user
    event.ratings = event.ratings.filter(r => !r.user.equals(userId));

    // Add new rating
    event.ratings.push({ user: userId, score });
    await event.save();

    res.json({ message: 'Rating added successfully', event });
  } catch (e) { next(e); }
}

export async function commentOnEvent(req, res, next) {
  try {
    const { eventId } = req.params;
    const { text } = req.body;
    const userId = req.user._id;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    // role restriction: only allowed academic roles may comment
    const role = String(req.user?.role || '').toLowerCase();
    const allowed = new Set(['student','staff','ta','professor']);
    if (!allowed.has(role)) return res.status(403).json({ message: 'Only students/staff/TA/professors may comment on events' });

    // Require that the user registered and was marked attended
    const registration = await Registration.findOne({ event: eventId, user: userId });
    if (!registration) return res.status(403).json({ message: 'You must register and attend the event to comment on it' });

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    // Allow commenting if: (1) attended flag is true, OR (2) event has ended
    const now = new Date();
    const eventEnded = event.endAt && new Date(event.endAt) < now;
    if (!registration.attended && !eventEnded) {
      return res.status(403).json({ message: 'You must attend the event or wait until it ends to comment on it' });
    }

    // Add new comment
    event.comments.push({ user: userId, text });
    await event.save();

    const savedEvent = await event.populate('comments.user', 'firstName lastName email');
    res.json({ message: 'Comment added successfully', event: savedEvent });
  } catch (e) { next(e); }
}

export async function getEventById(id) {
  return Event.findById(id).lean();
}
