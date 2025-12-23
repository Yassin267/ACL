import { useEffect, useState } from "react";
import * as api from "../../api/gym.js";import { useToast } from '../../context/ToastContext.jsx';import dayjs from "dayjs";
import { useAuth } from "../../auth/AuthContext.jsx";

export default function GymPage(){
  const { user } = useAuth();
  const [month,setMonth]=useState(dayjs().format('YYYY-MM'));
  const [items,setItems]=useState([]);
  const [loading,setLoading]=useState({});
  const [registered,setRegistered]=useState(new Set());
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const load=()=> api.list({month}).then(setItems).catch(()=>setItems([]));
  useEffect(()=>{ load(); },[month]);

  const currentDate = dayjs(month);
  const currentYear = currentDate.year();
  const currentMonth = currentDate.month();
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  function handleMonthSelect(m) {
    setMonth(dayjs(`${currentYear}-${m+1}`).format('YYYY-MM'));
    setShowMonthPicker(false);
  }

  function handleYearChange(e) {
    const newYear = e.target.value;
    setMonth(dayjs(`${newYear}-${currentMonth+1}`).format('YYYY-MM'));
  }

  function handleClear() {
    setMonth(dayjs().format('YYYY-MM'));
    setShowMonthPicker(false);
  }

  function handleThisMonth() {
    setMonth(dayjs().format('YYYY-MM'));
    setShowMonthPicker(false);
  }

  async function handleRegister(sessionId) {
    setLoading(prev => ({ ...prev, [sessionId]: true }));
    try {
      await api.register(sessionId);
      setRegistered(prev => new Set([...prev, sessionId]));
      showToast('✅ Registered successfully!', 'success');
      load();
    } catch (err) {
      const waitlistAvailable = err?.response?.status === 409 && err?.response?.data?.waitlistAvailable;
      if (waitlistAvailable) {
        const join = window.confirm('Session is full. Join the waitlist?');
        if (join) {
          try {
            const resp = await api.register(sessionId, true);
            showToast(resp?.position ? `📝 Added to waitlist (position ${resp.position})` : '📝 Added to waitlist', 'info');
            load();
            return;
          } catch (err2) {
            showToast('❌ ' + (err2.response?.data?.message || 'Failed to join waitlist'), 'error');
            return;
          }
        }
        return;
      }
      showToast('❌ ' + (err?.response?.data?.message || 'Registration failed'), 'error');
    } finally {
      setLoading(prev => ({ ...prev, [sessionId]: false }));
    }
  }

  async function handleUnregister(sessionId) {
    if (!window.confirm('Unregister from this session?')) return;
    setLoading(prev => ({ ...prev, [sessionId]: true }));
    try {
      await api.unregister(sessionId);
      setRegistered(prev => {
        const newSet = new Set(prev);
        newSet.delete(sessionId);
        return newSet;
      });
      showToast('✅ Unregistered successfully!', 'success');
      load();
    } catch (err) {
      showToast('❌ ' + (err.response?.data?.message || 'Unregistration failed'), 'error');
    } finally {
      setLoading(prev => ({ ...prev, [sessionId]: false }));
    }
  }

  if (!Array.isArray(items)) return <div className="card"><p>Loading...</p></div>;

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <h2>Upcoming/Past</h2>
        <label style={{display:'block',marginTop:16,marginBottom:8,color:'#aaa',fontSize:'14px'}}>Month</label>
        
        <div style={{position:'relative'}}>
          <button
            onClick={() => setShowMonthPicker(!showMonthPicker)}
            style={{
              width:'100%',
              padding:'12px 16px',
              fontSize:'16px',
              border:'1px solid #444',
              borderRadius:'8px',
              backgroundColor:'transparent',
              color:'#fff',
              cursor:'pointer',
              display:'flex',
              justifyContent:'space-between',
              alignItems:'center'
            }}
          >
            <span>{currentDate.format('MMMM YYYY')}</span>
            <span>📅</span>
          </button>

          {showMonthPicker && (
            <div style={{
              position:'absolute',
              top:'100%',
              left:0,
              width:'300px',
              marginTop:'8px',
              backgroundColor:'#fff',
              color:'#000',
              borderRadius:'8px',
              padding:'16px',
              zIndex:1000,
              boxShadow:'0 4px 12px rgba(0,0,0,0.3)'
            }}>
              <div style={{marginBottom:'16px',textAlign:'center',fontSize:'18px',fontWeight:'bold'}}>
                <input 
                  type="number" 
                  value={currentYear} 
                  onChange={handleYearChange}
                  style={{width:'100%',padding:'8px',fontSize:'16px',border:'1px solid #ccc',borderRadius:'4px'}}
                />
              </div>

              <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:'8px',marginBottom:'16px'}}>
                {months.map((m,i) => (
                  <button
                    key={m}
                    onClick={() => handleMonthSelect(i)}
                    style={{
                      padding:'12px',
                      border:'none',
                      borderRadius:'4px',
                      backgroundColor: i === currentMonth ? '#007bff' : '#f0f0f0',
                      color: i === currentMonth ? '#fff' : '#000',
                      cursor:'pointer',
                      fontWeight: i === currentMonth ? 'bold' : 'normal',
                      fontSize:'14px'
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div style={{display:'flex',justifyContent:'space-between',gap:'8px'}}>
                <button
                  onClick={handleClear}
                  style={{flex:1,padding:'8px',border:'none',borderRadius:'4px',backgroundColor:'transparent',color:'#007bff',cursor:'pointer',fontSize:'14px'}}
                >
                  Clear
                </button>
                <button
                  onClick={handleThisMonth}
                  style={{flex:1,padding:'8px',border:'none',borderRadius:'4px',backgroundColor:'transparent',color:'#007bff',cursor:'pointer',fontSize:'14px'}}
                >
                  This month
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h3>Sessions 💪</h3>
        <table className="table">
          <thead><tr><th>Date</th><th>Type</th><th>Dur</th><th>Max</th><th>Participants</th><th/></tr></thead>
          <tbody>
          {items.map(s=>{
            const isFull = (s.participants?.length || 0) >= s.maxParticipants;
            const isRegistered = registered.has(s._id);
            return (
              <tr key={s._id}>
                <td>{dayjs(s.date).format('YYYY-MM-DD HH:mm')}</td>
                <td>{s.type}</td>
                <td>{s.durationMinutes}</td>
                <td>{s.maxParticipants}</td>
                <td>{(s.participants?.length || 0)}/{s.maxParticipants}{s.waitlist?.length ? ` (+${s.waitlist.length} waitlist)` : ''}</td>
                <td>
                  {isRegistered ? (
                    <button onClick={() => handleUnregister(s._id)} disabled={loading[s._id]} className="btn-sm btn-danger">
                      {loading[s._id] ? '⏳' : 'Unregister'}
                    </button>
                  ) : (
                    <button onClick={() => handleRegister(s._id)} disabled={loading[s._id]} className="btn-sm">
                      {loading[s._id] ? '⏳' : isFull ? 'Join waitlist' : 'Register'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
