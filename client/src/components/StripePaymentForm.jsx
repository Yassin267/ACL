import React, { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Loader2, AlertCircle, Check } from 'lucide-react';

function Inner({ clientSecret, onSuccess, onCancel }){
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e){
    e.preventDefault();
    if(!stripe || !elements) return;
    
    setLoading(true);
    setMsg('');
    setError('');
    
    const card = elements.getElement(CardElement);
    
    try {
      const res = await stripe.confirmCardPayment(clientSecret, { 
        payment_method: { card } 
      });
      
      if(res.error){
        setError(res.error.message || 'Payment failed');
        setLoading(false);
        return;
      }
      
      if(res.paymentIntent && res.paymentIntent.status === 'succeeded'){
        setMsg('Payment successful!');
        setTimeout(() => {
          onSuccess(res.paymentIntent.id);
        }, 500);
      } else {
        setError('Payment status: ' + (res.paymentIntent?.status || 'unknown'));
      }
    } catch (err) {
      console.error('Payment error:', err);
      setError(err?.message || 'Payment failed');
    } finally {
      setLoading(false);
    }
  }

  const cardElementOptions = {
    style: {
      base: {
        fontSize: '16px',
        color: 'var(--ink)',
        '::placeholder': {
          color: 'var(--muted)',
        },
        iconColor: 'var(--accent)',
      },
      invalid: {
        color: 'var(--bad)',
        iconColor: 'var(--bad)',
      },
    },
  };

  return (
    <div className="stripe-form-container">
      <form onSubmit={handleSubmit}>
        <div className="card-element-wrapper">
          <CardElement options={cardElementOptions} />
        </div>
        
        {error && (
          <div className="stripe-message error-message">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
        
        {msg && (
          <div className="stripe-message success-message">
            <Check size={16} />
            <span>{msg}</span>
          </div>
        )}
        
        <div className="stripe-actions">
          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={!stripe || loading}
          >
            {loading ? (
              <>
                <Loader2 size={16} className="spinner" />
                Processing...
              </>
            ) : (
              'Pay Now'
            )}
          </button>
          <button 
            type="button" 
            className="btn btn-ghost" 
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export default function StripePaymentForm({ clientSecret, onSuccess, onCancel }){
  const publishable = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
  const stripePromise = loadStripe(publishable);
  
  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <Inner clientSecret={clientSecret} onSuccess={onSuccess} onCancel={onCancel} />
    </Elements>
  );
}

