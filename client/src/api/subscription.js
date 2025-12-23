import { http } from './http';

/**
 * Get current subscription status
 */
export const getSubscriptionStatus = async () => {
  const response = await http.get('/subscription/status');
  return response.data;
};

/**
 * Subscribe with payment method
 * @param {'wallet' | 'card'} paymentMethod 
 */
export const subscribe = async (paymentMethod = 'wallet') => {
  const response = await http.post('/subscription/subscribe', { paymentMethod });
  return response.data;
};

/**
 * Create Stripe payment intent for subscription
 */
export const createSubscriptionIntent = async () => {
  const response = await http.post('/subscription/create-intent');
  return response.data;
};

/**
 * Confirm subscription after Stripe payment
 * @param {string} paymentIntentId 
 */
export const confirmSubscription = async (paymentIntentId) => {
  const response = await http.post('/subscription/confirm', { paymentIntentId });
  return response.data;
};

/**
 * Cancel subscription
 */
export const cancelSubscription = async () => {
  const response = await http.post('/subscription/cancel');
  return response.data;
};
