import { Link } from 'react-router-dom';
import Logo from '../../assets/Logo.png';
import ThemeToggle from '../../components/ThemeToggle.jsx';

export default function Home(){
  return (
    <div className="page-hero" style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,position:'relative'}}>
      <div style={{position:'absolute',top:16,right:16}}><ThemeToggle/></div>
      <div style={{maxWidth:720,width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:20}}>

        {/* Logo on top */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'center'}}>
          <img src={Logo} alt="CampusConnect3" style={{width:140,height:'auto',borderRadius:12,objectFit:'contain'}} />
        </div>

        {/* Card below */}
        <aside className="card" style={{padding:24,width:'100%'}}>
          <h2 style={{marginTop:0}}>Welcome to CampusConnect3</h2>
          <p className="small muted">A role-aware campus hub for events, vendors, courts and gym sessions.</p>

          <div style={{display:'grid',gap:10,marginTop:12}}>
            <Link to="/login" className="btn btn-primary">Log in</Link>
            <Link to="/signup" className="btn btn-secondary">Sign up</Link>
            <Link to="/contact" className="btn btn-ghost">Contact Us</Link>
          </div>

          <hr />
          <div style={{marginTop:8}}>
            <div className="small muted">For students</div>
            <ul>
              <li>Browse & register for events</li>
              <li>Reserve courts & join gym sessions</li>
            </ul>

            <div className="small muted" style={{marginTop:8}}>For vendors</div>
            <ul>
              <li>Request bazaars and booths</li>
              <li>Manage staff QR codes & payments</li>
            </ul>
          </div>

          <div style={{marginTop:14}} className="small muted">By continuing you agree to the campus usage policy.</div>
        </aside>
      </div>
    </div>
  );
}
