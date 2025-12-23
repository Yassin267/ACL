import { useEffect, useState, useRef } from 'react';
import * as me from '../../api/me.js';
import { useToast } from '../../context/ToastContext.jsx';
import EventCard from '../../components/EventCard.jsx';
import { useNavigate, Link } from 'react-router-dom';
import Spinner from '../../components/Spinner.jsx';
import { toggleFavorite } from '../../api/favorites.js';

export default function Favorites(){
  const { showToast } = useToast();
  const [items, setItems] = useState(null);
  const [undo, setUndo] = useState(null); // {event, timeoutId}
  const pendingRef = useRef(new Map());
  const nav = useNavigate();

  useEffect(() => { load(); }, []);

  async function load(){
    try {
      const r = await me.favorites();
      const favoritedItems = (r.favorites || []).map(ev => ({ ...ev, favorited: true }));
      setItems(favoritedItems);
    } catch(e) { 
      showToast(e?.response?.data?.message || 'Failed to load favorites', 'error');
      setItems([]); 
    }
  }

  function scheduleDelete(ev){
    // schedule server-side delete after 6s, allow undo
    const t = setTimeout(async ()=>{
      try{
        await toggleFavorite(ev._id, false);
        pendingRef.current.delete(ev._id);
      }catch(e){
        // server failed, re-add
        setItems(s => s ? [ev, ...s] : [ev]);
        showToast('Failed to remove favorite on server', 'error');
        pendingRef.current.delete(ev._id);
      }
    }, 6000);
    pendingRef.current.set(ev._id, { timeoutId: t, ev });
  setUndo({ event: ev, timeoutId: t });
  // clear undo after 6s visually (use timeout id)
  setTimeout(()=>{ setUndo(prev => (prev && prev.event && prev.event._id===ev._id) ? null : prev); }, 6000);
  }

  function handleUndo(){
    if(!undo) return;
    const { event } = undo;
    const entry = pendingRef.current.get(event._id);
    if(entry){
      clearTimeout(entry.timeoutId);
      pendingRef.current.delete(event._id);
      // re-insert at start
      setItems(s => s ? [event, ...s] : [event]);
      showToast('Restored favorite', 'success');
      setUndo(null);
    } else {
      // if not pending, attempt to re-favorite on server
      toggleFavorite(event._id, true).then(()=> showToast('Restored favorite', 'success')).catch(()=> showToast('Failed to restore favorite', 'error'));
      setItems(s => s ? [event, ...s] : [event]);
      setUndo(null);
    }
  }

  if(items === null) return <Spinner label="Loading favorites..." />;

  async function unfavoriteAll(){
    if(!items || items.length===0) return;
    if(!window.confirm('Unfavorite ALL items? This cannot be undone easily.')) return;
    const copy = [...items];
    // optimistic UI clear
    setItems([]);
    const failures = [];
    for (const ev of copy) {
      try {
        console.log('[unfavoriteAll] removing', ev._id);
        await toggleFavorite(ev._id, false);
      } catch (err) {
        console.error('[unfavoriteAll] failed for', ev._id, err?.message || err);
        failures.push(ev);
      }
    }
    if (failures.length === 0) {
      showToast('All favorites removed', 'success');
    } else {
      showToast(`Failed to remove ${failures.length} item(s)`, 'error');
      // restore failed ones in the list
      setItems(failures.concat());
    }
  }

  return (
    <div className="grid" style={{gap: 12}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}>
        <h1>My Favorites</h1>
        <div>
          <button onClick={unfavoriteAll} type="button">Unfavorite all</button>
        </div>
      </div>

      {items.length === 0 && (
        <div className="card" style={{textAlign:'center'}}>
          <div style={{fontSize:28,fontWeight:800}}>💖 No favorites yet</div>
          <div className="small" style={{marginTop:8,opacity:0.9}}>Save events you like and they'll appear here for quick access.</div>
          <div style={{marginTop:12}}>
            <Link to="/events"><button type="button">Browse events</button></Link>
          </div>
        </div>
      )}

      {items.map(ev => (
        <EventCard 
          key={ev._id}
          ev={ev} 
          onOpen={() => nav(`/events/${ev._id}`)}
          onRefresh={load}
          // optimistic onChange handler: remove locally and schedule server call with undo
          onChange={(next)=>{
            if(next===false){
              // remove optimistically
              setItems(s => (s || []).filter(x=> x._id !== ev._id));
              scheduleDelete(ev);
            }
          }}
        />
      ))}

      {undo && (
        <div className="toast" role="status" aria-live="polite">
          Removed "{undo.event.title || undo.event._id}" • <button onClick={handleUndo}>Undo</button>
        </div>
      )}
    </div>
  );
}
