import User from '../models/User.js';
import Event from '../models/Event.js';

const ALLOWED = ['student', 'staff', 'ta', 'professor'];

export async function getFavorites(req, res) {
  try {
    const userId = req.user?._id;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const user = await User.findById(userId).populate({
      path: 'favorites',
      select: 'title description startAt endAt location type status'
    });

    return res.status(200).json({ favorites: user?.favorites || [] });
  } catch (err) {
    console.error('getFavorites error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function addFavorite(req, res) {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });
    if (!ALLOWED.includes((user.role || '').toString().toLowerCase())) return res.status(403).json({ message: 'Forbidden' });

    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const u = await User.findById(user._id);
    u.favorites = u.favorites || [];
    if (!u.favorites.some(f => f.toString() === eventId)) {
      u.favorites.push(event._id);
      await u.save();
    }

    // respond with populated favorites
    await u.populate({ path: 'favorites', select: 'title startAt endAt location type status' }).execPopulate?.();
    return res.status(200).json({ message: 'Added to favorites', favorites: u.favorites });
  } catch (err) {
    console.error('addFavorite error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function removeFavorite(req, res) {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });
    if (!ALLOWED.includes((user.role || '').toString().toLowerCase())) return res.status(403).json({ message: 'Forbidden' });

    const { eventId } = req.params;
    const u = await User.findById(user._id);
    u.favorites = (u.favorites || []).filter(f => f.toString() !== eventId);
    await u.save();

    await u.populate({ path: 'favorites', select: 'title startAt endAt location type status' }).execPopulate?.();
    return res.status(200).json({ message: 'Removed from favorites', favorites: u.favorites });
  } catch (err) {
    console.error('removeFavorite error', err);
    return res.status(500).json({ message: 'Server error' });
  }
}