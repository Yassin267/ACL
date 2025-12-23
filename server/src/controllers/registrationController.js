import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';

const ACADEMIC = new Set(['student', 'staff', 'ta', 'professor']);

async function promoteNextWaitlisted(eventDoc) {
  const eventId = eventDoc?._id || eventDoc;
  const next = await Registration.findOne({ event: eventId, status: 'waitlisted' }).sort({ createdAt: 1 });
  if (!next) return null;

  next.status = 'registered';
  next.paymentMethod = 'none';
  next.paid = false;
  await next.save();

  // in-app notification + email to promoted user
  try {
    const title = eventDoc?.title || 'event';
    const { Notification } = await import('../models/Notification.js');
    await Notification.create({
      message: `Spot opened for "${title}" — you are now registered`,
      recipientUser: next.user,
      meta: { eventId: eventId, status: 'promoted_from_waitlist' }
    });
  } catch (e) { console.log('[promoteNextWaitlisted] notification failed', e.message); }

  try {
    const title = eventDoc?.title || 'event';
    await (await import('../services/mailer.js')).sendMail(next.email, `Spot opened for ${title}`, `<p>A spot opened for <strong>${title}</strong>. You are now registered. Please check the event page for details.</p>`);
  } catch (e) {
    console.log('[promoteNextWaitlisted] mail failed', e.message);
  }

  return next;
}

