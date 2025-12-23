import { useEffect, useState } from "react";
import * as me from "../../api/me.js";
import * as vendor from "../../api/vendor.js";
import dayjs from "dayjs";

export default function VendorDash(){
  const [today,setToday]=useState([]);
  const [events,setEvents]=useState([]);
  useEffect(()=>{ me.dashboard().then(r=>setToday(r.today?.events||[])); vendor.myEvents().then(r=>setEvents(r.events||[])); },[]);
  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <h3>Today’s events 📅</h3>
        {today.length===0 && <div className="empty">None today.</div>}
        <ul>{today.map(e=><li key={e._id}>{e.title} — {dayjs(e.startAt).format('HH:mm')}</li>)}</ul>
      </div>
      <div className="card">
        <h3>Upcoming accepted ✅</h3>
        <ul>{events.map(e=><li key={e.id}>{e.title} — {dayjs(e.startAt).format('YYYY-MM-DD')}</li>)}</ul>
      </div>
    </div>
  );
}
