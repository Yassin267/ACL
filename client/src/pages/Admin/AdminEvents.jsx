import EventsList from "../Events/EventsList.jsx";
import { useAuth } from "../../auth/AuthContext.jsx";

export default function AdminEvents(){
  const { user } = useAuth();
  return (
    <div>
      <div className="card" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
        <div>
          <h2 style={{margin:0}}>Admin — Events</h2>
          <div className="small muted" style={{marginTop:6}}>View and manage events (archive, export, force-delete).</div>
        </div>
      </div>
      <div style={{height:12}} />
      <EventsList />
    </div>
  );
}
