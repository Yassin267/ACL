import React from 'react';
import { useAuth } from '../auth/AuthContext.jsx';

export default function PaymentModal({ open, onClose, onChoose, amount }){
  if(!open) return null;

  const showAmount = Number.isFinite(Number(amount));
  const displayAmount = showAmount ? Number(amount).toFixed(2) : '—';
  const currency = import.meta.env.VITE_STRIPE_CURRENCY || 'USD';

  const { user } = useAuth();
  const walletBal = Number(user?.walletBalance || 0);
  const walletSufficient = !showAmount || walletBal >= Number(displayAmount);

  return (
    <div className="cc-modal-overlay">
      <div className="cc-modal" role="dialog" aria-modal="true" aria-label="Choose payment method">
        <h3>Choose payment method</h3>
        <div className="muted">Amount: <span className="amount-display">{displayAmount} {showAmount ? currency : ''}</span></div>

        <div className="small muted">Wallet balance: <strong>${walletBal.toFixed(2)}</strong></div>

        <div className="modal-primary-actions">
          <button className="btn btn-primary" type="button" onClick={()=>onChoose('card')}>Pay with Card</button>
          <button className="btn btn-secondary" type="button" onClick={()=>onChoose('wallet')} disabled={!walletSufficient} aria-disabled={!walletSufficient} title={!walletSufficient? 'Insufficient wallet balance':''}>
            Pay from Wallet
          </button>
        </div>

        <div className="modal-actions">
          <div className="small muted">Select a payment method to continue</div>
          <div>
            <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
