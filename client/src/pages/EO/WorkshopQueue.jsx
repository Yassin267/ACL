import { useEffect, useState } from "react";
import * as eo from "../../api/eo.js";
import dayjs from "dayjs";

export default function WorkshopQueue(){
  const [data,set]=useState({pending:[],accepted:[],rejected:[],all:[]});
  const load=()=> eo.workshopQueue().then(set).catch(()=>set({pending:[],accepted:[],rejected:[],all:[]}));
  useEffect(()=>{ load(); },[]);

  async function decide(id,action){
    let body={action};
    if(action==='suggest'){ body.note=prompt('Suggestion notes (what to change)?')||''; }
    if(action==='reject'){ body.note=prompt('Reason to reject?')||'Rejected'; }
    await eo.workshopDecision(id, body).catch(()=>{});
    load();
  }

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <h3>Professor workshop requests 🎓</h3>
        <table className="table"><thead><tr><th>Title</th><th>By</th><th>When</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{data.all.map(w=><tr key={w.id}>
            <td>{w.title}</td><td>{w.createdBy?.email||'—'}</td><td>{dayjs(w.startAt).format('YYYY-MM-DD')}</td><td>{w.status}</td>
            <td>
              <button onClick={()=>decide(w.id,'accept')}>Accept</button>{' '}
              <button onClick={()=>decide(w.id,'reject')} style={{background:'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color:'white', border:'none', fontWeight:'600', padding:'8px 12px', borderRadius:'8px', cursor:'pointer', fontSize:'13px', transition:'all 0.2s ease'}} onMouseEnter={e=>e.target.style.opacity='0.9'} onMouseLeave={e=>e.target.style.opacity='1'}>Reject</button>{' '}
              <button onClick={()=>decide(w.id,'suggest')}>Suggest edits</button>
            </td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
