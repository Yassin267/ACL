import { User } from '../models/User.js';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET || '', { apiVersion: '2022-11-15' });

// Subscription price (in dollars)
export const SUBSCRIPTION_PRICE = 9.99;
export const SUBSCRIPTION_DURATION_DAYS = 30;

/**
 * @desc    Get current user's subscription status
 * @route   GET /api/subscription/status
 * @access  Private
 */
export async function getSubscriptionStatus(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('isSubscribed subscriptionStartDate subscriptionEndDate walletBalance');
    
    // Check if subscription has expired
    let isActive = user.isSubscribed;
    if (user.isSubscribed && user.subscriptionEndDate && new Date() > user.subscriptionEndDate) {
      // Subscription expired, update status
      user.isSubscribed = false;
      await user.save();
      isActive = false;
    }

    res.json({
      success: true,
      data: {
        isSubscribed: isActive,
        subscriptionStartDate: user.subscriptionStartDate,
        subscriptionEndDate: user.subscriptionEndDate,
        walletBalance: user.walletBalance,
        subscriptionPrice: SUBSCRIPTION_PRICE,
        durationDays: SUBSCRIPTION_DURATION_DAYS
      }
    });
  } catch (e) { next(e); }
}

/**
 * @desc    Subscribe user (deduct from wallet)
 * @route   POST /api/subscription/subscribe
 * @access  Private
 */
export async function subscribe(req, res, next) {
  try {
    const { paymentMethod } = req.body; // 'wallet' or 'card'
    const user = await User.findById(req.user._id);
    
    // Check if already subscribed and not expired
    if (user.isSubscribed && user.subscriptionEndDate && new Date() < user.subscriptionEndDate) {
      return res.status(400).json({ 
        success: false, 
        message: 'You already have an active subscription' 
      });
    }

    if (paymentMethod === 'wallet') {
      // Check wallet balance
      if ((user.walletBalance || 0) < SUBSCRIPTION_PRICE) {
        return res.status(400).json({ 
          success: false, 
          message: `Insufficient wallet balance. You need $${SUBSCRIPTION_PRICE.toFixed(2)} to subscribe. Current balance: $${(user.walletBalance || 0).toFixed(2)}` 
        });
      }

      // Deduct from wallet and activate subscription
      user.walletBalance = (user.walletBalance || 0) - SUBSCRIPTION_PRICE;
      user.isSubscribed = true;
      user.subscriptionStartDate = new Date();
      user.subscriptionEndDate = new Date(Date.now() + SUBSCRIPTION_DURATION_DAYS * 24 * 60 * 60 * 1000);
      
      await user.save();

      res.json({
        success: true,
        message: 'Subscription activated successfully!',
        data: {
          isSubscribed: user.isSubscribed,
          subscriptionStartDate: user.subscriptionStartDate,
          subscriptionEndDate: user.subscriptionEndDate,
          walletBalance: user.walletBalance
        }
      });
    } else {
      // Return payment intent for card payment
      return res.status(400).json({ 
        success: false, 
        message: 'Please use /api/subscription/create-intent for card payments' 
      });
    }
  } catch (e) { next(e); }
}

/**
 * @desc    Create Stripe payment intent for subscription
 * @route   POST /api/subscription/create-intent
 * @access  Private
 */
export async function createSubscriptionIntent(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    
    // Check if already subscribed and not expired
    if (user.isSubscribed && user.subscriptionEndDate && new Date() < user.subscriptionEndDate) {
      return res.status(400).json({ 
        success: false, 
        message: 'You already have an active subscription' 
      });
    }

    const amount = Math.round(SUBSCRIPTION_PRICE * 100); // cents

    const pi = await stripe.paymentIntents.create({
      amount,
      currency: process.env.STRIPE_CURRENCY || 'usd',
      metadata: { 
        userId: String(user._id),
        type: 'subscription',
        price: String(SUBSCRIPTION_PRICE)
      }
    });

    res.json({ 
      success: true,
      data: {
        clientSecret: pi.client_secret, 
        paymentIntentId: pi.id,
        amount: SUBSCRIPTION_PRICE
      }
    });
  } catch (e) { next(e); }
}

/**
 * @desc    Confirm subscription after Stripe payment
 * @route   POST /api/subscription/confirm
 * @access  Private
 */
export async function confirmSubscription(req, res, next) {
  try {
    const { paymentIntentId } = req.body;
    const user = await User.findById(req.user._id);
    
    // Verify payment with Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({ 
        success: false, 
        message: 'Payment not successful' 
      });
    }

    if (paymentIntent.metadata.type !== 'subscription' || paymentIntent.metadata.userId !== String(user._id)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid payment intent' 
      });
    }

    // Activate subscription
    user.isSubscribed = true;
    user.subscriptionStartDate = new Date();
    user.subscriptionEndDate = new Date(Date.now() + SUBSCRIPTION_DURATION_DAYS * 24 * 60 * 60 * 1000);
    
    await user.save();

    res.json({
      success: true,
      message: 'Subscription activated successfully!',
      data: {
        isSubscribed: user.isSubscribed,
        subscriptionStartDate: user.subscriptionStartDate,
        subscriptionEndDate: user.subscriptionEndDate
      }
    });
  } catch (e) { next(e); }
}

/**
 * @desc    Cancel subscription (no refund)
 * @route   POST /api/subscription/cancel
 * @access  Private
 */
export async function cancelSubscription(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    
    if (!user.isSubscribed) {
      return res.status(400).json({ 
        success: false, 
        message: 'You do not have an active subscription' 
      });
    }

    user.isSubscribed = false;
    await user.save();

    res.json({
      success: true,
      message: 'Subscription cancelled. You can still use benefits until the end date.',
      data: {
        isSubscribed: false,
        subscriptionEndDate: user.subscriptionEndDate
      }
    });
  } catch (e) { next(e); }
}
