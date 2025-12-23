import { useEffect, useState, useMemo } from "react";
import * as api from "../../api/events.js";
import * as eoApi from "../../api/eo.js";
// admin/EO actions handled inline in EventCard
import dayjs from 'dayjs';
import SearchBar from "../../components/SearchBar.jsx";
import EventCard from "../../components/EventCard.jsx";
import FlashSaleBanner from "../../components/FlashSaleBanner.jsx";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.jsx";

export default function EventsList(){
  const [items, setItems] = useState(null);
  const [filters, setFilters] = useState({ type: '', location: '', date: '', sortBy: 'date' });
  const nav = useNavigate();
  const { user } = useAuth();
  const [adminFilter, setAdminFilter] = useState('all');

  const load = (newFilters = {}) => {
    const mergedFilters = { ...filters, ...newFilters };
    setFilters(mergedFilters);
    api.list(mergedFilters)
      .then(data => {
        console.log('API returned:', data);
        setItems(data);
      })
      .catch(err => {
        console.error('API error:', err);
        setItems([]);
      });
  };

  useEffect(() => { load(); }, []);


  // no separate admin list; adminFilter toggles will filter the main `items` list

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const handleFilterChange = (field, value) => {
    const newFilters = { ...filters, [field]: value };
    setFilters(newFilters);
    setPage(1);
    load(newFilters);
  };

  const handleSearch = (q) => {
    setPage(1);
    load({ ...filters, q });
  };

  const handleRefreshEvent = (eventId) => {
    // Reload the entire list to get updated favorited status
    load();
  };

  const [archiveMsg, setArchiveMsg] = useState('');
  const [archiving, setArchiving] = useState(false);

  async function handleArchive(){
    if(!confirm('Archive past events now?')) return;
    setArchiving(true);
    setArchiveMsg('');
    try{
      const res = await eoApi.archivePastEvents();
      const n = res?.archivedCount || 0;
      setArchiveMsg(`✅ Archived ${n} events`);
      await load();
    }catch(err){
      setArchiveMsg('Failed to archive past events');
    }
    setArchiving(false);
  }
  
  // compute filtered list according to adminFilter and user role
  const filtered = useMemo(() => {
    return (items || []).filter(ev => {
      if (!(user && (user.role === 'admin' || user.role === 'events_office'))) return !ev.archived;
      if (adminFilter === 'archived') return !!ev.archived;
      return !ev.archived;
    });
  }, [items, user, adminFilter]);

  const totalPages = Math.max(1, Math.ceil((filtered || []).length / pageSize));
  // if filters/pageSize change and current page is out of range, reset to first
  useEffect(()=>{ if(page > totalPages) setPage(1); },[totalPages]);
  

  return (
    <>
      <FlashSaleBanner events={items || []} />
      <div className="grid" style={{gap: 12}}>
      <div className="card">
        <h3 style={{marginBottom:16}}>Filter Events</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom:16 }}>
          <div>
            <label>Type</label>
            <select 
              value={filters.type} 
              onChange={(e) => handleFilterChange('type', e.target.value)}
            >
              <option value="">All Types</option>
              <option value="workshop">Workshop</option>
              <option value="trip">Trip</option>
              <option value="bazaar">Bazaar</option>
              <option value="platform">Platform</option>
              <option value="conference">Conference</option>
            </select>
          </div>
          
          <div>
            <label>Location</label>
            <input 
              type="text" 
              placeholder="Search location..." 
              value={filters.location}
              onChange={(e) => handleFilterChange('location', e.target.value)}
            />
          </div>
          
          <div>
            <label>Date</label>
            <input 
              type="date" 
              value={filters.date}
              onChange={(e) => handleFilterChange('date', e.target.value)}
            />
          </div>
          
          <div>
            <label>Sort By</label>
            <select 
              value={filters.sortBy} 
              onChange={(e) => handleFilterChange('sortBy', e.target.value)}
            >
              <option value="date">Nearest Upcoming</option>
              <option value="date-desc">Past Events</option>
              <option value="rating">Rating</option>
              <option value="created">Created (Newest)</option>
              <option value="created-asc">Created (Oldest)</option>
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap:'wrap' }}>
        <div style={{flex:1, minWidth:'250px'}}>
          <SearchBar on={handleSearch}/>
        </div>
        {(user && (user.role === 'admin' || user.role === 'events_office')) && (
          <div style={{ display: 'flex', gap: 8, alignItems:'center' }}>
            <button onClick={()=>setAdminFilter('all')} style={{ background: adminFilter==='all' ? 'var(--accent)' : undefined, color: adminFilter==='all' ? '#fff' : undefined, padding:'8px 12px', fontSize:'13px' }}>All events</button>
            <button onClick={()=>setAdminFilter('archived')} style={{ background: adminFilter==='archived' ? 'var(--accent)' : undefined, color: adminFilter==='archived' ? '#fff' : undefined, padding:'8px 12px', fontSize:'13px' }}>Archived</button>
            {user.role === 'events_office' && (
              <button onClick={handleArchive} disabled={archiving} style={{padding:'8px 12px', fontSize:'13px'}}>{archiving ? 'Archiving...' : 'Archive past'}</button>
            )}
          </div>
        )}

        <div style={{marginLeft:'auto', display:'flex',alignItems:'center',gap:8}}>
          <div className="small muted">Total: {(filtered||[]).length} events</div>
        </div>
        {archiveMsg && <div className="toast" style={{marginLeft:12}}>{archiveMsg}</div>}
      </div>
      {!items && <div className="card small">Loading events…</div>}
      {items?.length===0 && <div className="card empty">No events found.</div>}
      {(() => {
        const start = (page - 1) * pageSize;
        const paged = (filtered || []).slice(start, start + pageSize);

        return (
          <>
            {paged.map(ev=> (
              <EventCard 
                key={ev._id} 
                ev={ev} 
                onOpen={(e)=>nav(`/events/${e._id}`)}
                onRefresh={() => handleRefreshEvent(ev._id)}
              />
            ))}

            {/* Sticky Pagination controls */}
            { (filtered || []).length > pageSize && (
              <div style={{position:'sticky',bottom:12,display:'flex',justifyContent:'center',alignItems:'center',gap:8,marginTop:12,background:'var(--panel)',padding:8,zIndex:40,boxShadow:'0 -6px 12px rgba(11,18,32,0.04)',border:'1px solid var(--panel-border)',borderRadius:12}}>
                <button className="btn" onClick={()=> setPage(p=> Math.max(1,p-1))} disabled={page<=1}>Prev</button>
                {(() => {
                  const pages = [];
                  const total = totalPages;
                  const current = page;
                  if(total <= 9){
                    for(let i=1;i<=total;i++) pages.push(i);
                  } else {
                    pages.push(1);
                    if(current > 4) pages.push('left-ellipsis');
                    const startP = Math.max(2, current-2);
                    const endP = Math.min(total-1, current+2);
                    for(let i=startP;i<=endP;i++) pages.push(i);
                    if(current < total-3) pages.push('right-ellipsis');
                    pages.push(total);
                  }
                  return pages.map((p,i)=> (
                    typeof p === 'number' ? (
                      <button key={i} className={p===page? 'btn btn-primary':'btn'} onClick={()=> setPage(p)}>{p}</button>
                    ) : (
                      <span key={i} style={{padding:'0 6px'}}>…</span>
                    )
                  ));
                })()}
                <button className="btn" onClick={()=> setPage(p=> Math.min(totalPages,p+1))} disabled={page>=totalPages}>Next</button>

                <select value={pageSize} onChange={e=>{ setPageSize(Number(e.target.value)); setPage(1); }} style={{marginLeft:8}}>
                  <option value={5}>5 / page</option>
                  <option value={10}>10 / page</option>
                  <option value={20}>20 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
            )}
          </>
        );
      })()}

    </div>
    </>
  );
}
