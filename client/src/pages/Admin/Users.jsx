import { useEffect, useState, useMemo, useRef } from "react";
import { useAuth } from "../../auth/AuthContext.jsx";
import * as api from "../../api/adminjs/admin.js";
import Spinner from "../../components/Spinner.jsx";
import { UserX, MailOpen, RefreshCw, ShieldQuestionMark } from 'lucide-react';

export default function Users(){
  const { user } = useAuth();
  const [data,set]=useState({users:[],stats:{}});
  const [loading,setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [query, setQuery] = useState('');
  const [openActionsFor, setOpenActionsFor] = useState(null);
  const actionsMenuRef = useRef(null);
  const actionsBtnRef = useRef(null);
  const [sortBy, setSortBy] = useState('email');
  const [sortDir, setSortDir] = useState('asc');
  const [filterBlocked, setFilterBlocked] = useState(false);
  const [filterUnverified, setFilterUnverified] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const currentUserId = user?.id || user?._id;

  const load = async ()=>{
    setLoading(true);
    try{ const res = await api.users(); set(res); }catch(e){ set({users:[],stats:{}}); }
    setLoading(false);
  };

  useEffect(()=>{ load(); },[]);

  const filtered = useMemo(()=>{
    const q = String(query||'').trim().toLowerCase();
    let arr = (data.users||[]).slice();
    if(q){
      arr = arr.filter(u=> (u.email||'').toLowerCase().includes(q) || (u.firstName||'').toLowerCase().includes(q) || (u.lastName||'').toLowerCase().includes(q));
    }
    if(filterBlocked){ arr = arr.filter(u=> !!u.blocked); }
    if(filterUnverified){ arr = arr.filter(u=> !u.verified); }
    return arr;
  },[data.users, query]);

  // Group first by role (normalized), sort within each group, then flatten preserving group order.
  const { orderedList, groupedRaw } = useMemo(()=>{
    const normalize = (r)=> String(r||'').toLowerCase().replace(/[_\s]+/g,' ').trim() || 'unknown';
    const alias = {
      'eo': 'events office',
      'eventoffice': 'events office',
      'event_office': 'events office',
      'eventsoffice': 'events office'
    };
    const g = {};
    for(const u of (filtered||[])){
      const raw = normalize(u.role);
      const key = alias[raw] || raw;
      if(!g[key]) g[key] = [];
      g[key].push(u);
    }

    // sort each group according to sortBy/sortDir
    const sortGroup = (arr)=>{
      const copy = arr.slice();
      copy.sort((a,b)=>{
        let va = ''+((sortBy === 'name') ? ((a.firstName||'') + ' ' + (a.lastName||'')) : (a[sortBy]||''));
        let vb = ''+((sortBy === 'name') ? ((b.firstName||'') + ' ' + (b.lastName||'')) : (b[sortBy]||''));
        va = va.toLowerCase(); vb = vb.toLowerCase();
        if(va < vb) return sortDir === 'asc' ? -1 : 1;
        if(va > vb) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
      return copy;
    };

    // desired global group order
    const desired = ['admin','events office','student','staff','ta','professor','vendor'];
    const keys = Object.keys(g);
    const inOrder = [];
    for(const d of desired){ if(keys.includes(d)) inOrder.push(d); }
    const others = keys.filter(k=> !desired.includes(k)).sort();
    const order = [...inOrder, ...others];

    const flat = [];
    for(const k of order){
      const grp = g[k] ? sortGroup(g[k]) : [];
      for(const u of grp) flat.push(u);
    }

    return { orderedList: flat, groupedRaw: g };
  },[filtered, sortBy, sortDir]);

  // pagination over the ordered list (groups preserved)
  const totalPages = Math.max(1, Math.ceil((orderedList||[]).length / pageSize));
  useEffect(()=>{ if(page > totalPages) setPage(1); },[totalPages]);

  const paged = useMemo(()=>{
    const start = (page-1)*pageSize;
    return (orderedList||[]).slice(start, start + pageSize);
  },[orderedList, page, pageSize]);

  // group only the users on the current page for rendering
  const groupedPaged = useMemo(()=>{
    const normalize = (r)=> String(r||'').toLowerCase().replace(/[_\s]+/g,' ').trim() || 'unknown';
    const alias = {
      'eo': 'events office',
      'eventoffice': 'events office',
      'event_office': 'events office',
      'eventsoffice': 'events office'
    };
    const g = {};
    for(const u of paged){
      const raw = normalize(u.role);
      const key = alias[raw] || raw;
      if(!g[key]) g[key] = [];
      g[key].push(u);
    }
    return g;
  },[paged]);

  // define desired role order and helper for rendering (based on paged groups)
  const orderedRoleKeys = useMemo(()=>{
    const desired = ['admin','events office','student','staff','ta','professor','vendor'];
    const keys = Object.keys(groupedPaged || {});
    const lowerDesired = desired.map(d=> d.toLowerCase());
    const inOrder = [];
    for(const d of lowerDesired){ if(keys.includes(d)) inOrder.push(d); }
    const others = keys.filter(k=> !lowerDesired.includes(k)).sort();
    return [...inOrder, ...others];
  },[groupedPaged]);

  const roleLabel = (k)=>{
    if(!k || k === 'unknown') return 'Unknown';
    return k.split(' ').map(w=> w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
  };

  async function doAction(cb){
    try{
      setProcessing(true);
      await cb();
    }catch(e){}
    setProcessing(false);
    await load();
  }

  async function confirmDelete(){
    if(!deleteTarget) return;
    setDeleting(true);
    try{
      await api.deleteUser(deleteTarget._id);
    }catch(e){ }
    setDeleting(false);
    setDeleteTarget(null);
    await load();
  }

  useEffect(()=>{
    if(!deleteTarget) return;
    function onKey(e){ if(e.key === 'Escape') setDeleteTarget(null); }
    document.addEventListener('keydown', onKey);
    return ()=> document.removeEventListener('keydown', onKey);
  },[deleteTarget]);

  useEffect(()=>{
    if(!openActionsFor) return;
    function onDocClick(e){
      const t = e.target;
      if(actionsMenuRef.current && actionsBtnRef.current){
        if(!actionsMenuRef.current.contains(t) && !actionsBtnRef.current.contains(t)){
          setOpenActionsFor(null);
        }
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return ()=> document.removeEventListener('mousedown', onDocClick);
  },[openActionsFor]);

  return (
    <div className="grid" style={{gap:12}}>
        <div className="card">
          <div className="users-toolbar">
            <input className="form-input" placeholder="Search by email or name…" value={query} onChange={e=>setQuery(e.target.value)} />

            <div className="small muted" style={{display:'flex',alignItems:'center',gap:8,marginLeft:6}} aria-live="polite">
              <span className="small muted">Showing</span>
              <span className="badge ok">{(filtered||[]).length}</span>
              <span className="small muted">/</span>
              <span className="badge">{data?.stats?.total ?? (data?.users?.length ?? 0)}</span>
            </div>

            <div className="filters" role="group" aria-label="Filters">
              <button
                type="button"
                className={"icon-toggle" + (filterBlocked ? ' active' : '')}
                onClick={()=>{ setFilterBlocked(f=>!f); setPage(1); load(); }}
                aria-pressed={filterBlocked}
                title={filterBlocked ? 'Showing blocked' : 'Show blocked only'}
              >
                <UserX size={16} className="icon" />
              </button>

              <button
                type="button"
                className={"icon-toggle" + (filterUnverified ? ' active' : '')}
                onClick={()=>{ setFilterUnverified(f=>!f); setPage(1); load(); }}
                aria-pressed={filterUnverified}
                title={filterUnverified ? 'Showing unverified' : 'Show unverified only'}
              >
                <ShieldQuestionMark size={16} className="icon" />
              </button>
            </div>

            <label className="small muted">Sort</label>
            <select className="tx-sort" value={sortBy} onChange={e=>setSortBy(e.target.value)}>
              <option value="email">Email</option>
              <option value="name">Name</option>
              <option value="role">Role</option>
            </select>
            <button className="btn btn-ghost" onClick={()=> setSortDir(s=> s === 'asc' ? 'desc' : 'asc') } aria-label="Toggle sort direction">{sortDir === 'asc' ? '↑' : '↓'}</button>
          </div>
        </div>

      <div className="card">
        {loading ? (
          <div style={{display:'flex',alignItems:'center',gap:8}}><Spinner/> Loading users…</div>
        ) : (
          <>
            {
              // Render all groups in desired order, then any other roles
              (orderedRoleKeys.length === 0) ? (
                <div className="muted">No users found.</div>
              ) : (
                orderedRoleKeys.map(role => (
                  <div key={role} style={{marginBottom:16}}>
                    <h4 style={{margin:0,marginBottom:8}}>{roleLabel(role)} — {groupedPaged[role]?.length || 0}</h4>
                    <table className="table">
                      <thead><tr><th>Email</th><th>Name</th><th>State</th><th>Actions</th></tr></thead>
                      <tbody>
                        { (groupedPaged[role]||[]).map(u=> (
                          <tr key={u._id}>
                            <td>{u.email}</td>
                            <td>{(u.firstName||'') + (u.lastName? ' '+u.lastName:'')}</td>
                            <td>{u.blocked? '⛔ blocked' : ''} {u.verified? '✅ verified' : '✉️ unverified'}</td>
                            <td>
                              <div style={{position:'relative'}}>
                                <button
                                  ref={el=> { if(openActionsFor===u._id) actionsBtnRef.current = el }}
                                  className="btn btn-ghost"
                                  onClick={()=> setOpenActionsFor(openActionsFor===u._id? null : u._id)}
                                  aria-expanded={openActionsFor===u._id}
                                  aria-haspopup="menu"
                                >Actions ▾</button>

                                {openActionsFor===u._id && (
                                  <div ref={actionsMenuRef} className="actions-menu" role="menu">
                                    <div className="small muted" style={{padding:'6px 8px'}}>Actions for {u.email}</div>
                                    {String(u._id) !== String(currentUserId) && (
                                      <>
                                        <button className="btn" onClick={()=>doAction(()=>api.block(u._id))}>Block/Unblock</button>
                                        <button className="btn" onClick={()=>doAction(()=>api.verify(u._id))}>Verify/Unverify</button>
                                      </>
                                    )}

                                    {['student','staff','ta','professor'].includes(u.role) && (
                                      <button className="btn" onClick={()=>doAction(()=>api.resend(u._id))}>Re/send mail</button>
                                    )}

                                    {['staff','ta','professor'].includes(u.role) && (
                                      <div style={{padding:8}}>
                                        <label className="small muted">Change role</label>
                                        <select defaultValue="" onChange={e=> e.target.value && doAction(()=>api.changeRole(u._id,e.target.value))}>
                                          <option value="" disabled>Change role…</option>
                                          <option value="staff">staff</option>
                                          <option value="ta">ta</option>
                                          <option value="professor">professor</option>
                                        </select>
                                      </div>
                                    )}

                                    {String(u._id) !== String(currentUserId) && (
                                      <div style={{padding:8}}>
                                        <button className="btn btn-ghost" onClick={()=> setDeleteTarget(u) }>Delete</button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )
            }
            
            {/* Pagination controls */}
            <div style={{display:'flex',justifyContent:'center',alignItems:'center',gap:8,marginTop:12}}>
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
                  const start = Math.max(2, current-2);
                  const end = Math.min(total-1, current+2);
                  for(let i=start;i<=end;i++) pages.push(i);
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
            </div>
          </>
        )}
      </div>
      {deleteTarget && (
        <div className="cc-modal-overlay">
          <div className="cc-modal" role="dialog" aria-modal="true" aria-labelledby="del-title">
            <h3 id="del-title">Delete user</h3>
            <div className="muted">Are you sure you want to delete <strong>{deleteTarget.email}</strong>? This action cannot be undone.</div>
            <div className="modal-actions">
              <div />
              <div className="modal-primary-actions">
                <button className="btn btn-ghost" onClick={()=> setDeleteTarget(null)} disabled={deleting}>Cancel</button>
                <button className="btn btn-primary" onClick={confirmDelete} disabled={deleting}>{deleting? <Spinner/> : 'Delete'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
