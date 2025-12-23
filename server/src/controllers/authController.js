import bcrypt from 'bcryptjs';
import validator from 'validator';
import { User, Roles } from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import { sendVerificationEmail, makeVerificationWindow, verifiedRedirectUrl } from '../utils/verification.js';

const isGuc = (email) => email.toLowerCase().endsWith('@guc.edu.eg');
const isStudentGuc = (email) => email.toLowerCase().endsWith('@student.guc.edu.eg');

function assertSignupByRole(body) {
  const { role } = body;
  if (!role) throw new Error('Role is required');
  switch (role) {
    case Roles.STUDENT:
      if (!isStudentGuc(body.email)) throw new Error('Student email must end with @student.guc.edu.eg');
      if (!body.studentId) throw new Error('studentId is required');
      if (!body.firstName || !body.lastName) throw new Error('First & last name required');
      return { mustVerifyMail: true, verified: false };
    case Roles.STAFF:
    case Roles.PROFESSOR:
      if (!isGuc(body.email)) throw new Error(`${role} email must end with @guc.edu.eg`);
      if (!body.staffId) throw new Error('staffId is required');
      if (!body.firstName || !body.lastName) throw new Error('First & last name required');
      return { mustVerifyMail: true, verified: false };
    case Roles.TA:
      if (!(isGuc(body.email) || isStudentGuc(body.email))) {
        throw new Error('TA email must be @guc.edu.eg or @student.guc.edu.eg');
      }
      if (!body.staffId) throw new Error('staffId is required');
      if (!body.firstName || !body.lastName) throw new Error('First & last name required');
      return { mustVerifyMail: true, verified: false };
    case Roles.VENDOR:
      if (!body.companyName) throw new Error('companyName is required');
      return { mustVerifyMail: false, verified: true };
    case Roles.EVENT_OFFICE:
    case Roles.ADMIN:
      if (!isGuc(body.email)) throw new Error('Email must end with @guc.edu.eg');
      return { mustVerifyMail: false, verified: true };
    default:
      throw new Error('Invalid role');
  }
}

export async function signup(req, res, next) {
  try {
    const { email, password, role } = req.body;
    if (!validator.isEmail(email || '')) throw new Error('Valid email required');
    if (!password || String(password).length < 6) throw new Error('Password >= 6 chars');

    const flags = assertSignupByRole(req.body);
    const hashed = await bcrypt.hash(password, 10);

    const user = await User.create({
      ...req.body,
      email: email.toLowerCase(),
      password: hashed,
      role,
      ...flags
    });

    // auto-verify flow (email link) for STUDENT
    if (user.role === Roles.STUDENT && user.mustVerifyMail) {
      const { token, expires } = makeVerificationWindow();
      user.emailVerificationToken = token;
      user.emailVerificationExpires = expires;
      await user.save();
      await sendVerificationEmail(user, token, { reason: 'signup' });
    }

    res.status(201).json({ message: 'Signed up', userId: user._id });
  } catch (err) {
    // Friendly handling for duplicate-email signup attempts
    if (err && (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000))) {
      return res.status(409).json({ message: 'Email already registered' });
    }
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const u = await User.findOne({ email: (email || '').toLowerCase() });
    if (!u) throw new Error('Invalid credentials');
    const ok = await bcrypt.compare(password || '', u.password);
    if (!ok) throw new Error('Invalid credentials');

    if (u.blocked) throw new Error('Account is blocked');

    const privileged = new Set([Roles.VENDOR, Roles.ADMIN, Roles.EVENT_OFFICE]);
    // Vendor accounts are auto-verified on creation, so bypass the check for them
    // Only require verification for admin and event_office accounts
    const requiresVerification = new Set([Roles.ADMIN, Roles.EVENT_OFFICE]);
    if (requiresVerification.has(u.role) && !u.verified) throw new Error('Account requires admin verification');

    if (u.mustVerifyMail && !u.verified) throw new Error('Please verify your email');

    const token = signToken({ id: u._id, role: u.role, email: u.email, firstName: u.firstName, lastName: u.lastName });
    
    // Set token as HttpOnly cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });
    
    res.json({ token, role: u.role });
  } catch (e) { next(e); }
}

export async function verifyEmail(req, res, next) {
  try {
    const { token } = req.params;
    const u = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() }
    });
    if (!u) throw new Error('Invalid/expired verification link');

    u.verified = true;
    u.emailVerificationToken = undefined;
    u.emailVerificationExpires = undefined;
    await u.save();

    return res.redirect(verifiedRedirectUrl());
  } catch (e) { next(e); }
}
