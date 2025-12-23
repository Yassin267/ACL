import Stripe from 'stripe';
import { Registration } from '../models/Registration.js';
import { Event } from '../models/Event.js';
import { User } from '../models/User.js';
import { sendMail } from '../services/mailer.js';

const stripe = new Stripe(process.env.STRIPE_SECRET || '', { apiVersion: '2022-11-15' });

// Helper to check if event is in flash sale
function isEventFlashSale(event, registrationCount) {
  const now = new Date();
  const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const deadline = event.registrationDeadline ? new Date(event.registrationDeadline) : null;
  const capacity = event.capacity || Infinity;
  const isNotFullyBooked = registrationCount < capacity;
  
  return deadline && deadline > now && deadline <= oneDayFromNow && isNotFullyBooked;
}

// Helper to check if user has active subscription
function isUserSubscribed(user) {
  return user?.isSubscribed && user?.subscriptionEndDate && new Date() < new Date(user.subscriptionEndDate);
}

export async function createPaymentIntent(req, res, next) {
  try {
    const { eventId, registrationId } = req.body;
    
    // Check authentication
    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    const ev = await Event.findById(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    // Get user for subscription check
    const user = await User.findById(req.user._id);
    
    // determine fee robustly (like registration controller)
    let fee = 0;
    const hasPrice = ev.price != null;
    const hasRequiredBudget = ev.requiredBudget != null;
    
    if (hasPrice) fee = Number(ev.price);
    else if (hasRequiredBudget) fee = Number(ev.requiredBudget);
    else {
      const m = (ev.description || '').match(/Price:\s*([0-9\.,]+)/i);
      fee = m ? Number(m[1].replace(/,/g, '')) : 0;
    }

    // Get registration count for flash sale check
    const registrationCount = await Registration.countDocuments({ 
      event: eventId, 
      status: { $ne: 'cancelled' } 
    });

    // Apply discounts
    let originalFee = fee;
    let discountPercent = 0;
    let discountReason = null;
    
    const flashSale = isEventFlashSale(ev, registrationCount);
    const subscribed = isUserSubscribed(user);

    if (flashSale) {
      discountPercent = 20;
      discountReason = 'flash_sale';
      fee = fee * 0.8;
    } else if (subscribed) {
      discountPercent = 10;
      discountReason = 'subscriber';
      fee = fee * 0.9;
    }

    console.log('[createPaymentIntent] eventId=', String(ev._id), 'originalFee=', originalFee, 'discountPercent=', discountPercent, 'finalFee=', fee);

    if (fee <= 0) return res.status(400).json({ message: 'Event has no payable fee' });

    const amount = Math.round(fee * 100); // cents

    const pi = await stripe.paymentIntents.create({
      amount,
      currency: process.env.STRIPE_CURRENCY || 'usd',
      metadata: { 
        eventId: String(eventId), 
        registrationId: registrationId || '',
        originalAmount: Math.round(originalFee * 100),
        discountPercent: String(discountPercent),
        discountReason: discountReason || ''
      }
    });

    res.json({ 
      ok: true, 
      clientSecret: pi.client_secret, 
      paymentIntentId: pi.id,
      originalAmount: originalFee,
      finalAmount: fee,
      discountPercent,
      discountReason
    });
  } catch (e) { next(e); }
}

export async function handleWebhook(req, res, next) {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    if (webhookSecret) {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } else {
      // no secret provided (dev) — parse raw body
      event = req.body;
    }
  } catch (err) {
    console.log('⚠️  Webhook signature verification failed.', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object;
      const paymentIntentId = pi.id;
      // find registration by stripePaymentIntentId
      const reg = await Registration.findOne({ stripePaymentIntentId: paymentIntentId });
      if (reg && !reg.paid) {
        reg.paid = true;
        reg.amountPaid = (pi.amount_received || pi.amount) / 100;
        await reg.save();

        // send receipt email
        try {
          await sendMail(reg.email, 'Payment receipt', `<p>Thank you — we received your payment for event ${reg.event}.</p><p>Amount: ${(reg.amountPaid).toFixed(2)} ${process.env.STRIPE_CURRENCY||'USD'}</p>`);
        } catch (e) { console.log('Mail send failed', e.message); }
      }
    }

    res.json({ received: true });
  } catch (e) { next(e); }
}

export async function refundToWallet(registration, stripeRefundId, amount) {
  // credit user's wallet
  const user = await User.findById(registration.user);
  if (!user) return;
  user.walletBalance = (user.walletBalance || 0) + amount;
  await user.save();
}
