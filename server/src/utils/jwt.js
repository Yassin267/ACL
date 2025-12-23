import jwt from "jsonwebtoken";
const { JWT_SECRET, JWT_EXPIRES } = process.env;

export function signToken(user) {
  if (!JWT_SECRET) throw new Error("Missing JWT_SECRET");
  const payload = {
    sub: String(user._id || user.id),
    id: String(user._id || user.id),
    role: user.role,
    email: user.email,
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    // NEW: include vendor company name so middleware can expose it
    companyName: user.companyName || "",
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES || "7d" });
}

export function verifyToken(token) {
  if (!JWT_SECRET) throw new Error("Missing JWT_SECRET");
  return jwt.verify(token, JWT_SECRET);
}
