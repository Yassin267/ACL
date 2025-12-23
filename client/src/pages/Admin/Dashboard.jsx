import { useEffect, useState } from "react";
import * as me from "../../api/me.js";
import Stat from "../../components/Stat.jsx";
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';

export default function AdminDash(){
  const { user } = useAuth();
  const [data,set]=useState(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let mounted = true;
    me.dashboard().then(r=>{ if(mounted) set(r); }).catch(()=>{}).finally(()=>{ if(mounted) setLoading(false); });
    return ()=> mounted = false;
  },[]);

  if(loading) return <div className="card small">Loading…</div>;
  const s=(data && data.stats) || {};

  return (
    <div>
      <div className="card" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
        <div>
          <h2 style={{margin:0}}>Admin Dashboard</h2>
          <div className="small muted" style={{marginTop:6}}>Welcome back, {user?.firstName || user?.email} — overview of users, events, and registrations</div>
        </div>
      </div>
            <div style={{height:16}} />

      <section aria-label="Admin Details">
        <div className="card">
          <h3 style={{marginTop:0}}>Logged in Admin</h3>
          <div style={{display:'grid',gridTemplateColumns:'140px 1fr',gap:8,marginTop:8}}>
            <div style={{fontWeight:700}}>Email</div>
            <div>{user?.email}</div>

            <div style={{fontWeight:700}}>Role</div>
            <div>{user?.role}</div>
          </div>
        </div>
      </section>
      <div style={{height:16}} />

      <div className="row cols-3" role="region" aria-label="Admin statistics">
        <Stat label="Users total" value={s.usersTotal||0} emoji="👥"/>
        <Stat label="Blocked" value={s.usersBlocked||0} emoji="⛔"/>
        <Stat label="Unverified" value={s.usersUnverified||0} emoji="✉️"/>
        <Stat label="Upcoming events" value={s.upcomingEvents||0} emoji="📅"/>
        <Stat label="Registrations total" value={s.regsTotal||0} emoji="📝"/>
      </div>
          </div>

  );
}