export async function createReg(req, res, next) {
  try {
    const userId = req.user?.id;
    const role = String(req.user?.role || '').toLowerCase();
    if (!userId) throw new Error('Not allowed');

    const { eventId, idNumber, paymentMethod } = req.body;
    const ev = await Event.findById(eventId);
    if (!ev) throw new Error('Event not found');
    if (!['workshop', 'trip', 'bazaar', 'conference'].includes(ev.type))
      throw new Error('Registration not allowed for this event');

    // Enforce role-based registration eligibility when configured on the event.
    if (ev.registerableRoles && Array.isArray(ev.registerableRoles) && ev.registerableRoles.length > 0) {
      if (!ev.registerableRoles.map(String).includes(String(role))) {
        return res.status(403).json({ message: 'You are not allowed to register for this event' });
      }
    } else {
      // default behavior: only academic roles may register
      if (!ACADEMIC.has(role)) throw new Error('Not allowed');
    }

    if (role === 'professor' && ev.type === 'workshop' && String(ev.creator) === String(userId)) {
      throw new Error('You cannot register for your own workshop');
    }

    const now = new Date();
    if (ev.registrationDeadline && now > ev.registrationDeadline) throw new Error('Registration deadline passed');
    if (now >= ev.startAt) throw new Error('Event already started');

    const registeredCount = await Registration.countDocuments({ event: ev._id, status: 'registered' });
    const existing = await Registration.findOne({ event: ev._id, user: userId });
    if (existing) {
      if (existing.status === 'waitlisted') {
        const position = await Registration.countDocuments({ event: ev._id, status: 'waitlisted', createdAt: { $lte: existing.createdAt } });
        return res.json({ ok: true, waitlisted: true, position });
      }
      return res.json({ ok: true, message: 'Already registered' });
    }

    const isFull = ev.capacity && registeredCount >= ev.capacity;
    if (isFull) {
      if (req.body.joinWaitlist) {
        const position = (await Registration.countDocuments({ event: ev._id, status: 'waitlisted' })) + 1;
        const wait = await Registration.create({
          event: ev._id,
          user: userId,
          name: req.user.firstName || req.user.lastName ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : req.user.email,
          email: req.user.email,
          idNumber: idNumber || '',
          status: 'waitlisted',
          paid: false,
          amountPaid: 0,
          paymentMethod: 'none'
        });
        console.log('[createReg] added to waitlist', String(wait._id), 'pos', position);
        return res.status(201).json({ ok: true, waitlisted: true, position });
      }
      return res.status(409).json({ message: 'Event is full', waitlistAvailable: true });
    }

    // determine fee: prefer explicit `price`, then `requiredBudget`, fallback to description parsing
    let fee = 0;
    const hasPrice = ev.price != null;
    const hasRequiredBudget = ev.requiredBudget != null;
    if (hasPrice) fee = Number(ev.price);
    else if (hasRequiredBudget) fee = Number(ev.requiredBudget);
    else {
      // try to parse "Price: X" from description when no explicit fields provided
      const m = (ev.description || '').match(/Price:\s*([0-9\.,]+)/i);
      fee = m ? Number(m[1].replace(/,/g, '')) : 0;
    }

    console.log('[createReg] event has requiredBudget=', ev.requiredBudget, 'price=', ev.price, 'computed fee=', fee);

    console.log('[createReg] eventId=', String(ev._id), 'fee=', fee, 'paymentMethod=', paymentMethod);

    // wallet payment: deduct and create registration marked paid
    if (paymentMethod === 'wallet') {
      const user = await (await import('../models/User.js')).User.findById(userId);
      console.log('[createReg] user walletBalance=', user?.walletBalance);
      if (!user) throw new Error('User not found');
      // if fee > 0 require sufficient balance
      if (fee > 0 && ((user.walletBalance || 0) < fee)) throw new Error('Insufficient wallet balance');
      if (fee > 0) user.walletBalance = (user.walletBalance || 0) - fee;
      // record transaction on user
      try {
        user.transactions = user.transactions || [];
        user.transactions.push({
          amount: -(fee || 0),
          type: 'event_payment',
          description: `Payment for ${ev.title || String(ev._id)}`,
          event: ev._id,
          status: 'ok',
          sourceId: `wallet_reg_${Date.now()}`
        });
      } catch (e) { console.log('tx push failed', e.message); }
      await user.save();

      const reg = await Registration.create({
        event: ev._id,
        user: userId,
        name: req.user.firstName || req.user.lastName ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : req.user.email,
        email: req.user.email,
        idNumber: idNumber || '',
        status: 'registered',
        paid: true,
        amountPaid: fee,
        paymentMethod: 'wallet'
      });

      console.log('[createReg] created wallet registration id=', String(reg._id));
      // send receipt
      try { await (await import('../services/mailer.js')).sendMail(req.user.email, 'Payment receipt', `<p>Payment received: ${fee} ${process.env.STRIPE_CURRENCY||'USD'}</p>`); } catch(e){ console.log('Mail error', e.message); }

      return res.status(201).json({ ok: true, id: reg._id });
    }

    // card payment: create a registration in pending state and return indication for client
    if (paymentMethod === 'card') {
      // If client provided a stripePaymentIntentId it means payment already succeeded (or was handled)
      if (req.body.stripePaymentIntentId) {
        const Stripe = (await import('stripe')).default;
        const stripe = new Stripe(process.env.STRIPE_SECRET || '');
        const intent = await stripe.paymentIntents.retrieve(req.body.stripePaymentIntentId);
        if (!intent) throw new Error('Payment intent not found');
        if (intent.status !== 'succeeded') throw new Error('Payment not completed');

        // create registration and mark paid
        const regPaid = await Registration.create({
          event: ev._id,
          user: userId,
          name: req.user.firstName || req.user.lastName ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : req.user.email,
          email: req.user.email,
          idNumber: idNumber || '',
          status: 'registered',
          paid: true,
          amountPaid: (intent.amount_received || intent.amount) / 100,
          paymentMethod: 'card',
          stripePaymentIntentId: intent.id
        });

        // send receipt email for card payment (client-confirmed flow)
        try {
          await (await import('../services/mailer.js')).sendMail(req.user.email, 'Payment receipt', `<p>Thank you — we received your payment for event ${ev.title || ev._id}.</p><p>Amount: ${(((intent.amount_received || intent.amount) / 100)).toFixed(2)} ${process.env.STRIPE_CURRENCY||'USD'}</p>`);
        } catch (e) { console.log('[createReg] mail send failed', e.message); }

        // record transaction on user to reflect successful card payment
        try {
          const UserModel = (await import('../models/User.js')).User;
          const u = await UserModel.findById(userId);
          if (u) {
            u.transactions = u.transactions || [];
            u.transactions.push({
              amount: -(((intent.amount_received || intent.amount) / 100) || 0),
              type: 'event_payment',
              description: `Card payment for ${ev.title || String(ev._id)}`,
              event: ev._id,
              status: 'ok',
              sourceId: `stripe_pi_${intent.id}`
            });
            await u.save();
          }
        } catch (e) { console.log('[createReg] tx record failed', e.message); }

        return res.status(201).json({ ok: true, id: regPaid._id });
      }

      // fallback: previous flow where we created a pending registration and PaymentIntent
      if (fee <= 0) {
        const regFree = await Registration.create({
          event: ev._id,
          user: userId,
          name: req.user.firstName || req.user.lastName ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : req.user.email,
          email: req.user.email,
          idNumber: idNumber || '',
          status: 'registered',
          paid: true,
          amountPaid: 0,
          paymentMethod: 'card'
        });
        return res.status(201).json({ ok: true, id: regFree._id });
      }

      // create registration in DB as pending (stripePaymentIntentId saved later)
      const reg = await Registration.create({
        event: ev._id,
        user: userId,
        name: req.user.firstName || req.user.lastName ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : req.user.email,
        email: req.user.email,
        idNumber: idNumber || '',
        status: 'registered',
        paid: false,
        amountPaid: 0,
        paymentMethod: 'card'
      });

      // create PaymentIntent via stripe
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET || '');
      const pi = await stripe.paymentIntents.create({
        amount: Math.round(fee * 100),
        currency: process.env.STRIPE_CURRENCY || 'usd',
        metadata: { eventId: String(ev._id), registrationId: String(reg._id) }
      });

      // store paymentIntent id on registration
      reg.stripePaymentIntentId = pi.id;
      await reg.save();

      console.log('[createReg] created pending registration id=', String(reg._id), 'paymentIntentId=', pi.id, 'clientSecretExists=', !!pi.client_secret);

      return res.json({ ok: true, registrationId: reg._id, clientSecret: pi.client_secret, paymentIntentId: pi.id });
    }

    // default: create registration without payment
    const reg = await Registration.create({
      event: ev._id,
      user: userId,
      name: req.user.firstName || req.user.lastName ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() : req.user.email,
      email: req.user.email,
      idNumber: idNumber || '',
      status: 'registered',
      paymentMethod: paymentMethod === 'free' ? 'free' : 'none'
    });

    res.status(201).json({ ok: true, id: reg._id });
  } catch (e) { next(e); }
}

