import { useEffect, useState } from "react";
import { useNavigate } from 'react-router-dom';
import * as prof from "../../api/prof.js";
import { useToast } from "../../context/ToastContext.jsx";

export default function EditWorkshops(){
  const { showToast } = useToast();
  const [list,setList]=useState([]);
  const navigate = useNavigate();
  const load=()=> prof.myWR().then(r=>{
    const now = new Date();
    const items = (r.events||[]).filter(e => e && e.startAt && new Date(e.startAt) > now);
    setList(items);
  }).catch(()=>setList([]));
  useEffect(()=>{ load(); },[]);

  async function del(id){ if(!confirm('Delete accepted workshop?'))return;
    try{ await prof.deleteAccepted(id); showToast('✅ Workshop deleted', 'success'); load(); }catch(e){ showToast(e?.response?.data?.message||'Failed to delete', 'error'); } }

  function editEvent(evId){
    // Convert accepted Event into a pending WorkshopRequest, then open edit form for that request
    (async ()=>{
      try{
        const resp = await prof.createWRFromEvent(evId);
        const reqId = resp?.request?._id || resp?.request?.id || resp?.id || resp?.requestId;
        if(reqId) navigate(`/prof/workshops/create?request=${reqId}`);
        else {
          showToast('Failed to create edit request from event', 'error');
        }
      }catch(e){
        showToast(e?.response?.data?.message||'Failed to start edit', 'error');
      }
    })();
  }

  return (
    <div className="card">
      <h3>Edit / delete accepted workshops</h3>
      <table className="table"><thead><tr><th>Title</th><th>Start</th><th/></tr></thead>
        <tbody>{list.map(e=><tr key={e._id}><td>{e.title}</td><td>{new Date(e.startAt).toLocaleString()}</td>
          <td style={{display:'flex',gap:8}}>
            <button onClick={()=>editEvent(e._id)}>Edit</button>
            <button onClick={()=>del(e._id)}>Delete</button>
          </td></tr>)}</tbody>
      </table>
      <div className="small">Editing converts to a new pending request (flow handled server-side).</div>
    </div>
  );
}
