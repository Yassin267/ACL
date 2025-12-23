import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function isAuthenticated(req, res, next) {
  const authHeader = req.headers.authorization || req.cookies?.token || '';
  const token = authHeader.replace('Bearer ', '').trim();
  if (!token) return res.status(401).json({ message: 'No token' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('-password');
    if (!user) return res.status(401).json({ message: 'Invalid token' });
    if (user.blocked) return res.status(403).json({ message: 'User is blocked' });
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

export function isAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
  if ((req.user.role || '').toLowerCase() !== 'admin') return res.status(403).json({ message: 'Admin required' });
  return next();
}

// compatibility aliases for different import styles used across the codebase
export const auth = isAuthenticated;
export { isAuthenticated as requireAuth }; // optional alias

export default { isAuthenticated, isAdmin, auth };
