import { Roles } from '../models/User.js';

export function requireRole(...allowed) {
  const allowedLower = allowed
    .filter(r => r != null)          // remove undefined/null
    .map(r => r.toString().toLowerCase());

  return (req, res, next) => {
    const role = (req.user?.role || "").toString().toLowerCase();
    if (!role) return res.status(401).json({ message: "Unauthorized" });
    if (!allowedLower.includes(role)) return res.status(403).json({ message: "Forbidden: insufficient role" });
    next();
  };
}

export { Roles };
export default requireRole;