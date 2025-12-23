import crypto from 'crypto';
import dayjs from 'dayjs';
import { sendMail } from '../services/mailer.js';

export function buildVerifyLink(token) {
  const base = process.env.SERVER_PUBLIC_URL || 'http://localhost:5002';
  return `${base}/api/auth/verify/${token}`;
}

export function verifiedRedirectUrl() {
  const client = process.env.CLIENT_URL || 'http://localhost:5173';
  return `${client}/login`;
}

export function makeVerificationWindow() {
  const token = crypto.randomBytes(24).toString('hex');
  const expires = dayjs().add(2, 'day').toDate();
  return { token, expires };
}

function prettyRole(r) {
  return String(r || '')
    .replace(/_/g, ' ')
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** Send verification email */
export async function sendVerificationEmail(user, token, opts = {}) {
  const link = buildVerifyLink(token);
  const roleLabel = prettyRole(user.role);
  const reason = opts.reason || 'signup';

  let subject = `Verify your email (${roleLabel})`;
  if (reason === 'role-change') subject = `Verify your email — role: ${roleLabel}`;
  if (reason === 'resend') subject = `Verification link (resend) — ${roleLabel}`;

  const reasonLine =
    reason === 'signup'
      ? `<p>This link was sent right after signup.</p>`
      : reason === 'role-change'
      ? `<p>Your role has been updated to <b>${roleLabel}</b>. Please verify your email to activate this role.</p>`
      : `<p>Here is your verification link again for your <b>${roleLabel}</b> account.</p>`;

  const html = `
    <h2>CampusConnect3</h2>
    <p>Hello ${user.displayName || user.email},</p>
    <p>Account role: <b>${roleLabel}</b></p>
    ${reasonLine}
    <p><a href="${link}">Click here to verify</a></p>
    <p>If the button doesn't work, use this link: ${link}</p>
  `;

  await sendMail(user.email, subject, html);
}
