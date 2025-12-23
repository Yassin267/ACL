import { useEffect, useState } from "react";
import * as api from "../../api/courts.js";import { useToast } from '../../context/ToastContext.jsx';import dayjs from "dayjs";

const types=[['tennis','🎾'],['basketball','🏀'],['football','⚽']];

export default function CourtsPage(){
  const { showToast } = useToast();
  const [date,setDate]=useState(dayjs().format('YYYY-MM-DD'));
  const [type,setType]=useState('tennis');
  const [occ,setOcc]=useState(null);
  const [mine,setMine]=useState([]);

  const load=()=> api.occupancy(type,date).then(setOcc).catch(()=>setOcc({slots:[],taken:[]}));
  useEffect(()=>{ load(); },[type,date]);
  useEffect(()=>{ api.myUpcoming().then(r=>setMine(r.reservations||[])).catch(()=>setMine([])); },[]);

  async function reserve(slot){ 
    try{ 
      await api.reserve({type,date,slot}); 
      load();
      api.myUpcoming().then(r=>setMine(r.reservations||[]));
    }catch(e){ 
      showToast(e?.response?.data?.message||'Failed', 'error'); 
    } 
  }

  async function cancel(id){ 
    try{ 
      await api.cancel(id); 
      setMine(mine.filter(r=>r._id!==id));
      load();
    }catch(e){ 
      showToast('Failed to cancel', 'error'); 
    } 
  }

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <label>Date</label><input type="date" value={date} onChange={e=>setDate(e.target.value)}/>
        <label>Court</label><select value={type} onChange={e=>setType(e.target.value)}>{types.map(([t,em])=><option key={t} value={t}>{em} {t}</option>)}</select>
      </div>

      <div className="card">
        <h3>Slots for {types.find(x=>x[0]===type)[1]} {type}</h3>
        {occ?.note && <div className="toast">{occ.note}</div>}
        <div className="chips">
          {occ?.slots?.map(s=>{
            const r = occ.taken?.find(x=>x.slot===s);
            const isMine = r?.byMe;
            const reserved = !!r;
            return <button key={s} disabled={reserved && !isMine} onClick={()=>reserve(s)} className="chip"
              style={{
                background: isMine ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : reserved ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' : 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                color: 'white',
                fontWeight: '600',
                border: 'none',
                boxShadow: isMine ? '0 4px 12px rgba(16, 185, 129, 0.3)' : reserved ? '0 4px 12px rgba(239, 68, 68, 0.3)' : '0 4px 12px rgba(59, 130, 246, 0.3)',
                cursor: reserved && !isMine ? 'not-allowed' : 'pointer',
                opacity: reserved && !isMine ? 0.7 : 1,
                transition: 'all 0.2s ease'
              }}>
              {s} {isMine?'✓':''} {reserved&&!isMine?'✕':''}
            </button>;
          })}
        </div>
      </div>

      <div className="card">
        <h3>My upcoming reservations 📋</h3>
        {mine.length===0 && <div className="empty">None.</div>}
        <div style={{display:'grid',gap:10}}>
          {mine.map(r=><div key={r._id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px',backgroundColor:'rgba(59, 130, 246, 0.08)',borderRadius:'10px',border:'1px solid rgba(59, 130, 246, 0.2)'}}>
            <div style={{flex:1}}>
              <div style={{fontWeight:'600',color:'var(--ink)'}}>{r.type.toUpperCase()} 🎾</div>
              <div style={{fontSize:'13px',color:'var(--muted)',marginTop:'4px'}}>{new Date(r.startAt).toLocaleString()}</div>
            </div>
            <button onClick={()=>cancel(r._id)} style={{padding:'8px 14px',borderRadius:'8px',backgroundColor:'#ef4444',color:'white',border:'none',cursor:'pointer',fontWeight:'600',fontSize:'13px',transition:'all 0.2s ease'}} onMouseEnter={e=>e.target.style.backgroundColor='#dc2626'} onMouseLeave={e=>e.target.style.backgroundColor='#ef4444'}>Cancel</button>
          </div>)}
        </div>
      </div>
    </div>
  );
}
