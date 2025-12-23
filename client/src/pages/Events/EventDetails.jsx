import { useEffect, useState } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import * as api from "../../api/events.js";
import * as reg from "../../api/registrations.js";
import { Academic } from "../../utils/role.js";
import PlatformGrid from "../../components/PlatformGrid.jsx";
import StripePaymentForm from "../../components/StripePaymentForm.jsx";
import * as paymentsApi from '../../api/payments.js';
import * as eo from '../../api/eo.js';
import { fmtDT } from "../../utils/format.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { CreditCard, Wallet, AlertCircle, Trash2 } from 'lucide-react';
import { useToast } from "../../context/ToastContext.jsx";

const typeEmoji = { workshop:'🎓', trip:'🚌', bazaar:'🛍️', platform:'🧱', conference:'🧪' };

export default function EventDetails(){
  const { id } = useParams();
  const location = useLocation();
  const { showToast } = useToast();
  const [ev, setEv] = useState(null);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [userRating, setUserRating] = useState(null);
  const [isAttended, setIsAttended] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showStripeModal, setShowStripeModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [commentToDelete, setCommentToDelete] = useState(null);
  const [stripeClientSecret, setStripeClientSecret] = useState(null);
  const [pendingRegId, setPendingRegId] = useState(null);
  const [regSuccess, setRegSuccess] = useState(null);
  const [waitlistOffer, setWaitlistOffer] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const userRoleAllowed = user && ['student','staff','ta','professor'].includes(String(user.role || '').toLowerCase());
  const isEOorAdmin = user && (String(user.role || '').toLowerCase() === 'events_office' || String(user.role || '').toLowerCase() === 'admin');
  const qs = new URLSearchParams(location.search);
  const forceStars = qs.get('forceStars') === '1'; // debug override: add ?forceStars=1 to the URL to force-show stars
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({ title:'', startAt:'', endAt:'', location:'', description:'', type:'', price:'', capacity:'', registrationDeadline:'', fullAgenda:'', website:'' });

  useEffect(() => {
    if (!id) return;
    
    async function fetchAll() {
      try {
        setLoading(true);
        const token = sessionStorage.getItem('cc3_token');
        
        // Fetch event
        const eventRes = await fetch(`http://localhost:5002/api/events/${id}`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const event = await eventRes.json();
        console.log('Fetched event from API:', event);
        
        // Fetch comments
        const commentsRes = await fetch(`http://localhost:5002/api/comments/events/${id}`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const { comments } = await commentsRes.json();

        // Check registrations for this user to determine if they attended (past) or were registered
        // We consider both upcoming and past registrations as evidence of attendance/registration
        let attended = false;
        try {
          const regsRes = await fetch(`http://localhost:5002/api/registrations/mine`, { headers: token ? { 'Authorization': `Bearer ${token}` } : {} });
          const regsJson = await regsRes.json();
          // server returns { upcoming, past }
          const upcoming = Array.isArray(regsJson.upcoming) ? regsJson.upcoming : [];
          const past = Array.isArray(regsJson.past) ? regsJson.past : [];
          const allRegs = [...upcoming, ...past, ...(Array.isArray(regsJson) ? regsJson : [])];
          attended = allRegs.some(r => String(r.event?._id || r.event) === String(id));
        } catch (e) {
          console.warn('Failed to fetch registrations for attendance check', e);
        }

        // Set ALL at once
        setEv({ ...event, comments });
        // prefill form for edit (convert to datetime-local inputs)
        const conv = (dt)=>{ if(!dt) return ''; const d=new Date(dt); const off=d.getTimezoneOffset(); const local=new Date(d.getTime()-off*60000); return local.toISOString().slice(0,16); };
        setForm(prev => ({
          ...prev,
          title: event.title || '',
          startAt: conv(event.startAt),
          endAt: conv(event.endAt),
          location: event.location || '',
          description: event.description || '',
          type: event.type || '',
          price: event.price || event.requiredBudget || '',
          capacity: event.capacity || '',
          registrationDeadline: conv(event.registrationDeadline),
          fullAgenda: event.fullAgenda || '',
          website: event.website || ''
        }));
        setIsAttended(attended);
        
        // Check ratings (user-specific)
        if (event.ratings && user) {
          const userRate = event.ratings.find(r => r.user._id === user._id || r.user === user._id);
          if (userRate) setUserRating(userRate.score);
        }
        
        setLoading(false);
      } catch (err) {
        console.error('Fetch error:', err);
        setLoading(false);
      }
    }

    fetchAll();
  }, [id, user]);

  const isPast = ev?.endAt ? (new Date(ev.endAt) <= new Date()) : false;

  function userDisplayName(u){
    if(!u) return 'Anonymous';
    if(u.name) return u.name;
    const first = u.firstName || '';
    const last = u.lastName || '';
    const full = (first + ' ' + last).trim();
    return full || 'Anonymous';
  }

  useEffect(()=>{
    // automatically enable edit mode if ?edit=1 and user is EO and allowed
    const qs2 = new URLSearchParams(location.search);
    if(qs2.get('edit') === '1'){
      const now = new Date();
      const isPast = ev?.endAt ? new Date(ev.endAt) <= now : false;
      const canEOEdit = ev?.type && ['trip','conference','bazaar'].includes(ev.type) && ev?.startAt && new Date(ev.startAt) > now;
      if(user?.role === 'events_office'){
        if(canEOEdit && !isPast) setEditMode(true);
        else showToast('Cannot edit this event - it may have already started or ended', 'error');
      }
    }
  }, [location.search, user]);

  function toInputLocal(dt){ if(!dt) return ''; const d=new Date(dt); const off=d.getTimezoneOffset(); const local=new Date(d.getTime()-off*60000); return local.toISOString().slice(0,16); }
  function fromInputLocal(val){ if(!val) return ''; try{ return new Date(val).toISOString(); }catch(e){ return val; } }

  async function saveEdits(){
    try{
      // double-check permissions before saving
      const now = new Date();
      const isPast = ev?.endAt ? new Date(ev.endAt) <= now : false;
      const canEOEdit = ev?.type && ['trip','conference','bazaar'].includes(ev.type) && ev?.startAt && new Date(ev.startAt) > now;
      if(user?.role === 'events_office' && (!canEOEdit || isPast)){
        showToast('Not allowed to edit this event', 'error');
        return;
      }
      const body = {
        title: form.title,
        startAt: fromInputLocal(form.startAt),
        endAt: fromInputLocal(form.endAt),
        location: form.location,
        description: form.description,
        type: form.type,
        price: form.price,
        capacity: form.capacity,
        registrationDeadline: fromInputLocal(form.registrationDeadline),
        fullAgenda: form.fullAgenda,
        website: form.website
      };
      const resp = await eo.editEvent(id, body);
      // server may return updated event or the event directly
      const updated = resp?.event || resp || {};
      setEv(prev => ({ ...prev, ...updated }));
      showToast('✅ Changes saved successfully', 'success');
      setEditMode(false);
    }catch(err){
      console.error('Save failed', err);
      showToast(err?.response?.data?.message || 'Failed to save changes', 'error');
    }
  }

  function cancelEdit(){
    // restore form from ev
    if(ev) setForm({
      title: ev.title || '',
      startAt: ev.startAt ? toInputLocal(ev.startAt) : '',
      endAt: ev.endAt ? toInputLocal(ev.endAt) : '',
      location: ev.location || '',
      description: ev.description || '',
      type: ev.type || '',
      price: ev.price || ev.requiredBudget || '',
      capacity: ev.capacity || '',
      registrationDeadline: ev.registrationDeadline ? toInputLocal(ev.registrationDeadline) : '',
      fullAgenda: ev.fullAgenda || '',
      website: ev.website || ''
    });
    setEditMode(false);
  }

  function computeFeeFromEvent(ev){
    if(!ev) return 0;
    // prefer explicit fields in order: `price`, then `requiredBudget`; if neither provided, try parsing the description
    const explicit = (ev.price != null ? ev.price : (ev.requiredBudget != null ? ev.requiredBudget : null));
    let basePrice = 0;
    
    if (explicit != null) {
      // normalize if it's a numeric string
      if (typeof explicit === 'string') {
        const num = Number(explicit.replace(/,/g, '').trim());
        basePrice = Number.isFinite(num) ? num : 0;
      } else {
        const num = Number(explicit);
        basePrice = Number.isFinite(num) ? num : 0;
      }
    } else {
      // fallback: parse description for a Price: value
      const desc = ev.description || '';
      const m = desc.match(/Price:\s*([0-9\.,]+)/i);
      if (m) {
        const cleaned = m[1].replace(/,/g, '');
        const num = Number(cleaned);
        if (!Number.isNaN(num)) {
          console.log('Parsed price from description:', cleaned, '->', num);
          basePrice = num;
        }
      }
    }

    // Apply flash sale discount if active
    if (ev.isFlashSale && basePrice > 0) {
      return basePrice * 0.8; // 20% off
    }

    return basePrice;
  }
  
  function getOriginalPrice(ev){
    if(!ev) return 0;
    const explicit = (ev.price != null ? ev.price : (ev.requiredBudget != null ? ev.requiredBudget : null));
    let basePrice = 0;
    
    if (explicit != null) {
      if (typeof explicit === 'string') {
        const num = Number(explicit.replace(/,/g, '').trim());
        basePrice = Number.isFinite(num) ? num : 0;
      } else {
        const num = Number(explicit);
        basePrice = Number.isFinite(num) ? num : 0;
      }
    } else {
      const desc = ev.description || '';
      const m = desc.match(/Price:\s*([0-9\.,]+)/i);
      if (m) {
        const cleaned = m[1].replace(/,/g, '');
        const num = Number(cleaned);
        if (!Number.isNaN(num)) {
          basePrice = num;
        }
      }
    }
    
    return basePrice;
  }

  async function register(){
    try{
      console.log('Register clicked for event', id);
      // prevent registering for past events
      if(isPast){
        showToast('Cannot register for past events', 'error');
        return;
      }
      // if user already attended/registered, show message instead of opening modal
      if(isAttended){
        showToast('You are already registered for this event', 'info');
        return;
      }
      // If event is free (fee === 0) create registration directly
      const fee = computeFeeFromEvent(ev);
      if(!fee || Number(fee) === 0){
        try{
          await reg.create({ eventId: id, paymentMethod: 'free' });
          setIsAttended(true);
          setRegSuccess({ message: '✅ Registered (free event)' });
          return;
        }catch(e){
          console.error('Free registration failed', e);
          if(e?.response?.status === 409 && e?.response?.data?.waitlistAvailable){
            setWaitlistOffer(true);
          } else {
            showToast(e?.response?.data?.message || 'Failed to register', 'error');
          }
          return;
        }
      }
      // Open payment method chooser for paid events
      setShowPaymentModal(true);
    }catch(err){
      console.error('Register handler error', err);
      showToast('Error opening payment modal', 'error');
    }
  }

  async function handlePaymentChoice(method){
    try{
      console.log('Payment choice', method, 'for event', id);
      setShowPaymentModal(false);
      if(method === 'card'){
        // New flow: ask backend for a PaymentIntent (no registration created yet)
        try{
          const piResp = await paymentsApi.createIntent({ eventId: id });
          console.log('createIntent response', piResp);
          if(piResp?.clientSecret && piResp?.paymentIntentId){
            setStripeClientSecret(piResp.clientSecret);
            setPendingRegId(piResp.paymentIntentId);
            setShowStripeModal(true);
            return;
          }
          showToast('Failed to create payment intent', 'error');
          return;
        }catch(err){
          console.error('createIntent error', err);
          if(err?.response?.status === 409 && err?.response?.data?.waitlistAvailable){
            setWaitlistOffer(true);
          } else {
            showToast(err?.response?.data?.message || 'Failed to start card payment', 'error');
          }
          return;
        }
      } else {
        await reg.create({ eventId: id, paymentMethod: method });
        setIsAttended(true);
        setRegSuccess({ message: '✅ Registered (payment method: ' + method + ')' });
      }
    }catch(err){
      console.error('handlePaymentChoice error', err);
      if(err?.response?.status === 409 && err?.response?.data?.waitlistAvailable){
        setWaitlistOffer(true);
      } else {
        showToast(err?.response?.data?.message || ('Payment failed ('+method+')'), 'error');
      }
    }
  }

  async function joinWaitlist(){
    try{
      setWaitlistOffer(false);
      const resp = await reg.create({ eventId: id, joinWaitlist: true });
      showToast(resp?.position ? `📝 Added to waitlist (position ${resp.position})` : '📝 Added to waitlist', 'info');
    }catch(err){
      console.error('joinWaitlist error', err);
      showToast(err?.response?.data?.message || 'Failed to join waitlist', 'error');
    }
  }

  function onStripeSuccess(paymentIntentId){
    // paymentIntent is succeeded; create registration pointing to this paymentIntent
    (async ()=>{
      try{
        const intentId = paymentIntentId || pendingRegId;
        console.log('Payment succeeded, creating registration with intent', intentId);
        const resp = await reg.create({ eventId: id, paymentMethod: 'card', stripePaymentIntentId: intentId });
        console.log('registration creation after payment', resp);
        setIsAttended(true);
        setRegSuccess({ message: '✅ Registered (card payment succeeded)' });
        setShowStripeModal(false);
      }catch(e){
        console.error('Failed to create registration after payment', e);
        showToast('Payment succeeded but failed to record registration', 'warning');
      } finally {
        setStripeClientSecret(null);
        setPendingRegId(null);
      }
    })();
  }

  function onStripeCancel(){
    setShowStripeModal(false);
    setStripeClientSecret(null);
    setPendingRegId(null);
  }

  async function submitRating() {
    if (rating < 1 || rating > 5) {
      showToast('⚠️ Please select a rating between 1 and 5', 'error');
      return;
    }
    try {
      const response = await api.rateEvent(id, rating);
      setUserRating(rating);
      setRating(0);
      showToast('✅ Rating submitted successfully', 'success');
      setEv(response.event);
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to submit rating', 'error');
    }
  }

  async function submitComment() {
    if (!commentText.trim()) {
      showToast('Comment cannot be empty', 'error');
      return;
    }

    try {
      // Use events API which enforces attendance on the server
      await api.commentOnEvent(id, commentText);
      setCommentText('');
      showToast('Comment posted successfully!', 'success');

      // Refresh comments (use existing comments endpoint)
      const token = sessionStorage.getItem('cc3_token');
      const commentsRes2 = await fetch(`http://localhost:5002/api/comments/events/${id}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const { comments } = await commentsRes2.json();
      setEv(prev => ({ ...prev, comments }));
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || 'Failed to post comment', 'error');
    }
  }

  function deleteCommentHandler(commentId) {
    setCommentToDelete(commentId);
    setShowDeleteModal(true);
  }

  async function confirmDeleteComment() {
    if (!commentToDelete) return;
    
    try {
      setShowDeleteModal(false);
      const token = sessionStorage.getItem('cc3_token');
      
      console.log('Deleting comment:', commentToDelete);
      
      const response = await fetch(`http://localhost:5002/api/comments/${commentToDelete}`, {
        method: 'DELETE',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        }
      });

      const data = await response.json();
      console.log('Delete response:', data);
      
      if (!response.ok) throw new Error(data.message || 'Failed to delete');

      showToast('Comment deleted!', 'success');
      
      // Refresh comments
      const commentsRes = await fetch(`http://localhost:5002/api/comments/events/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const { comments } = await commentsRes.json();
      setEv(prev => ({ ...prev, comments }));
    } catch (err) {
      console.error('Delete error:', err);
      showToast(err.message, 'error');
    }
  }

  const avgRating = ev?.ratings?.length > 0 
    ? (ev.ratings.reduce((sum, r) => sum + r.score, 0) / ev.ratings.length).toFixed(1)
    : 0;

  if (loading) return <div>Loading...</div>;

  return !ev ? <div className="card small">Loading…</div> : (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        {!editMode ? (
          <>
            <h2>{typeEmoji[ev.type]} {ev.title}</h2>
            <div className="small">{fmtDT(ev.startAt)} → {fmtDT(ev.endAt)} • {ev.location||'TBA'}</div>
            {ev.website && <div className="small">🔗 <a href={ev.website} target="_blank" rel="noreferrer">{ev.website}</a></div>}
            <p style={{whiteSpace:'pre-wrap'}}>{ev.description}</p>

            {/* Details: show fields relevant to the event type */}
            <div style={{marginTop:8, fontSize:'0.95em', color:'#222'}}>
              <h4 style={{margin:'8px 0'}}>Details</h4>
              <div className="small">
                Price: {ev.isFlashSale ? (
                  <span style={{display:'inline-flex', alignItems:'center', gap:8}}>
                    <span style={{textDecoration:'line-through', opacity:0.6}}>${getOriginalPrice(ev).toFixed(2)}</span>
                    <strong style={{color:'#ff416c', fontSize:'1.1em'}}>${computeFeeFromEvent(ev).toFixed(2)}</strong>
                    <span style={{
                      background:'linear-gradient(135deg, #ff416c, #ff4b2b)',
                      color:'white',
                      padding:'2px 8px',
                      borderRadius:'10px',
                      fontSize:'0.75rem',
                      fontWeight:'600'
                    }}>
                      ⚡ 20% OFF
                    </span>
                  </span>
                ) : (
                  <strong>{computeFeeFromEvent(ev) ? `$${computeFeeFromEvent(ev).toFixed(2)}` : 'Free'}</strong>
                )}
              </div>

              {ev.type === 'workshop' && (
                <>
                  <div className="small">Faculty: <strong>{ev.faculty || '—'}</strong></div>
                  <div className="small">Professors: <strong>{(ev.professors || []).length ? ev.professors.join(', ') : '—'}</strong></div>
                  <div className="small">Capacity: <strong>{ev.capacity ?? '—'}</strong></div>
                  <div className="small">Registration deadline: <strong>{ev.registrationDeadline ? fmtDT(ev.registrationDeadline) : '—'}</strong></div>
                  <div className="small">Required budget: <strong>{ev.requiredBudget != null ? Number(ev.requiredBudget).toFixed(2) : '—'}</strong></div>
                  <div className="small">Funding source: <strong>{ev.fundingSource || '—'}</strong></div>
                  <div className="small">Extra resources: <strong>{ev.extraResources || '—'}</strong></div>
                </>
              )}

              {ev.type === 'trip' && (
                <>
                  <div className="small">Capacity: <strong>{ev.capacity ?? '—'}</strong></div>
                  <div className="small">Registration deadline: <strong>{ev.registrationDeadline ? fmtDT(ev.registrationDeadline) : '—'}</strong></div>
                </>
              )}

              {ev.type === 'conference' && (
                <>
                  <div className="small">Full agenda: <strong>{ev.fullAgenda ? 'Provided' : '—'}</strong></div>
                  <div className="small">Website: <strong>{ev.website || '—'}</strong></div>
                  <div className="small">Required budget: <strong>{ev.requiredBudget != null ? Number(ev.requiredBudget).toFixed(2) : '—'}</strong></div>
                  <div className="small">Funding source: <strong>{ev.fundingSource || '—'}</strong></div>
                </>
              )}

              {ev.type === 'bazaar' && (
                <>
                  <div className="small">Registration deadline (vendors): <strong>{ev.registrationDeadline ? fmtDT(ev.registrationDeadline) : '—'}</strong></div>
                  <div className="small">Accepted vendors: <strong>{(ev.acceptedVendors || []).length ? (ev.acceptedVendors.length + ' vendor(s)') : '—'}</strong></div>
                </>
              )}

              {ev.type === 'platform' && (
                <>
                  <div className="small">Booth size: <strong>{ev.boothSize || '—'}</strong></div>
                  <div className="small">Location cells: <strong>{(ev.locationCells || []).length ? ev.locationCells.join(', ') : '—'}</strong></div>
                  <div className="small">Vendor request ref: <strong>{ev.vendorRequestRef ? String(ev.vendorRequestRef) : '—'}</strong></div>
                </>
              )}
            </div>

            {user?.role === 'events_office' && <div style={{marginTop:8}}><button onClick={()=>setEditMode(true)}>Edit</button></div>}
          </>
        ) : (
          <div>
            <h3>Edit Event</h3>
            <label>Title</label>
            <input value={form.title} onChange={e=>setForm({...form, title:e.target.value})} />
            <label>Start</label>
            <input type="datetime-local" value={form.startAt || toInputLocal(ev.startAt)} onChange={e=>setForm({...form, startAt:e.target.value})} />
            <label>End</label>
            <input type="datetime-local" value={form.endAt || toInputLocal(ev.endAt)} onChange={e=>setForm({...form, endAt:e.target.value})} />
            <label>Location</label>
            <input value={form.location} onChange={e=>setForm({...form, location:e.target.value})} />
            <label>Description</label>
            <textarea rows={4} value={form.description} onChange={e=>setForm({...form, description:e.target.value})} />
            <label>Website</label>
            <input value={form.website} onChange={e=>setForm({...form, website:e.target.value})} />
            <div style={{marginTop:8}}>
              <button onClick={saveEdits}>Save</button>
              <button onClick={cancelEdit} style={{marginLeft:8}}>Cancel</button>
            </div>
          </div>
        )}
        
        {/* Ratings Section (visible to attendees, EO/Admin, or after event) */}
        { (isAttended || isEOorAdmin || isPast || forceStars) && (
          <div style={{ borderTop: '1px solid #ddd', paddingTop: '12px', marginTop: '12px' }}>
            <h4>Ratings ⭐ (Average: {avgRating}/5)</h4>
            {((isPast && userRoleAllowed && isAttended) || forceStars) && !userRating && (
            <div style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <label>Your Rating:</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[1,2,3,4,5].map((s) => {
                    const isFilled = hoverRating ? s <= hoverRating : s <= rating;
                    return (
                      <button
                        key={s}
                        type="button"
                        onMouseEnter={() => setHoverRating(s)}
                        onMouseLeave={() => setHoverRating(0)}
                        onFocus={() => setHoverRating(s)}
                        onBlur={() => setHoverRating(0)}
                        onClick={async () => {
                          try {
                            setRating(s);
                            const response = await api.rateEvent(id, s);
                            setUserRating(s);
                            setRating(0);
                            showToast('✅ Rating submitted successfully', 'success');
                            setEv(response.event);
                          } catch (err) {
                            showToast(err?.response?.data?.message || err.message || 'Failed to submit rating', 'error');
                            // revert selection
                            setRating(0);
                          }
                        }}
                        aria-label={`${s} star`}
                        style={{
                          cursor: 'pointer',
                          background: 'transparent',
                          border: 'none',
                          fontSize: '20px',
                          color: isFilled ? '#ffb400' : '#ccc',
                          padding: 2
                        }}
                      >
                        {isFilled ? '★' : '☆'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            )}
            {userRating && (
            <div style={{ marginBottom: '12px', padding: '8px', backgroundColor: '#f0f0f0', borderRadius: '4px' }}>
              <strong>Your Rating:</strong> {'⭐'.repeat(userRating)} ({userRating}/5)
            </div>
          )}
            {ev.ratings?.length > 0 && (
            <div style={{ fontSize: '0.9em', color: '#666' }}>
              {ev.ratings.map((r, i) => (
                <div key={i} style={{ marginBottom: '4px' }}>
                  {userDisplayName(r.user)}: {'⭐'.repeat(r.score)}
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* Comments Section (visible to attendees, EO/Admin, or after event) */}
        { (isAttended || isEOorAdmin || isPast || forceStars) && (
          <div style={{ borderTop: '1px solid #ddd', paddingTop: '12px', marginTop: '12px' }}>
            <h4>Comments 💬</h4>
            <div style={{ marginBottom: '12px' }}>
              { (isPast && userRoleAllowed && isAttended) || forceStars ? (
                <>
                  <textarea
                    placeholder="Share your thoughts about this event..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    style={{
                      width: '100%',
                      minHeight: '80px',
                      padding: '8px',
                      borderRadius: '4px',
                      border: '1px solid #ccc',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit'
                    }}
                  />
                  <button onClick={submitComment} style={{ marginTop: '8px' }}>Post Comment</button>
                </>
              ) : (
                <div style={{ color: '#666', fontSize: '0.95em' }}>{isPast ? 'Only attendees (Student/Staff/TA/Professor) may post comments or ratings.' : 'Comments and ratings are available after the event ends.'}</div>
              )}
            </div>
            {ev.comments?.length > 0 && (
              <div style={{ fontSize: '0.9em' }}>
                {ev.comments.map((c) => (
                  <div key={c._id} style={{ 
                    marginBottom: '12px', 
                    padding: '8px', 
                    backgroundColor: '#e8f4f8',
                    borderRadius: '4px',
                    borderLeft: '4px solid #0066cc',
                    color: '#000',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start'
                  }}>
                    <div style={{ flex: 1 }}>
                      <strong style={{ color: '#0066cc' }}>
                        {userDisplayName(c.user)}:
                      </strong>
                      <p style={{ margin: '4px 0', whiteSpace: 'pre-wrap', color: '#333' }}>{c.text}</p>
                      <small style={{ color: '#666' }}>{new Date(c.createdAt).toLocaleString()}</small>
                    </div>
                    {user?.role?.toLowerCase() === 'admin' && (
                      <button 
                        onClick={() => deleteCommentHandler(c._id)}
                        style={{
                          backgroundColor: '#dc3545',
                          color: 'white',
                          border: 'none',
                          padding: '4px 8px',
                          borderRadius: '3px',
                          cursor: 'pointer',
                          fontSize: '0.85em',
                          marginLeft: '8px'
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {ev.fullAgenda && <>
          <h4>Agenda</h4><pre style={{whiteSpace:'pre-wrap'}}>{ev.fullAgenda}</pre>
        </>}
        {ev.type==='bazaar' && ev.acceptedVendors?.length>0 && <>
          <h4>Accepted vendors 🛍️</h4>
          <ul>{ev.acceptedVendors.map((v,i)=><li key={i}>{v.companyName} ({v.vendorEmail||'—'})</li>)}</ul>
        </>}
        {ev.type==='platform' && <>
          <h4>Booth map 🧱</h4>
          <PlatformGrid startAt={ev.startAt} durationWeeks={Math.max(1, Math.ceil((new Date(ev.endAt)-new Date(ev.startAt))/(7*24*3600*1000)))} boothSize={ev.boothSize||'2x2'} onPick={()=>{}}/>
        </>}

        {Academic.has(user?.role) && ['workshop','trip','bazaar','conference'].includes(ev.type) && !isPast && <button type="button" onClick={register}>Register</button>}
        
        {/* Payment Method Modal */}
        {showPaymentModal && (
          <div className="cc-modal-overlay" onClick={() => setShowPaymentModal(false)}>
            <div className="cc-modal" onClick={(e) => e.stopPropagation()}>
              <h3>Choose Payment Method</h3>
              <div className="muted">Amount: <span className="amount-display">${computeFeeFromEvent(ev).toFixed(2)}</span></div>

              <div className="wallet-balance-display">
                <Wallet size={16} />
                <span>Wallet balance: <strong>${(user?.walletBalance || 0).toFixed(2)}</strong></span>
              </div>

              <div className="modal-primary-actions">
                <button 
                  className="btn btn-primary payment-method-btn" 
                  onClick={() => handlePaymentChoice('card')}
                >
                  <CreditCard size={18} />
                  Pay with Card
                </button>
                <button 
                  className="btn btn-secondary payment-method-btn" 
                  onClick={() => handlePaymentChoice('wallet')}
                  disabled={(user?.walletBalance || 0) < computeFeeFromEvent(ev)}
                  title={(user?.walletBalance || 0) < computeFeeFromEvent(ev) ? 'Insufficient wallet balance' : ''}
                >
                  <Wallet size={18} />
                  Pay from Wallet
                </button>
              </div>

              {(user?.walletBalance || 0) < computeFeeFromEvent(ev) && (
                <div className="insufficient-warning">
                  <AlertCircle size={16} />
                  <span>Insufficient wallet balance. Please use card payment or add funds to your wallet.</span>
                </div>
              )}

              <div className="modal-actions">
                <button 
                  className="btn btn-ghost" 
                  onClick={() => setShowPaymentModal(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stripe Payment Modal */}
        {showStripeModal && stripeClientSecret && (
          <div className="cc-modal-overlay" onClick={onStripeCancel}>
            <div className="cc-modal stripe-modal" onClick={(e) => e.stopPropagation()}>
              <h3>
                <CreditCard size={20} />
                Enter Card Details
              </h3>
              <div className="muted">Complete your event registration payment</div>
              
              <StripePaymentForm
                clientSecret={stripeClientSecret}
                onSuccess={onStripeSuccess}
                onCancel={onStripeCancel}
              />
            </div>
          </div>
        )}

        {/* Waitlist Modal */}
        {waitlistOffer && (
          <div className="cc-modal-overlay">
            <div className="cc-modal card" style={{maxWidth:420}}>
              <h3>Event is full</h3>
              <p className="small">Would you like to join the waitlist? We will notify you if a spot opens.</p>
              <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:12}}>
                <button className="btn" onClick={()=>setWaitlistOffer(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={joinWaitlist}>Join waitlist</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Comment Confirmation Modal */}
        {showDeleteModal && (
          <div className="cc-modal-overlay" onClick={() => setShowDeleteModal(false)}>
            <div className="cc-modal" onClick={(e) => e.stopPropagation()}>
              <h3>
                <Trash2 size={20} style={{ color: 'var(--bad)' }} />
                Delete Comment
              </h3>
              <div className="muted">Are you sure you want to delete this comment?</div>

              <div className="cancel-warning" style={{ background: 'rgba(239, 68, 68, 0.1)', borderColor: 'var(--bad)' }}>
                <p>This action cannot be undone.</p>
              </div>

              <div className="modal-primary-actions">
                <button 
                  className="btn btn-ghost" 
                  onClick={() => setShowDeleteModal(false)}
                >
                  Cancel
                </button>
                <button 
                  className="btn" 
                  style={{ background: 'var(--bad)', color: 'white' }}
                  onClick={confirmDeleteComment}
                >
                  Delete Comment
                </button>
              </div>
            </div>
          </div>
        )}

        {regSuccess && (
          <div className="cc-modal-overlay">
            <div className="cc-modal card" style={{maxWidth:420}}>
              <h3>Registration complete</h3>
              <p className="small">{regSuccess.message}</p>
              <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:12}}>
                <button className="btn" onClick={()=>{ setRegSuccess(null); }}>Continue browsing</button>
                <button className="btn btn-primary" onClick={()=> navigate('/registrations')}>View my registrations</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
