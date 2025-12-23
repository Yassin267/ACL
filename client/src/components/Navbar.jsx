import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { Roles, Academic } from "../utils/role.js";
import { useEffect, useState, useMemo } from 'react';
import * as meApi from '../api/me.js';

export default function Navbar(){
  const { user, logout } = useAuth();
  const isAcademic = useMemo(() => user && Academic.has(user.role), [user?.role]);
  const link = (to,txt)=> <NavLink to={to} className={({isActive})=> isActive? 'active': ''}>{txt}</NavLink>;
  const [notifications, setNotifications] = useState([]);
  const [showNotif, setShowNotif] = useState(false);
  const canVote = useMemo(() => user && ['student', 'staff', 'ta', 'professor'].includes(String(user.role || '').toLowerCase()), [user?.role]);
  const unreadCount = useMemo(() => notifications.filter(n=>!n.read).length, [notifications]);

  useEffect(()=>{
    let mounted = true;
    if(!user) { setNotifications([]); return; }
    
    // Fetch notifications immediately
    meApi.notifications()
      .then(r=>{ 
        console.log('[Navbar] Fetched notifications:', r.notifications?.length || 0, r.notifications);
        if(mounted) setNotifications(r.notifications || []); 
      })
      .catch(err => console.error('[Navbar] Failed to fetch notifications:', err));
    
    // Poll for new notifications every 30 seconds
    const interval = setInterval(()=>{
      meApi.notifications()
        .then(r=>{ if(mounted) setNotifications(r.notifications || []); })
        .catch(()=>{});
    }, 30000);
    
    return ()=> { 
      mounted = false; 
      clearInterval(interval);
    }
  },[user]);

  return (
    <div className="nav">
      <div className="container" style={{display:'flex',gap:12,alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',gap:8,alignItems:'center'}}>
          <span style={{fontWeight:900}}>🎓 CampusConnect3</span>
          {!user && (<>
            {link('/','Home')}
            {link('/login','Login')}
            {link('/signup','Sign up')}
            {link('/contact','Contact')}
          </>)}
          {user && (<>
            {Academic.has(user.role) && <>
              {link('/events','Events')}
              {link('/events/suggest','Suggest Event')}
              {link('/subscription','⭐ Subscribe')}
              {link('/favorites','Favorites')}
              {link('/gym','Gym')}
              {link('/registrations','My registrations')}
              {user.role==='student' && link('/courts','Courts')}
              {canVote && link('/polls','🗳️ Vendor Polls')}
            </>}
            {user.role===Roles.VENDOR && <>
              {link('/vendor','Vendor')}
              {link('/vendor/bazaars','Bazaars')}
              {link('/vendor/platform','Platform')}
              {link('/vendor/requests','My requests')}
            </>}
            {user.role===Roles.PROFESSOR && <>
              {link('/prof/workshops/create','Create workshop')}
              {link('/prof/workshops/mine','My workshops')}
              {link('/prof/workshops/edit','Edit workshops')}
              {canVote && link('/polls','🗳️ Vendor Polls')}
            </>}
            {user.role===Roles.EVENT_OFFICE && <>
              {link('/eo','EO')}
              {link('/eo/events','Events manage')}
              {link('/admin/suggestions','Suggestions')}
              {link('/eo/vendor-queue','Vendor queue')}
              {link('/eo/workshops','Workshop queue')}
              {link('/eo/gym','Gym manage')}
              {link('/eo/events/create','Create event')}
            </>}
            {user.role===Roles.ADMIN && <>
              {link('/admin','Admin')}
              {link('/admin/users','Users')}
              {link('/admin/events','Events')}
              {link('/admin/suggestions','Suggestions')}
              {link('/admin/registrations','Registrations')}
              {link('/admin/vendor-queue','Vendor queue')}
              {link('/admin/reports/attendees','📊 Attendees')}
              {link('/admin/reports/sales','💰 Sales')}
              {link('/admin/create-user','Create user')}
            </>}
            {user.role!==Roles.ADMIN && link('/contact','Contact')}
            {user.role && (
              <>
                {isAcademic && link('/wallet','My Wallet')}
              </>
            )}
          </>)}
        </div>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          {user && (
            <div style={{position:'relative', display:'inline-flex', alignItems:'center'}}>
              <button aria-label="Notifications" onClick={()=>setShowNotif(s=>!s)} style={{marginRight:6,padding:'0',background:'none',border:'none',cursor:'pointer',fontSize:'20px',lineHeight:'1'}}>
                🔔
              </button>
              {unreadCount>0 && <span style={{position:'absolute',top:'-8px',right:'-8px',backgroundColor:'#ef4444',color:'white',borderRadius:'50%',width:'22px',height:'22px',fontSize:'11px',fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid white',boxShadow:'0 2px 4px rgba(0,0,0,0.2)'}}>{unreadCount}</span>}
              {showNotif && (
                <div style={{position:'absolute',right:0,top:28,background:'#fff',border:'1px solid #ddd',padding:8,minWidth:280,zIndex:50}}>
                  <strong>Notifications</strong>
                  <div style={{maxHeight:300,overflow:'auto',marginTop:8}}>
                    {notifications.length===0 && <div className="small muted">No notifications</div>}
                    {notifications.map(n=> (
                      <div key={n._id} style={{padding:8,borderBottom:'1px solid #eee'}}>
                        <div style={{fontSize:13,display:'flex',alignItems:'flex-start',gap:6}}>
                          <span>{n.meta?.eventType === 'trip' ? '✈️' : n.meta?.eventType === 'bazaar' ? '🛍️' : n.meta?.eventType === 'conference' ? '🎤' : '📢'}</span>
                          <div>{n.message}</div>
                        </div>
                        <div className="small muted">{new Date(n.createdAt).toLocaleString()}</div>
                        {!n.read && <div><button onClick={async ()=>{ try{ await meApi.markNotificationRead(n._id); n.read=true; setNotifications(s=>s.map(x=> x._id===n._id?{...x,read:true}:x)); }catch(e){}}}>Mark read</button></div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {user && <span className="small">Hi, {user.firstName||user.email} <span className="badge">{user.role}</span></span>}
          {user && <button style={{marginLeft:10}} onClick={logout}>Logout</button>}
        </div>
      </div>
    </div>
  );
}
