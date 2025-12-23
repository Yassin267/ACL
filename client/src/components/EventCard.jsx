import { fmtDT } from "../utils/format.js";
import Tag from "./Tag.jsx";
import FavoriteButton from './FavoriteButton.jsx';
import { useAuth } from "../auth/AuthContext.jsx";
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext.jsx';
import { useState } from 'react';
import * as eo from '../api/eo.js';
import * as adminApi from '../api/adminjs/admin.js';
import ExternalVisitorQRManager from './ExternalVisitorQRManager.jsx';

const typeEmoji = { workshop:'🎓', trip:'🚌', bazaar:'🛍️', platform:'🧱', conference:'🧪' };

export default function EventCard({ ev, onOpen, onRefresh, onChange }) {
  const { user } = useAuth();
  const isFavorited = ev.favorited || false;
  const nav = useNavigate();
  const [showExternalVisitorManager, setShowExternalVisitorManager] = useState(false);

  const handleCardClick = (e) => {
    // Don't open event if clicking inside the favorite button area
    if (e.target.closest('.fav-btn')) return;
    if (e.target.closest('.evt-action')) return;
    onOpen?.(ev);
  };

  async function handleDelete(e){
    e.stopPropagation();
    if(!confirm('Delete this event?')) return;
    try{
      if(user?.role === 'admin'){
        await adminApi.forceDeleteEvent(ev._id);
      }else{
        await eo.deleteEvent(ev._id);
      }
      onRefresh?.();
      showToast('Deleted', 'success');
    }catch(err){
      console.error('Delete failed', err);
      const msg = err?.response?.data?.message || 'Could not delete event. It may have registrations.';
      showToast(msg, 'error');
    }
  }

  function handleEdit(e){
    e.stopPropagation();
    // Open event details in edit mode
    if(user?.role === 'events_office') nav(`/eo/events/create?edit=${ev._id}`);
    else nav(`/events/${ev._id}?edit=1`);
  }

  const now = new Date();
  const isPast = ev.endAt ? new Date(ev.endAt) <= now : false;
  const canEOEdit = ev.type && ['trip','conference','bazaar'].includes(ev.type) && ev.startAt && new Date(ev.startAt) > now;

  // Calculate pricing
  const originalPrice = ev.price || ev.requiredBudget || 0;
  const hasPrice = originalPrice > 0;
  
  // Determine discount
  let discountPercent = 0;
  let discountLabel = '';
  if (ev.isFlashSale) {
    discountPercent = 20;
    discountLabel = 'FLASH SALE';
  }
  
  const finalPrice = discountPercent > 0 ? originalPrice * (1 - discountPercent / 100) : originalPrice;
  const showPricing = hasPrice && (user?.role === 'student' || user?.role === 'staff' || user?.role === 'ta' || user?.role === 'professor');

  return (
    <div className={`card ${ev.isFlashSale ? 'flash-sale-event' : ''}`} onClick={handleCardClick} style={{ cursor: 'pointer', position: 'relative', border: ev.isFlashSale ? '2px solid #ff416c' : undefined }}>
      {ev.isFlashSale && (
        <div style={{
          position: 'absolute',
          top: 10,
          right: -5,
          background: 'linear-gradient(135deg, #ff416c, #ff4b2b)',
          color: 'white',
          padding: '4px 20px',
          fontSize: '0.75rem',
          fontWeight: '700',
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          transform: 'rotate(3deg)',
          boxShadow: '0 2px 8px rgba(255, 65, 108, 0.4)',
          zIndex: 10
        }}>
          ⚡ FLASH SALE - 20% OFF
        </div>
      )}      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div style={{ fontWeight: 800, fontSize: 18 }}>
          {typeEmoji[ev.type] || '🎭'} {ev.title}
        </div>
        <Tag type={ev.status === 'upcoming' ? 'ok' : ev.status === 'live' ? 'warn' : 'bad'}>
          {ev.status}
        </Tag>
      </div>
      <div className="small">{fmtDT(ev.startAt)} → {fmtDT(ev.endAt)} • {ev.location || 'TBA'}</div>
      {ev.description && <div style={{ marginTop: 6, opacity: 0.9 }}>{ev.description}</div>}
      
      {showPricing && (
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {discountPercent > 0 ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ 
                  fontSize: '0.9rem', 
                  textDecoration: 'line-through', 
                  opacity: 0.6 
                }}>
                  ${originalPrice.toFixed(2)}
                </span>
                <span style={{ 
                  fontSize: '1.2rem', 
                  fontWeight: '700', 
                  color: ev.isFlashSale ? '#ff416c' : '#28a745' 
                }}>
                  ${finalPrice.toFixed(2)}
                </span>
              </div>
              <span style={{
                background: ev.isFlashSale ? 'linear-gradient(135deg, #ff416c, #ff4b2b)' : '#28a745',
                color: 'white',
                padding: '2px 10px',
                borderRadius: '12px',
                fontSize: '0.75rem',
                fontWeight: '600'
              }}>
                {discountPercent}% OFF
              </span>
            </>
          ) : (
            <span style={{ fontSize: '1.1rem', fontWeight: '600' }}>
              ${originalPrice.toFixed(2)}
            </span>
          )}
          {ev.spotsLeft !== null && ev.spotsLeft !== undefined && (
            <span style={{
              marginLeft: 'auto',
              fontSize: '0.85rem',
              color: ev.spotsLeft < 10 ? '#dc3545' : '#6c757d',
              fontWeight: ev.spotsLeft < 10 ? '600' : '400'
            }}>
              {ev.spotsLeft === 0 ? '🔴 Fully Booked' : `${ev.spotsLeft} spots left`}
            </span>
          )}
        </div>
      )}
      
      <div className="event-card" style={{ position: 'relative', marginTop: 16 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <FavoriteButton eventId={ev._id} initialFavorited={isFavorited} currentUser={user} onRefresh={onRefresh} onChange={onChange} />
          {(user && (user.role === 'admin' || user.role === 'events_office')) && (
            <div style={{ display: 'flex', gap: 6 }}>
              {user.role === 'events_office' && canEOEdit && <button className="evt-action" onClick={handleEdit}>Edit</button>}
              {user.role === 'events_office' && ['bazaar', 'conference'].includes(ev.type) && (
                <button className="evt-action" onClick={(e)=>{ e.stopPropagation(); setShowExternalVisitorManager(true); }} style={{ background: '#6f42c1' }}>
                  QR Codes
                </button>
              )}
              {!isPast && <button className="evt-action" onClick={handleDelete} style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: 'white', border: 'none', fontWeight: '600' }}>Delete</button>}
              <button className="evt-action" onClick={(e)=>{ e.stopPropagation(); window.open(eo.exportRegistrationsUrl(ev._id)); }}>Export</button>
            </div>
          )}
        </div>
      </div>
      {showExternalVisitorManager && (
        <ExternalVisitorQRManager
          eventId={ev._id}
          eventTitle={ev.title}
          onClose={() => setShowExternalVisitorManager(false)}
        />
      )}
    </div>
  );
}
