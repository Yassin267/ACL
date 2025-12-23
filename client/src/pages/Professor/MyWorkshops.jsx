import { useEffect, useState } from "react";
import * as prof from "../../api/prof.js";
import { useToast } from "../../context/ToastContext.jsx";

export default function MyWorkshops(){
  const { showToast } = useToast();
  const [data,set]=useState({requests:[],events:[]});
  const [modalOpen,setModalOpen] = useState(false);
  const [modalData,setModalData] = useState(null);
  const load=()=> prof.myWR().then(set).catch(()=>set({requests:[],events:[]}));
  useEffect(()=>{ load(); },[]);
  const pending = (data.requests||[]).filter(r=>r.status==='pending');
  const rejected = (data.requests||[]).filter(r=>r.status==='rejected');

  async function viewParticipants(id){
    try{
      const res = await prof.listParticipants(id);
      const wk = res.workshop;
      // Update local events registrationsCount so Remaining spots updates
      set(prev=>{
        const next = { ...prev };
        next.events = (next.events||[]).map(e=> e._id === wk.id ? { ...e, registrationsCount: (wk.registrations||[]).length } : e);
        return next;
      });
      setModalData(wk);
      setModalOpen(true);
    }catch(e){
      showToast(e?.response?.data?.message || e.message || 'Failed to fetch participants', 'error');
    }
  }
  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <h3>My pending requests 📨</h3>
        <table className="table"><thead><tr><th>Title</th><th>Submitted</th></tr></thead>
          <tbody>{pending.map(r=><tr key={r._id}><td>{r.title}</td><td>{new Date(r.createdAt).toLocaleString()}</td></tr>)}</tbody>
        </table>
      </div>

      <div className="card">
        <h3>My accepted workshops 🎓</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Start</th>
              <th>Remaining spots</th> {/* ← NEW COLUMN ADDED */}
              <th>Students</th>
            </tr>
          </thead>
          <tbody>
            {data.events.map((e) => (
              <tr key={e._id}>
                <td>{e.title}</td>
                <td>{new Date(e.startAt).toLocaleString()}</td>
                <td>{e.capacity - (e.registrationsCount || 0)}</td> {/* ← NEW DATA */}
                <td><button type="button" onClick={()=>viewParticipants(e._id)}>View students</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modalOpen && modalData && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.4)',display:'flex',alignItems:'center',justifyContent:'center'}} onClick={()=>setModalOpen(false)}>
          <div style={{background:'#fff',padding:20,minWidth:320,maxWidth:'90%',maxHeight:'80%',overflow:'auto'}} onClick={e=>e.stopPropagation()}>
            <h3>Participants — {modalData.title}</h3>
            <div style={{marginBottom:8}}>Capacity: {modalData.capacity} · Remaining: {modalData.remainingSpots}</div>
            <table className="table"><thead><tr><th>Name</th><th>Email</th><th>ID</th></tr></thead>
              <tbody>
                {(modalData.registrations||[]).map(r=> (
                  <tr key={r.id}><td>{r.name||'-'}</td><td>{r.email||'-'}</td><td>{r.id||'-'}</td></tr>
                ))}
              </tbody>
            </table>
            <div style={{textAlign:'right',marginTop:8}}><button onClick={()=>setModalOpen(false)}>Close</button></div>
          </div>
        </div>
      )}
      <div className="card">
        <h3>My rejected requests ❌</h3>
        <table className="table"><thead><tr><th>Title</th><th>Rejected at</th><th>Note</th></tr></thead>
          <tbody>{rejected.map(r=><tr key={r._id}><td>{r.title}</td><td>{r.updatedAt?new Date(r.updatedAt).toLocaleString():'-'}</td><td>{r.statusNote||'-'}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
