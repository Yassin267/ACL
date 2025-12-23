import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from "react";
import * as me from "../../api/me.js";
import * as vendor from "../../api/vendor.js";
import * as payments from "../../api/payments.js";
import { useToast } from "../../context/ToastContext.jsx";
import PaymentModal from "../../components/PaymentModal.jsx";
import StripePaymentForm from "../../components/StripePaymentForm.jsx";
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/Spinner.jsx';
import dayjs from "dayjs";

export default function MyRequests(){
  const { showToast } = useToast();
  const [acc, setAcc] = useState([]);
  const [rest, setRest] = useState([]);
  const [paymentModal, setPaymentModal] = useState({ open: false, requestId: null, amount: 0 });
  const [stripeForm, setStripeForm] = useState({ open: false, clientSecret: null, requestId: null });
  const [loading, setLoading] = useState(false);
  const [registrationCounts, setRegistrationCounts] = useState({});
  const [expandedId, setExpandedId] = useState(null);

  const load = async () => {
    try{
      setLoading(true);
      const r = await me.vendorMyReqs();
      setAcc(r.accepted || []);
      setRest(r.pendingOrRejected || []);
    }catch(err){
      console.error('Failed to load requests:', err);
      showToast('Failed to load requests', 'error');
    }finally{
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  async function respond(id, action){
    await vendor.respondSuggestion(id, action).catch(()=>{});
    load();
  }

  async function cancel(id){
    try {
      await vendor.cancelRequest(id);
      showToast('Request canceled successfully', 'success');
      // Wait a moment for server to process, then reload with cache busting
      await new Promise(resolve => setTimeout(resolve, 500));
      await load();
    } catch (err) {
      const errorMsg = err?.response?.data?.message || err?.message || 'Failed to cancel request';
      showToast('Error: ' + errorMsg, 'error');
      console.error('Cancel error:', err);
    }
  }

  async function handlePayClick(request) {
    // TODO: determine amount from request type/details
    // For now, using a placeholder - should be linked to actual fee
    const amount = request.fee || 100; // placeholder amount
    setPaymentModal({ open: true, requestId: request._id, amount });
  }

  async function handleSendQRCodes(requestId) {
    try {
      const result = await vendor.sendQRCodes(requestId);
      showToast('QR codes sent to your email!', 'success');
      load();
    } catch (err) {
      const errorMsg = err?.response?.data?.message || err?.message || 'Unknown error';
      showToast('Failed to send QR codes: ' + errorMsg, 'error');
      console.error('QR code error:', err);
    }
  }

  async function handlePaymentMethod(method) {
    if (method === 'card') {
      setLoading(true);
      try {
        const result = await vendor.createPaymentIntent(paymentModal.requestId, paymentModal.amount);
        setStripeForm({ 
          open: true, 
          clientSecret: result.clientSecret, 
          requestId: paymentModal.requestId 
        });
        setPaymentModal({ open: false, requestId: null, amount: 0 });
      } catch (err) {
        showToast('Failed to create payment intent: ' + (err?.message || 'Unknown error'), 'error');
      } finally {
        setLoading(false);
      }
    } else if (method === 'wallet') {
      // TODO: implement wallet payment
      showToast('Wallet payment not yet implemented', 'info');
      setPaymentModal({ open: false, requestId: null, amount: 0 });
    }
  }

  async function handlePaymentSuccess(paymentIntent) {
    const requestId = stripeForm.requestId;
    setStripeForm({ open: false, clientSecret: null, requestId: null });
    try {
      // Confirm on server (useful when webhooks are not forwarded to local dev)
      await vendor.confirmPayment(requestId, paymentIntent.id);
      showToast('Payment confirmed and recorded', 'success');
    } catch (err) {
      console.error('Server confirm failed', err);
      showToast('Payment succeeded locally but server confirmation failed: ' + (err?.response?.data?.message || err?.message || 'Unknown'), 'warning');
    }
    load();
  }

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <h3 style={{display:'flex',alignItems:'center',gap:8}}>Accepted ✅ {loading && <Spinner size={14}/>}</h3>
        {acc.length === 0 && <div className="small muted">You don't have any accepted requests yet.</div>}
        <div style={{display:'flex',flexDirection:'column',gap:8,marginTop:8}}>
          {acc.map(r => (
            <Card key={r._id}>
              <div style={{display:'flex',alignItems:'center',gap:12,justifyContent:'space-between'}}>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700}}>{r.kind} — {r.companyName}</div>
                  {r.note && <div className="small" style={{marginTop:6}}>{r.note}</div>}
                </div>
                <button 
                  onClick={() => setExpandedId(expandedId === r._id ? null : r._id)}
                  style={{background:'none',border:'none',cursor:'pointer',padding:8}}
                >
                  <ChevronDown size={20} style={{transform: expandedId === r._id ? 'rotate(180deg)' : 'rotate(0deg)', transition:'transform 0.2s'}}/>
                </button>
              </div>

              {expandedId === r._id && (
                <div style={{marginTop:12,paddingTop:12,borderTop:'1px solid #eee'}}>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,fontSize:'14px'}}>
                    <div>
                      <strong>📍 Location:</strong> {r.locationCells?.join(', ') || 'N/A'}
                    </div>
                    <div>
                      <strong>📏 Size:</strong> {r.boothSize || 'N/A'}
                    </div>
                    <div>
                      <strong>📅 Start Date:</strong> {dayjs(r.startAt).format('YYYY-MM-DD HH:mm')}
                    </div>
                    <div>
                      <strong>⏱️ Duration:</strong> {r.durationWeeks || '?'} weeks
                    </div>
                    <div>
                      <strong>📌 End Date:</strong> {dayjs(r.startAt).add(r.durationWeeks,'week').format('YYYY-MM-DD')}
                    </div>
                    {r.kind === 'bazaar' && (
                      <div style={{fontSize:'12px',color:'var(--muted)',marginTop:'4px'}}>
                        ℹ️ Generate QR codes for your booth staff
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, alignItems:'center', marginTop: expandedId === r._id ? 12 : 0 }}>
                <Button variant="ghost" onClick={() => cancel(r._id)}>Cancel</Button>
                {r.kind === 'bazaar' && (
                  <Button variant="secondary" onClick={() => handleSendQRCodes(r._id)}>Send QR Codes</Button>
                )}
                {r.paid ? (
                  <span className="badge ok">Paid</span>
                ) : (
                  <Button variant="primary" onClick={() => handlePayClick(r)}>Pay</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Pending / Rejected ⏳/❌</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Kind</th>
              <th>Company</th>
              <th>Suggested</th>
              <th>Reply</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rest.map(r => (
              <tr key={r._id}>
                <td>{r.kind}</td>
                <td>{r.companyName}</td>
                <td>{r.lastSuggestedStartAt ? dayjs(r.lastSuggestedStartAt).format('YYYY-MM-DD') : '—'} ({r.lastSuggestedDurationWeeks || '?' }w)</td>
                <td>{r.vendorSuggestionResponse || '—'}</td>
                <td style={{ display: 'flex', gap: 8 }}>
                  {r.lastSuggestedStartAt && <>
                    <Button variant="secondary" onClick={() => respond(r._id,'accept')}>Accept</Button>
                    <Button variant="ghost" onClick={() => respond(r._id,'reject')}>Reject</Button>
                  </>}
                  <Button variant="ghost" onClick={() => cancel(r._id)}>Cancel</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaymentModal
        open={paymentModal.open}
        amount={paymentModal.amount}
        onClose={() => setPaymentModal({ open: false, requestId: null, amount: 0 })}
        onChoose={handlePaymentMethod}
      />

      {stripeForm.open && (
        <div className="cc-modal-overlay">
          <div className="cc-modal">
            <h3>Enter Card Details</h3>
            <StripePaymentForm
              clientSecret={stripeForm.clientSecret}
              onSuccess={handlePaymentSuccess}
              onCancel={() => setStripeForm({ open: false, clientSecret: null, requestId: null })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
