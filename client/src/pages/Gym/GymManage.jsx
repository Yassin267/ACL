import { useEffect, useState } from "react";
import * as api from "../../api/gym.js";
import { useToast } from "../../context/ToastContext.jsx";
import dayjs from "dayjs";
import { useAuth } from "../../auth/AuthContext.jsx";

export default function GymManage(){
  const { showToast } = useToast();
  const { user } = useAuth();
  const [month,setMonth]=useState(dayjs().format('YYYY-MM'));
  const [items,setItems]=useState([]);
  const [editingId,setEditingId]=useState(null);
  const [editData,setEditData]=useState({});

  // Only events_office or admin can access this page
  if (user?.role !== 'events_office' && user?.role !== 'admin') {
    return <div className="card"><p>❌ You don't have permission to manage gym sessions.</p></div>;
  }

  const load=()=> api.list({month}).then(setItems).catch(()=>setItems([]));
  useEffect(()=>{ load(); },[month]);

  async function create(e){ 
    e.preventDefault(); 
    const f=new FormData(e.currentTarget);
    const payload=Object.fromEntries(f.entries());
    console.log('Creating gym session:', payload);
    try{ 
      const result = await api.create(payload); 
      console.log('Created:', result);
      showToast('✅ Created', 'success'); 
      if (e.currentTarget) {
        e.currentTarget.reset();
      }
      load(); 
    } catch(err){ 
      console.error('Create error:', err);
      showToast(err?.response?.data?.message || err.message || 'Failed', 'error'); 
    }
  }

  async function handleEdit(session) {
    setEditingId(session._id);
    setEditData({ date: session.date, durationMinutes: session.durationMinutes });
  }

  async function saveEdit(id) {
    try {
      await api.update(id, editData);
      showToast('✅ Updated', 'success');
      setEditingId(null);
      load();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update', 'error');
    }
  }

  async function remove(id){ if(!confirm('Delete session?'))return; await api.remove(id).catch(()=>{}); load(); }

  return (
    <div className="grid" style={{gap:16}}>
      <form className="card" onSubmit={create}>
        <h3 style={{marginBottom:16}}>Create session 🏋️</h3>
        
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:16}}>
          <div>
            <label>Type</label>
            <input name="type" placeholder="Yoga / Cardio / Weights" required/>
          </div>
          <div>
            <label>Date & Time</label>
            <input type="datetime-local" name="date" required/>
          </div>
        </div>

        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
          <div>
            <label>Duration (minutes)</label>
            <input name="durationMinutes" type="number" min="15" max="240" defaultValue="60" required/>
          </div>
          <div>
            <label>Max Participants</label>
            <input name="maxParticipants" type="number" min="1" defaultValue="20" required/>
          </div>
        </div>

        <button style={{marginTop:16,width:'100%'}}>Create Session</button>
      </form>

      <div className="card">
        <h3 style={{marginBottom:16}}>Upcoming/Past</h3>
        <div style={{marginBottom:16}}>
          <label>Filter by Month</label>
          <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/>
        </div>
        <table className="table">
          <thead><tr><th>Date</th><th>Type</th><th>Dur</th><th>Max</th><th>Participants</th><th/></tr></thead>
          <tbody>
          {items.map(s=>(
            <tr key={s._id}>
              {editingId === s._id ? (
                <>
                  <td><input type="datetime-local" value={editData.date} onChange={e=>setEditData({...editData, date: e.target.value})}/></td>
                  <td>{s.type}</td>
                  <td><input type="number" min="15" max="240" value={editData.durationMinutes} onChange={e=>setEditData({...editData, durationMinutes: Number(e.target.value)})}/></td>
                  <td>{s.maxParticipants}</td>
                  <td>{s.participants?.length || 0}/{s.maxParticipants}</td>
                  <td>
                    <button onClick={()=>saveEdit(s._id)} className="btn-sm">Save</button>
                    <button onClick={()=>setEditingId(null)} className="btn-sm">Cancel</button>
                  </td>
                </>
              ) : (
                <>
                  <td>{dayjs(s.date).format('YYYY-MM-DD HH:mm')}</td>
                  <td>{s.type}</td>
                  <td>{s.durationMinutes}</td>
                  <td>{s.maxParticipants}</td>
                  <td>{s.participants?.length || 0}/{s.maxParticipants}</td>
                  <td>
                    <button onClick={()=>handleEdit(s)} className="btn-sm">Edit</button>
                    <button onClick={()=>remove(s._id)} className="btn-sm btn-danger">Delete</button>
                  </td>
                </>
              )}
            </tr>
          ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
