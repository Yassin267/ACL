import { useEffect, useState } from "react";
import * as admin from "../../api/adminjs/admin.js";
import { useToast } from "../../context/ToastContext.jsx";
import VendorPoll from "../../components/VendorPoll.jsx";
import dayjs from "dayjs";

export default function VendorQueue(){
  const { showToast } = useToast();
    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5002';
  function fullUrl(u){ if(!u) return null; return String(u).startsWith('/') ? (API_BASE + u) : u; }
  function downloadUrl(requestId, fileKey){ return `${API_BASE}/api/vendor-requests/${requestId}/documents/download?file=${encodeURIComponent(fileKey)}`; }
  const [data,set]=useState({pending:[],accepted:[],rejected:[]});
  const [polls,setPolls]=useState([]);
  const [pollsLoading, setPollsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState(null); // 'reject' | 'suggest'
  const [modalTarget, setModalTarget] = useState(null);
  const [modalReason, setModalReason] = useState('');
  const [modalSuggestStart, setModalSuggestStart] = useState('');
  const [modalSuggestWeeks, setModalSuggestWeeks] = useState(2);

  // pagination per section
  const [pendingPage, setPendingPage] = useState(1);
  const [acceptedPage, setAcceptedPage] = useState(1);
  const [rejectedPage, setRejectedPage] = useState(1);
  const pageSize = 8;

  // reset pagination when query changes
  useEffect(()=>{
    setPendingPage(1); setAcceptedPage(1); setRejectedPage(1);
  },[query]);
  
  const load=async ()=>{
    setLoading(true);
    try{
      const res = await admin.vendorQueue();
      set(res);
    }catch(e){
      console.error('Error loading vendor queue:', e);
      set({pending:[],accepted:[],rejected:[]});
    }
    setLoading(false);
  };

  const loadPolls=()=> {
    setPollsLoading(true);
    admin.getActivePolls()
      .then(res => {
        console.log('📊 Polls loaded:', res.length);
        setPolls(res);
      })
      .catch(e => {
        console.error('Error loading polls:', e);
        setPolls([]);
      })
      .finally(() => setPollsLoading(false));
  };
  
  useEffect(()=>{ 
    console.log('📍 VendorQueue mounted');
    load(); 
    loadPolls();
    // Only reload vendor requests every 30 seconds, NOT polls
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  },[]);

  async function act(id,action, note){
    setProcessingId(id);
    try{
      await admin.vendorDecision(id,{action, note});
      showToast(`✅ ${action}d`, 'success');
    }catch(e){
      console.error('Decision error:', e);
      showToast('Error: ' + (e?.message || 'Decision failed'), 'error');
    }
    setProcessingId(null);
    await load();
  }

  async function suggest(id){
    // open suggest modal
    setModalType('suggest');
    setModalTarget(id);
    setModalSuggestStart('');
    setModalSuggestWeeks(2);
    setModalOpen(true);
  }

  async function handlePollUpdate() {
    console.log('🔄 Poll concluded, reloading vendor queue...');
    // Reload both polls and vendor queue
    await load();
    await loadPolls();
  }

  async function submitReject(){
    if(!modalTarget) return;
    setProcessingId(modalTarget);
    try{
      await admin.vendorDecision(modalTarget, { action: 'reject', note: modalReason });
      showToast('✅ Rejected', 'success');
      setModalOpen(false);
      setModalReason('');
    }catch(e){
      console.error('Reject error:', e);
      showToast('Error: ' + (e?.message || 'Reject failed'), 'error');
    }
    setProcessingId(null);
    await load();
  }

  async function submitSuggest(){
    if(!modalTarget) return;
    setProcessingId(modalTarget);
    try{
      await admin.vendorDecision(modalTarget, { action: 'suggest', suggestStartAt: modalSuggestStart, suggestDurationWeeks: Number(modalSuggestWeeks) });
      showToast('✅ Suggestion sent', 'success');
      setModalOpen(false);
      setModalSuggestStart('');
      setModalSuggestWeeks(2);
    }catch(e){
      console.error('Suggest error:', e);
      showToast('Error: ' + (e?.message || 'Suggest failed'), 'error');
    }
    setProcessingId(null);
    await load();
  }

  const Section=({title,items, showActions=true, page, setPage})=>(
    <div className="card">
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="small" style={{ color: '#999' }}>No items</p>
      ) : (
        <>
          {/** client-side pagination for this section **/}
          {(() => {
            const total = Math.max(1, Math.ceil(items.length / pageSize));
            const p = Math.max(1, Math.min(page || 1, total));
            const start = (p - 1) * pageSize;
            const paged = items.slice(start, start + pageSize);
            return (
              <>
                <table className="table"><thead><tr><th>Kind</th><th>Company</th><th>Bazaar/Event</th><th>Info</th><th>Actions</th></tr></thead>
                  <tbody>
                    {paged.map(r=> (
                      <tr key={r.id}>
                        <td>{r.kind}</td>
                        <td>{r.companyName}</td>
                        <td>{r.bazaar? r.bazaar.title : 'platform'}</td>
                        <td className="small">
                          <div style={{marginBottom:8}}>
                            <strong>Vendor:</strong> {r.vendor?.companyName || r.companyName} {r.vendor?.email ? <>• <a href={`mailto:${r.vendor.email}`}>{r.vendor.email}</a></> : null}
                          </div>
                          {r.kind === 'platform' ? (
                            <div>
                              <div>Cells: <strong>{(r.platform?.locationCells||[]).join(', ') || '—'}</strong></div>
                              <div>Size: <strong>{r.platform?.boothSize || '—'}</strong></div>
                              <div>Requested start: <strong>{r.platform?.startAt ? dayjs(r.platform.startAt).format('YYYY-MM-DD') : '—'}</strong></div>
                              <div>Duration: <strong>{r.platform?.durationWeeks ? r.platform.durationWeeks + ' week(s)' : (r.platform?.lastSuggestedDurationWeeks ? r.platform.lastSuggestedDurationWeeks + ' week(s)' : '—')}</strong></div>
                              <div>Last suggestion: <strong>{r.platform?.lastSuggestedStartAt ? dayjs(r.platform.lastSuggestedStartAt).format('YYYY-MM-DD') : '—'}</strong> ({r.platform?.lastSuggestedDurationWeeks||'—'}w)</div>
                              <div>Vendor reply: <strong>{r.platform?.vendorSuggestionResponse || '—'}</strong></div>
                              {r.attendeesCount ? <div>Attendees: <strong>{r.attendeesCount}</strong></div> : null}
                            </div>
                          ) : (
                            <div>
                              <div>Bazaar: <strong>{r.bazaar ? r.bazaar.title : '—'}</strong></div>
                              <div>Booth size: <strong>{r.boothSize || '—'}</strong></div>
                              <div>Attendees ({r.attendeesCount}):</div>
                              <ul style={{marginTop:6}}>
                                {(r.people||[]).map((p,i)=>(
                                  <li key={i}>
                                    {p.name || p.firstName || '—'} {p.email?<>• <a href={`mailto:${p.email}`}>{p.email}</a></>:null}
                                    { (p.idDocMeta?.url || p.idDocUrl) && (
                                      <span style={{marginLeft:8}}>• ID: {p.idDocMeta?.url || p.idDocUrl ? <>
                                          <a href={fullUrl(p.idDocMeta?.url || p.idDocUrl)} target="_blank" rel="noreferrer">Open</a>
                                          {' '}|{' '}
                                          <a href={downloadUrl(r.id, `person_${i}`)} target="_blank" rel="noreferrer">Download</a>
                                        </> : '—'}
                                        {p.idDocMeta?.uploadedBy ? (
                                          (() => {
                                            const uploader = typeof p.idDocMeta.uploadedBy === 'object' ? p.idDocMeta.uploadedBy : { id: p.idDocMeta.uploadedBy };
                                            const uploaderLabel = uploader.id === r.vendor?.id ? (r.vendor?.companyName || 'Vendor') : (uploader.name || uploader.email || uploader.id);
                                            return <span className="small muted" style={{marginLeft:8}}>Uploaded by: {uploaderLabel} • {p.idDocMeta.uploadedAt ? dayjs(p.idDocMeta.uploadedAt).format('YYYY-MM-DD HH:mm') : '—'}</span>;
                                          })()
                                        ) : null}
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {r.decisionNote && <div style={{marginTop:8}}>Decision note: <em>{r.decisionNote}</em></div>}
                          <div style={{marginTop:6,color:'#666',fontSize:'0.85em'}}>Created: {r.createdAt? dayjs(r.createdAt).format('YYYY-MM-DD HH:mm') : '—'} • Updated: {r.updatedAt? dayjs(r.updatedAt).format('YYYY-MM-DD HH:mm') : '—'}</div>
                          {r.taxCardMeta || r.taxCardUrl ? (
                            <div style={{marginTop:6}}>
                              <strong>Tax card:</strong> {r.taxCardMeta?.url || r.taxCardUrl ? <>
                                <a href={fullUrl(r.taxCardMeta?.url || r.taxCardUrl)} target="_blank" rel="noreferrer">Open</a>
                                {' '}|{' '}
                                <a href={downloadUrl(r.id,'taxCard')} target="_blank" rel="noreferrer">Download</a>
                              </> : '—'}
                              {r.taxCardMeta?.uploadedBy ? (
                                (() => {
                                  const uploader = typeof r.taxCardMeta.uploadedBy === 'object' ? r.taxCardMeta.uploadedBy : { id: r.taxCardMeta.uploadedBy };
                                  const uploaderLabel = uploader.id === r.vendor?.id ? (r.vendor?.companyName || 'Vendor') : (uploader.name || uploader.email || uploader.id);
                                  return <div className="small muted">Uploaded by: {uploaderLabel} • {r.taxCardMeta.uploadedAt ? dayjs(r.taxCardMeta.uploadedAt).format('YYYY-MM-DD HH:mm') : '—'}</div>;
                                })()
                              ) : null}
                            </div>
                          ) : null}

                          {r.logoMeta || r.logoUrl ? (
                            <div style={{marginTop:6}}>
                              <strong>Logo:</strong> {r.logoMeta?.url || r.logoUrl ? <>
                                <a href={fullUrl(r.logoMeta?.url || r.logoUrl)} target="_blank" rel="noreferrer">Open</a>
                                {' '}|{' '}
                                <a href={downloadUrl(r.id,'logo')} target="_blank" rel="noreferrer">Download</a>
                              </> : '—'}
                              {r.logoMeta?.uploadedBy ? (
                                (() => {
                                  const uploader = typeof r.logoMeta.uploadedBy === 'object' ? r.logoMeta.uploadedBy : { id: r.logoMeta.uploadedBy };
                                  const uploaderLabel = uploader.id === r.vendor?.id ? (r.vendor?.companyName || 'Vendor') : (uploader.name || uploader.email || uploader.id);
                                  return <div className="small muted">Uploaded by: {uploaderLabel} • {r.logoMeta.uploadedAt ? dayjs(r.logoMeta.uploadedAt).format('YYYY-MM-DD HH:mm') : '—'}</div>;
                                })()
                              ) : null}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          { showActions ? (
                            <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                              <button onClick={()=>act(r.id,'accept')} disabled={processingId===r.id} style={{padding:'8px 12px',borderRadius:'8px',border:'1px solid #10b981',background:'linear-gradient(135deg, #10b981 0%, #059669 100%)',color:'white',cursor:'pointer',fontWeight:'600',fontSize:'13px',transition:'all 0.2s ease'}} onMouseEnter={e=>e.target.style.opacity='0.9'} onMouseLeave={e=>e.target.style.opacity='1'}>Accept</button>
                              <button onClick={()=>{ setModalType('reject'); setModalTarget(r.id); setModalReason(''); setModalOpen(true); }} disabled={processingId===r.id} style={{padding:'8px 12px',borderRadius:'8px',border:'1px solid #ef4444',background:'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',color:'white',cursor:'pointer',fontWeight:'600',fontSize:'13px',transition:'all 0.2s ease'}} onMouseEnter={e=>e.target.style.opacity='0.9'} onMouseLeave={e=>e.target.style.opacity='1'}>Reject</button>
                              {r.kind==='platform' && <button onClick={()=>{ setModalType('suggest'); setModalTarget(r.id); setModalSuggestStart(''); setModalSuggestWeeks(2); setModalOpen(true); }} disabled={processingId===r.id} style={{padding:'8px 12px',borderRadius:'8px',border:'1px solid #f59e0b',background:'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',color:'white',cursor:'pointer',fontWeight:'600',fontSize:'13px',transition:'all 0.2s ease'}} onMouseEnter={e=>e.target.style.opacity='0.9'} onMouseLeave={e=>e.target.style.opacity='1'}>Suggest</button>}
                            </div>
                          ) : (
                            <span className="small muted">—</span>
                          ) }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {items.length > pageSize && (
                  <div style={{display:'flex',justifyContent:'center',gap:8,marginTop:12}}>
                    <button className="btn" onClick={()=> setPage(p=> Math.max(1,p-1))} disabled={page<=1}>Prev</button>
                    {Array.from({length: Math.ceil(items.length/pageSize)}, (_,i)=> i+1).map(pn => (
                      <button key={pn} className={pn===page? 'btn btn-primary':'btn'} onClick={()=> setPage(pn)}>{pn}</button>
                    ))}
                    <button className="btn" onClick={()=> setPage(p=> Math.min(Math.ceil(items.length/pageSize),p+1))} disabled={page>=Math.ceil(items.length/pageSize)}>Next</button>
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}
    </div>
  );

  return (
    <div className="grid" style={{gap:12}}>
      {/* Active Polls Section - stays visible, only reloads on poll conclusion */}
      {polls.length > 0 && (
        <div>
          <h2>🗳️ Active Vendor Polls ({polls.length})</h2>
          <div style={{ display: 'grid', gap: 12 }}>
            {polls.map(poll => (
              <VendorPoll 
                key={poll._id} 
                poll={poll} 
                onUpdate={handlePollUpdate}  // ✅ Make sure this is passed
              />
            ))}
          </div>
        </div>
      )}

      <Section title="Pending ⏳" items={data.pending.filter(r => !r.pollId)} page={pendingPage} setPage={setPendingPage} />
      <Section title="Accepted ✅" items={data.accepted} showActions={false} page={acceptedPage} setPage={setAcceptedPage} />
      <Section title="Rejected ❌" items={data.rejected} showActions={false} page={rejectedPage} setPage={setRejectedPage} />

      {modalOpen && (
        <div className="cc-modal-overlay">
          <div className="cc-modal card" style={{maxWidth:600}}>
            <h3>{modalType === 'reject' ? 'Reject Vendor' : 'Suggest Date'}</h3>
            {modalType === 'reject' ? (
              <div>
                <label className="form-row">
                  <div className="form-label">Reason</div>
                  <textarea className="form-input" value={modalReason} onChange={e=>setModalReason(e.target.value)} rows={4} />
                </label>
                <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:12}}>
                  <button className="btn" onClick={()=>setModalOpen(false)}>Cancel</button>
                  <button className="btn btn-primary" onClick={submitReject} disabled={processingId===modalTarget}>Reject</button>
                </div>
              </div>
            ) : (
              <div>
                <label className="form-row">
                  <div className="form-label">Start date</div>
                  <input className="form-input" type="date" value={modalSuggestStart} onChange={e=>setModalSuggestStart(e.target.value)} />
                </label>
                <label className="form-row">
                  <div className="form-label">Duration (weeks)</div>
                  <input className="form-input" type="number" min={1} value={modalSuggestWeeks} onChange={e=>setModalSuggestWeeks(e.target.value)} />
                </label>
                <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:12}}>
                  <button className="btn" onClick={()=>setModalOpen(false)}>Cancel</button>
                  <button className="btn btn-primary" onClick={submitSuggest} disabled={processingId===modalTarget}>Send Suggestion</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
