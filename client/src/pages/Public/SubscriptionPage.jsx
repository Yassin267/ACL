import { useState, useEffect } from 'react';
import { getSubscriptionStatus, subscribe, cancelSubscription, createSubscriptionIntent, confirmSubscription } from '../../api/subscription';
import Spinner from '../../components/Spinner';
import StripePaymentForm from '../../components/StripePaymentForm';
import { Check, X, Sparkles, CreditCard, Wallet, AlertCircle } from 'lucide-react';
import './SubscriptionPage.css';

const SubscriptionPage = () => {
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [subscriptionData, setSubscriptionData] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showStripeModal, setShowStripeModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [clientSecret, setClientSecret] = useState(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const response = await getSubscriptionStatus();
      setSubscriptionData(response.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load subscription status');
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribeClick = () => {
    setError('');
    setSuccessMessage('');
    setShowPaymentModal(true);
  };

  const handlePaymentMethodChoice = async (method) => {
    setShowPaymentModal(false);
    
    if (method === 'wallet') {
      try {
        setActionLoading(true);
        setError('');
        const response = await subscribe('wallet');
        setSuccessMessage(response.message || 'Subscription activated successfully!');
        fetchStatus();
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to subscribe');
      } finally {
        setActionLoading(false);
      }
    } else {
      // Card payment - create payment intent
      try {
        setActionLoading(true);
        setError('');
        const response = await createSubscriptionIntent();
        setClientSecret(response.data.clientSecret);
        setShowStripeModal(true);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to initialize payment');
      } finally {
        setActionLoading(false);
      }
    }
  };

  const handleStripeSuccess = async (paymentIntentId) => {
    try {
      setActionLoading(true);
      const response = await confirmSubscription(paymentIntentId);
      setSuccessMessage(response.message || 'Subscription activated successfully!');
      setShowStripeModal(false);
      setClientSecret(null);
      fetchStatus();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to confirm subscription');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStripeCancel = () => {
    setShowStripeModal(false);
    setClientSecret(null);
    setError('');
  };

  const handleCancelClick = () => {
    setShowCancelModal(true);
  };

  const handleCancelConfirm = async () => {
    try {
      setActionLoading(true);
      setError('');
      setSuccessMessage('');
      setShowCancelModal(false);
      const response = await cancelSubscription();
      setSuccessMessage(response.message || 'Subscription cancelled successfully');
      fetchStatus();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel subscription');
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) return <Spinner />;

  const walletBalance = subscriptionData?.walletBalance || 0;
  const subscriptionPrice = subscriptionData?.subscriptionPrice || 9.99;
  const hasEnoughBalance = walletBalance >= subscriptionPrice;

  return (
    <div className="subscription-page page-hero">
      <div className="subscription-container">
        <div className="subscription-header-section">
          <Sparkles className="header-icon" />
          <h1>Premium Subscription</h1>
          <p className="subtitle">Unlock exclusive benefits and save on all events</p>
        </div>

        {/* Messages */}
        {error && (
          <div className="message-box error-box">
            <AlertCircle size={20} />
            <span>{error}</span>
            <button className="close-btn" onClick={() => setError('')}>
              <X size={16} />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="message-box success-box">
            <Check size={20} />
            <span>{successMessage}</span>
            <button className="close-btn" onClick={() => setSuccessMessage('')}>
              <X size={16} />
            </button>
          </div>
        )}

        <div className="subscription-card">
          <div className="price-section">
            <div className="price-tag">
              <span className="currency">$</span>
              <span className="amount">{subscriptionPrice.toFixed(2)}</span>
              <span className="period">/month</span>
            </div>
            <div className="price-description">30-day subscription period</div>
          </div>

          <div className="benefits-section">
            <h3><Check size={20} /> Subscriber Benefits</h3>
            <ul className="benefits-list">
              <li>
                <Check size={18} className="check-icon" />
                <div>
                  <strong>10% discount</strong> on all event registrations
                </div>
              </li>
              <li>
                <Check size={18} className="check-icon" />
                <div>
                  <strong>Priority booking</strong> for popular events
                </div>
              </li>
              <li>
                <Check size={18} className="check-icon" />
                <div>
                  <strong>Exclusive badge</strong> on your profile
                </div>
              </li>
              <li>
                <Check size={18} className="check-icon" />
                <div>
                  <strong>Early access</strong> to event announcements
                </div>
              </li>
              <li>
                <Check size={18} className="check-icon" />
                <div>
                  <strong>Cancel anytime</strong> - no commitment
                </div>
              </li>
            </ul>
          </div>

          {subscriptionData?.isSubscribed ? (
            <div className="subscription-status active-status">
              <div className="status-badge">
                <Check size={16} />
                Active Subscriber
              </div>
              <div className="status-details">
                <div className="detail-row">
                  <span className="detail-label">Started:</span>
                  <span className="detail-value">{formatDate(subscriptionData.subscriptionStartDate)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Renews:</span>
                  <span className="detail-value">{formatDate(subscriptionData.subscriptionEndDate)}</span>
                </div>
              </div>
              <button 
                className="btn btn-ghost cancel-btn"
                onClick={handleCancelClick}
                disabled={actionLoading}
              >
                {actionLoading ? 'Processing...' : 'Cancel Subscription'}
              </button>
            </div>
          ) : (
            <div className="subscription-status inactive-status">
              <button 
                className="btn btn-primary subscribe-btn"
                onClick={handleSubscribeClick}
                disabled={actionLoading}
              >
                {actionLoading ? 'Processing...' : 'Subscribe Now'}
              </button>
              
              <div className="wallet-info">
                <Wallet size={16} />
                <span>Your wallet balance: <strong>${walletBalance.toFixed(2)}</strong></span>
              </div>
            </div>
          )}
        </div>

        <div className="info-card">
          <div className="info-icon">💡</div>
          <div className="info-content">
            <strong>Smart Savings!</strong>
            <p>As a subscriber, you automatically get 10% off all event registrations. When flash sales are active (20% off), you'll get the best deal available!</p>
          </div>
        </div>
      </div>

      {/* Payment Method Modal */}
      {showPaymentModal && (
        <div className="cc-modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="cc-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Choose Payment Method</h3>
            <div className="muted">Amount: <span className="amount-display">${subscriptionPrice.toFixed(2)}</span></div>

            <div className="wallet-balance-display">
              <Wallet size={16} />
              <span>Wallet balance: <strong>${walletBalance.toFixed(2)}</strong></span>
            </div>

            <div className="modal-primary-actions">
              <button 
                className="btn btn-primary payment-method-btn" 
                onClick={() => handlePaymentMethodChoice('card')}
                disabled={actionLoading}
              >
                <CreditCard size={18} />
                Pay with Card
              </button>
              <button 
                className="btn btn-secondary payment-method-btn" 
                onClick={() => handlePaymentMethodChoice('wallet')}
                disabled={actionLoading || !hasEnoughBalance}
                title={!hasEnoughBalance ? 'Insufficient wallet balance' : ''}
              >
                <Wallet size={18} />
                Pay from Wallet
              </button>
            </div>

            {!hasEnoughBalance && (
              <div className="insufficient-warning">
                <AlertCircle size={16} />
                <span>Insufficient wallet balance. Please use card payment or add funds to your wallet.</span>
              </div>
            )}

            <div className="modal-actions">
              <button 
                className="btn btn-ghost" 
                onClick={() => setShowPaymentModal(false)}
                disabled={actionLoading}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stripe Payment Modal */}
      {showStripeModal && clientSecret && (
        <div className="cc-modal-overlay" onClick={handleStripeCancel}>
          <div className="cc-modal stripe-modal" onClick={(e) => e.stopPropagation()}>
            <h3>
              <CreditCard size={20} />
              Enter Card Details
            </h3>
            <div className="muted">Complete your subscription payment</div>
            
            <StripePaymentForm
              clientSecret={clientSecret}
              onSuccess={handleStripeSuccess}
              onCancel={handleStripeCancel}
            />
          </div>
        </div>
      )}

      {/* Cancel Subscription Confirmation Modal */}
      {showCancelModal && (
        <div className="cc-modal-overlay" onClick={() => setShowCancelModal(false)}>
          <div className="cc-modal" onClick={(e) => e.stopPropagation()}>
            <h3>
              <AlertCircle size={20} style={{ color: 'var(--warn)' }} />
              Cancel Subscription
            </h3>
            <div className="muted">Are you sure you want to cancel your subscription?</div>

            <div className="cancel-warning">
              <p>You will still have access to all subscriber benefits until your subscription end date.</p>
              <p>After that, your subscriber discount and benefits will no longer be available.</p>
            </div>

            <div className="modal-primary-actions">
              <button 
                className="btn btn-ghost" 
                onClick={() => setShowCancelModal(false)}
                disabled={actionLoading}
              >
                Keep Subscription
              </button>
              <button 
                className="btn" 
                style={{ background: 'var(--warn)', color: 'white' }}
                onClick={handleCancelConfirm}
                disabled={actionLoading}
              >
                {actionLoading ? 'Processing...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionPage;
