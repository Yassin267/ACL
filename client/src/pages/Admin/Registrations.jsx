import { useEffect, useState } from "react";
import * as api from "../../api/adminjs/admin.js";
import { useToast } from "../../context/ToastContext.jsx";
import Spinner from "../../components/Spinner.jsx";

export default function Registrations(){
  const { showToast } = useToast();
  const [email,setEmail]=useState('');
  const [list,setList]=useState([]);
  const [loading,setLoading]=useState(true);
  const [deleteTarget,setDeleteTarget]=useState(null);
  const [deleting,setDeleting]=useState(false);

  async function load(){
    setLoading(true);
    try{
      const r = await api.registrations(email || undefined);
      const regs = (r.registrations || []).slice();
      regs.sort((a,b)=>{
        const ta = (a.event?.title || '').toLowerCase();
        const tb = (b.event?.title || '').toLowerCase();
        if(ta < tb) return -1;
        if(ta > tb) return 1;
        // fallback to date
        const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return da - db;
      });
      setList(regs);
    }catch(e){ setList([]); }
    setLoading(false);
  }

  useEffect(()=>{ load(); },[]);

  async function search(){ await load(); }

  async function confirmDelete(){
    if(!deleteTarget) return;
    setDeleting(true);
    try{
      await api.deleteRegistration(deleteTarget._id);
      showToast('✅ Deleted', 'success');
      setDeleteTarget(null);
      await load();
    }catch(e){ showToast('Failed to delete', 'error'); }
    setDeleting(false);
  }

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <div style={{display:'flex',gap:8,alignItems:'center'}}>
          <input className="form-input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Filter by user email" />
          <button className="btn" onClick={search}>Search</button>
          <div style={{marginLeft:'auto'}} className="small muted">{(list||[]).length} registrations</div>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{display:'flex',alignItems:'center',gap:8}}><Spinner/> Loading…</div>
        ) : (
          <>
            { (list||[]).length === 0 ? (
              <div className="muted">No registrations found.</div>
            ) : (
              <table className="table">
                <thead>
                  <tr><th>User</th><th>Event</th><th>Date</th><th/></tr>
                </thead>
                <tbody>
                  {list.map(r=> (
                    <tr key={r._id}>
                      <td>{r.user?.email || r.user?.firstName || '—'}</td>
                      <td>{r.event?.title || '—'}</td>
                      <td className="small muted">{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</td>
                      <td>
                        <button className="btn btn-ghost" onClick={()=> setDeleteTarget(r)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      {deleteTarget && (
        <div className="cc-modal-overlay">
          <div className="cc-modal" role="dialog" aria-modal="true">
            <h3>Delete registration</h3>
            <div className="muted">Are you sure you want to delete the registration for <strong>{deleteTarget.user?.email}</strong> to <strong>{deleteTarget.event?.title}</strong>?</div>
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
