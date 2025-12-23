import { Home, Users, User, Calendar, FileText, Box, LogOut, Menu, Bell, PlusCircle, Users2, Gift, BarChart3 } from 'lucide-react';
import React, { useEffect, useState, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import Icon from '../assets/Icon.png';
import ThemeToggle from './ThemeToggle.jsx';
import * as meApi from '../api/me.js';
import { Roles, Academic } from '../utils/role.js';

export default function Sidebar(){
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(()=> false);
  const [openOnMobile, setOpenOnMobile] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotif, setShowNotif] = useState(false);
  const [notifMounted, setNotifMounted] = useState(false);
  const [toasts, setToasts] = useState([]);
  const notifRef = useRef(null);
  const notifBtnRef = useRef(null);
  const navigate = useNavigate();
  const prevNotifCountRef = useRef(0);

  useEffect(()=>{
    document.documentElement.style.setProperty('--sidebar-width', collapsed ? '72px' : '220px');
  },[collapsed]);

  useEffect(()=>{
    let mounted = true;
    if(!user){ setNotifications([]); return; }
    // load notifications via helper so we can re-use it when marking read
    async function loadNotifications(){
      try{
        const r = await meApi.notifications();
        if(mounted) {
          const newCount = (r.notifications || []).filter(n=>!n.read).length;
          // Check if there are new unread notifications
          if(newCount > prevNotifCountRef.current && prevNotifCountRef.current > 0){
            // New notification received - show toast
            const latestNotif = (r.notifications || []).find(n=>!n.read);
            if(latestNotif){
              const toastId = Date.now();
              setToasts(prev => [...prev, {id: toastId, message: latestNotif.message, type: 'info'}]);
              // Auto-remove after 5 seconds
              setTimeout(() => {
                setToasts(prev => prev.map(t => t.id === toastId ? {...t, closing: true} : t));
                setTimeout(() => {
                  setToasts(prev => prev.filter(t => t.id !== toastId));
                }, 300);
              }, 5000);
            }
          }
          prevNotifCountRef.current = newCount;
          setNotifications(r.notifications || []);
        }
      }catch(e){ if(mounted) setNotifications([]); }
    }
    loadNotifications();
    return ()=> mounted = false;
  },[user]);

  useEffect(()=>{
    if(showNotif) setNotifMounted(true);
    let timer;
    function onDocClick(e){
      const t = e.target;
      if(notifRef.current && notifBtnRef.current){
        if(!notifRef.current.contains(t) && !notifBtnRef.current.contains(t)){
          setShowNotif(false);
        }
      }
    }
    if(showNotif) document.addEventListener('mousedown', onDocClick);
    if(!showNotif && notifMounted){
      timer = setTimeout(()=> setNotifMounted(false), 220);
    }
    return ()=>{ document.removeEventListener('mousedown', onDocClick); if(timer) clearTimeout(timer); };
  },[showNotif, notifMounted]);

  function handleLogout(){
    try{ logout(); navigate('/login'); }catch(e){}
  }

  const links = [];
  if (!user) return null;

  const role = String(user.role || '').toLowerCase();
  const isAcademic = Academic.has(user.role);

  // Mirror Navbar link logic for consistency
  if (isAcademic) {
    links.push({ to: '/events', label: 'Events', icon: <Calendar size={18}/> });
    links.push({ to: '/events/suggest', label: 'Suggest Event', icon: <PlusCircle size={18}/> });
    links.push({ to: '/favorites', label: 'Favorites', icon: <Box size={18}/> });
    links.push({ to: '/gym', label: 'Gym', icon: <Users size={18}/> });
    links.push({ to: '/registrations', label: 'Registrations', icon: <FileText size={18}/> });
    links.push({ to: '/polls', label: 'Polls', icon: <BarChart3 size={18}/> });
    links.push({ to: '/subscription', label: 'Subscription', icon: <Gift size={18}/> });
    if (role === Roles.STUDENT) links.push({ to: '/courts', label: 'Courts', icon: <Home size={18}/> });
  }

  if (role === Roles.VENDOR) {
    links.push({ to: '/vendor', label: 'Vendor', icon: <Home size={18}/> });
    links.push({ to: '/vendor/bazaars', label: 'Bazaars', icon: <Box size={18}/> });
    links.push({ to: '/vendor/platform', label: 'Platform', icon: <Users2 size={18}/> });
    links.push({ to: '/vendor/requests', label: 'My requests', icon: <FileText size={18}/> });
    links.push({ to: '/vendor/upload-taxcard', label: 'Upload tax card', icon: <FileText size={18}/> });
      links.push({ to: '/vendor/loyalty', label: 'Loyalty Program', icon: <Users size={18}/> });
  }

  if (role === Roles.PROFESSOR) {
    links.push({ to: '/prof/workshops/create', label: 'Create workshop', icon: <PlusCircle size={18}/> });
    links.push({ to: '/prof/workshops/mine', label: 'My workshops', icon: <FileText size={18}/> });
    links.push({ to: '/prof/workshops/edit', label: 'Edit workshops', icon: <Users2 size={18}/> });
  }

  if (role === Roles.EVENT_OFFICE) {
    links.push({ to: '/eo', label: 'EO', icon: <Calendar size={18}/> });
    links.push({ to: '/eo/events/create', label: 'Create event', icon: <PlusCircle size={18}/> });
    links.push({ to: '/eo/events', label: 'Events manage', icon: <FileText size={18}/> });
    links.push({ to: '/eo/events/reports', label: 'Reports', icon: <BarChart3 size={18}/> });
    links.push({ to: '/admin/suggestions', label: 'Suggestions', icon: <Box size={18}/> });
    links.push({ to: '/eo/vendor-queue', label: 'Vendor queue', icon: <Box size={18}/> });
    links.push({ to: '/eo/workshops', label: 'Workshop queue', icon: <Users2 size={18}/> });
    links.push({ to: '/eo/gym', label: 'Gym manage', icon: <Home size={18}/> });
  }

  if (role === Roles.ADMIN) {
    links.push({ to: '/admin', label: 'Admin', icon: <User size={18}/> });
    links.push({ to: '/admin/users', label: 'Users', icon: <Users size={18}/> });
    links.push({ to: '/admin/events', label: 'Events', icon: <Calendar size={18}/> });
    links.push({ to: '/admin/events/reports', label: 'Reports', icon: <BarChart3 size={18}/> });
    links.push({ to: '/admin/suggestions', label: 'Suggestions', icon: <Box size={18}/> });
    links.push({ to: '/admin/registrations', label: 'Registrations', icon: <FileText size={18}/> });
    links.push({ to: '/admin/vendor-queue', label: 'Vendor queue', icon: <Box size={18}/> });
    links.push({ to: '/admin/create-user', label: 'Create user', icon: <PlusCircle size={18}/> });
  }

  if (role === Roles.PROFESSOR || role === Roles.STUDENT || role === Roles.STAFF || role === Roles.TA) {
    links.push({ to: '/wallet', label: 'My Wallet', icon: <Box size={18}/> });
  }

  if (isAcademic || role === Roles.EVENT_OFFICE || role === Roles.ADMIN) {
    links.push({ to: '/loyalty/vendors', label: 'Loyalty Vendors', icon: <Gift size={18}/> });
  }

  return (
    <nav className={`sidebar ${collapsed? 'collapsed':''} ${openOnMobile? 'open':''}`} aria-label="Main navigation">
      <div className="brand" style={{display:'flex',alignItems:'center',gap:12}}>
        <img src={Icon} alt="CampusConnect" style={{width:40,height:40}}/>
        {!collapsed && <div>
          <div style={{fontWeight:800}}>CampusConnect3</div>
          <div className="small muted">Hi, {user?.firstName || user?.email}</div>
        </div>}
      </div>

      <div style={{display:'flex',gap:6,marginTop:8}}>
        <button className="btn btn-ghost" onClick={()=> setCollapsed(c=>!c)} aria-pressed={collapsed} aria-label="Toggle sidebar" title={collapsed? 'Expand':'Collapse'}>
          <Menu size={16} />
        </button>
      </div>

      <div className="section" style={{marginTop:12}}>
        {links.map(l=> (
          <NavLink key={l.to} to={l.to} className={({isActive})=> isActive ? 'active':''} title={collapsed ? l.label : undefined} style={{display:'flex',alignItems:'center',gap:12,padding:10,borderRadius:10,marginBottom:6}}>
            <span className="icon" style={{width:28,display:'inline-flex',alignItems:'center',justifyContent:'center'}}>{l.icon}</span>
            {!collapsed && <span className="label">{l.label}</span>}
          </NavLink>
        ))}
      </div>

      <div className="footer">
        <div style={{position:'relative',width:'100%'}}>
          <button ref={notifBtnRef} className="notif-btn" aria-label="Notifications" onClick={()=>setShowNotif(s=>!s)} title="Notifications" style={{display:'flex',alignItems:'center',gap:10,padding:8,borderRadius:8,width:'100%'}}>
            <span className="icon"><Bell size={16} /></span>
            {!collapsed && <span className="label">Notifications</span>}
          </button>
          {notifications.filter(n=>!n.read).length>0 && <span className="badge" style={{position:'absolute',right:8,top:-6}}>{notifications.filter(n=>!n.read).length}</span>}

          {notifMounted && (
            <div ref={notifRef} className={`notif-popover left ${showNotif ? 'open' : 'closing'}`} style={{
              position:'fixed',
              left: collapsed ? 'calc(72px + 12px)' : 'calc(220px + 12px)',
              top: '50%',
              transform: 'translateY(-50%)',
              maxHeight: '80vh',
              maxWidth: 'calc(100vw - ' + (collapsed ? '120px' : '270px') + ')',
              transition: 'all 0.22s cubic-bezier(.2,.9,.3,1)'
            }}>
              <strong>Notifications</strong>
              <div style={{maxHeight:'60vh',overflowY:'auto',marginTop:8}}>
                {/** show only unread notifications in the popover **/}
                {notifications.filter(n=>!n.read).length===0 && <div className="small muted" style={{textAlign:'center',padding:'16px 8px'}}>📭 No unread notifications</div>}
                {notifications.filter(n=>!n.read).map(n=> (
                  <div key={n._id} className="notif-item" style={{padding:'10px',borderRadius:'8px',marginBottom:'8px',background:'rgba(109,124,255,0.08)',border:'1px solid rgba(109,124,255,0.15)',transition:'all 0.2s ease'}}>
                    <div style={{fontSize:'14px',fontWeight:'500',color:'var(--ink)',marginBottom:'4px'}}>{n.message}</div>
                    <div className="small muted" style={{fontSize:'12px'}}>{new Date(n.createdAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</div>
                    <button onClick={async ()=>{
                      try{
                        await meApi.markNotificationRead(n._id);
                        // refresh the notifications list from server so the UI reflects authoritative state
                        const res = await meApi.notifications();
                        setNotifications(res.notifications || []);
                      }catch(e){
                        console.error('Failed to mark notification read', e);
                      }
                    }} style={{marginTop:'6px',fontSize:'12px',padding:'6px 10px',borderRadius:'6px',border:'1px solid rgba(109,124,255,0.3)',background:'transparent',color:'var(--accent)',cursor:'pointer',transition:'all 0.2s ease'}}>✓ Mark read</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="icon" style={{display:'flex',alignItems:'center',gap:10,padding:6,borderRadius:8,width: collapsed ? '100%' : '25%'}}><ThemeToggle /></div>

        <div className="footer-item" style={{display:'flex',alignItems:'center',gap:10,padding:6,borderRadius:8,width:'100%'}}> 
          <button className="btn btn-ghost" onClick={handleLogout} aria-label="Logout" title="Logout" style={{display:'flex',alignItems:'center',gap:10}}>
            <LogOut size={16}/>
            {!collapsed && <span className="label">Logout</span>}
          </button>
        </div>
      </div>

      {/* Toast notifications */}
      <div className="toast-wrap">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast-${toast.type}${toast.closing ? ' closing' : ''}`}>
            <span>🔔</span>
            <div style={{flex:1}}>{toast.message}</div>
          </div>
        ))}
      </div>
    </nav>
  );
}
