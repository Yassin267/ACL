import { User } from "../models/User.js";
import { sendEmail } from "../services/mailer.js";
import { makeVerificationWindow, sendVerificationEmail, buildVerifyLink, verifiedRedirectUrl } from "../utils/verification.js";

export async function sendUserVerificationEmail(userOrId) {
  const u = typeof userOrId === "string" ? await User.findById(userOrId) : userOrId;
  if (!u) throw new Error("User not found");
  if (!u.mustVerifyMail) return { ok: true, message: "User does not require verification" };

  const { token, expires } = makeVerificationWindow();
  u.emailVerificationToken = token;
  u.emailVerificationExpires = expires;
  await u.save();

  await sendVerificationEmail(u, token, { reason: 'resend' });
  return { ok: true };
}

export async function resendVerification(req, res, next) {
  try {
    const { email } = req.body || {};
    if (!email) throw new Error("Email is required");
    const u = await User.findOne({ email: String(email).toLowerCase() });
    if (!u) throw new Error("User not found");
    const out = await sendUserVerificationEmail(u);
    return res.json(out);
  } catch (e) { next(e); }
}

export async function devSendLink(req, res, next) {
  try {
    const { email } = req.params;
    const u = await User.findOne({ email: String(email).toLowerCase() });
    if (!u) throw new Error("User not found");

    const { token, expires } = makeVerificationWindow();
    u.emailVerificationToken = token;
    u.emailVerificationExpires = expires;
    await u.save();

    const link = buildVerifyLink(token);
    const role = String(u.role || '').toUpperCase();
    await sendEmail(
      u.email,
      `DEV: Verify your email (${role})`,
      `<p>Click to verify: <a href="${link}">${link}</a></p><p>Role: <b>${role}</b></p>`
    );
    res.json({ ok: true, link });
  } catch (e) { next(e); }
}

export async function verifyEmail(req, res, next) {
  try {
    const { token } = req.params;
    const u = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    });
    if (!u) throw new Error("Invalid/expired verification link");

    u.verified = true;
    u.emailVerificationToken = undefined;
    u.emailVerificationExpires = undefined;
    await u.save();

    return res.redirect(verifiedRedirectUrl());
  } catch (e) { next(e); }
}
