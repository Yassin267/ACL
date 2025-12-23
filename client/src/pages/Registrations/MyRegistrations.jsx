import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as api from "../../api/registrations.js";
import { useToast } from "../../context/ToastContext.jsx";
import dayjs from "dayjs";

export default function MyRegistrations(){
  const { showToast } = useToast();
  const [data,set]=useState({upcoming:[],past:[],waitlisted:[]});
  const load=()=> api.mine().then(res=>set({
    upcoming: res.upcoming || [],
    past: res.past || [],
    waitlisted: res.waitlisted || []
  })).catch(()=>set({upcoming:[],past:[],waitlisted:[]}));
  useEffect(()=>{ load(); },[]);
  async function unreg(id){
    if(!confirm('Cancel registration and request refund to wallet?')) return;
    try{
      const resp = await api.refund(id);
      const amt = resp?.refundAmount ?? resp?.amount ?? null;
      if(amt != null) showToast(`✅ Unregistered — refunded ${amt} to your wallet`, 'success');
      else showToast('✅ Unregistered — refund processed', 'success');
      load();
    }catch(err){ showToast(err?.response?.data?.message||'Failed', 'error'); }
  }
  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <h3>Upcoming 📅</h3>
        <table className="table"><thead><tr><th>Event</th><th>When</th><th/></tr></thead>
          <tbody>{data.upcoming.map(r=><tr key={r._id}><td><Link to={`/events/${r.event?._id}`}>{r.event?.title}</Link></td><td>{dayjs(r.event?.startAt).format('YYYY-MM-DD HH:mm')}</td><td><button onClick={()=>unreg(r._id)}>Unregister</button></td></tr>)}</tbody>
        </table>
      </div>
      <div className="card">
        <h3>Past / Ongoing ⏱️</h3>
        <table className="table"><thead><tr><th>Event</th><th>When</th></tr></thead>
          <tbody>{data.past.map(r=><tr key={r._id}><td><Link to={`/events/${r.event?._id}`}>{r.event?.title}</Link></td><td>{dayjs(r.event?.startAt).format('YYYY-MM-DD HH:mm')}</td></tr>)}</tbody>
        </table>
      </div>
      {data.waitlisted.length > 0 && (
        <div className="card">
          <h3>Waitlisted 📝</h3>
          <table className="table"><thead><tr><th>Event</th><th>When</th><th>Status</th></tr></thead>
            <tbody>{data.waitlisted.map(r=><tr key={r._id}><td><Link to={`/events/${r.event?._id}`}>{r.event?.title}</Link></td><td>{dayjs(r.event?.startAt).format('YYYY-MM-DD HH:mm')}</td><td>Waitlisted</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