export async function refundReg(req, res, next) {
  try {
    const userId = req.user?.id;
    const reg = await Registration.findById(req.params.id).populate('event');
    if (!reg) return res.status(404).json({ message: 'Not found' });
    if (String(reg.user) !== String(userId)) throw new Error('Not yours');

    const now = new Date();
    const start = new Date(reg.event.startAt);
    const ms14days = 14 * 24 * 3600 * 1000;
    if ((start - now) < ms14days) throw new Error('Cancellation window expired (must be at least 14 days before event)');

    if (reg.refunded) throw new Error('Already refunded');

    // wallet refund
    if (reg.paymentMethod === 'wallet') {
      const UserModel = (await import('../models/User.js')).User;
      const user = await UserModel.findById(userId);
      user.walletBalance = (user.walletBalance || 0) + (reg.amountPaid || 0);
      // record refund transaction
      try {
        user.transactions = user.transactions || [];
        user.transactions.push({
          amount: +(reg.amountPaid || 0),
          type: 'refund',
          description: `Refund for ${reg.event?.title || reg.event || String(reg._id)}`,
          event: reg.event,
          status: 'ok',
          sourceId: `refund_reg_${String(reg._id)}_${Date.now()}`
        });
      } catch (e) { console.log('[refundReg] tx push failed', e.message); }
      await user.save();

      const refundAmount = reg.amountPaid || 0;

      // send email
      try { await (await import('../services/mailer.js')).sendMail(req.user.email, 'Refund processed', `<p>Your refund of ${refundAmount.toFixed(2)} has been credited to your wallet.</p>`); } catch(e){ }

      // delete registration after refund
      console.log('[refundReg] deleting registration', String(reg._id));
      const delRes = await Registration.deleteOne({ _id: reg._id });
      console.log('[refundReg] delete result', delRes);

      await promoteNextWaitlisted(reg.event);

      return res.json({ ok: true, refundAmount });
    }

    // card refund: create refund and credit wallet
    if (reg.paymentMethod === 'card' && reg.stripePaymentIntentId) {
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET || '');

      // create refund by payment_intent
      const refund = await stripe.refunds.create({ payment_intent: reg.stripePaymentIntentId });

      // credit to wallet
      const amount = (reg.amountPaid || 0);
      const UserModel = (await import('../models/User.js')).User;
      const user = await UserModel.findById(userId);
      user.walletBalance = (user.walletBalance || 0) + amount;
      try {
        user.transactions = user.transactions || [];
        user.transactions.push({
          amount: +(amount || 0),
          type: 'refund',
          description: `Refund processed for ${reg.event?.title || reg.event || String(reg._id)}`,
          event: reg.event,
          status: 'ok',
          sourceId: `stripe_refund_${Date.now()}`
        });
      } catch (e) { console.log('[refundReg] tx push failed', e.message); }
      await user.save();

      reg.refunded = true;
      reg.refundAmount = amount;
      reg.refundAt = new Date();
      await reg.save();

      try { await (await import('../services/mailer.js')).sendMail(req.user.email, 'Refund processed', `<p>Your refund of ${amount.toFixed(2)} has been credited to your wallet.</p>`); } catch(e){ }

      // delete registration after refund
      console.log('[refundReg] deleting registration', String(reg._id));
      const delRes2 = await Registration.deleteOne({ _id: reg._id });
      console.log('[refundReg] delete result', delRes2);

      await promoteNextWaitlisted(reg.event);

      return res.json({ ok: true, refundId: refund.id, refundAmount: amount });
    }

    // free / none payment: just delete registration and free the spot
    if (reg.paymentMethod === 'free' || reg.paymentMethod === 'none' || (reg.amountPaid || 0) === 0) {
      const evId = reg.event;
      await Registration.deleteOne({ _id: reg._id });
      await promoteNextWaitlisted(evId);
      return res.json({ ok: true, refundAmount: 0 });
    }

    throw new Error('Cannot refund this registration');
  } catch (e) { next(e); }
}

export async function deleteReg(req, res, next) {
  try {
    const userId = req.user?.id;
    const reg = await Registration.findById(req.params.id).populate('event');
    if (!reg) return res.status(404).json({ message: 'Not found' });
    if (String(reg.user) !== String(userId)) throw new Error('Not yours');
    if (new Date() >= reg.event.startAt) throw new Error('Event started');
    await reg.deleteOne();
    await promoteNextWaitlisted(reg.event);
    res.json({ ok: true });
  } catch (e) { next(e); }
}

export async function myRegistrations(req, res, next) {
  try {
    const uid = req.user?.id;
    const regs = await Registration.find({ user: uid }).populate('event').lean();

    const now = new Date();
    const upcoming = [];
    const past = [];
    const waitlisted = [];

    regs.forEach(r => {
      if (r.status === 'waitlisted') {
        waitlisted.push(r);
        return;
      }
      if (r.event?.endAt && r.event.endAt < now) past.push(r);
      else upcoming.push(r);
    });
    res.json({ upcoming, past, waitlisted });
  } catch (e) { next(e); }
}
