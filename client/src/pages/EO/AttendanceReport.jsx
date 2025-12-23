import { useState } from 'react';
import { fetchAttendanceReport, exportAttendancePdfUrl } from '../../api/eo.js';

export default function AttendanceReport(){
  const [filters, setFilters] = useState({ name:'', type:'', from:'', to:'' });
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const onChange = (k) => (e) => setFilters(s => ({ ...s, [k]: e.target.value }));

  const load = async () => {
    setError(null); setLoading(true);
    try{
      const res = await fetchAttendanceReport(filters);
      setData(res.data || []);
    }catch(e){
      setError(e.message || 'Failed');
    }finally{ setLoading(false); }
  };

  return (
    <div>
      <h2 className="mb">Attendance Report</h2>

      <div className="card mb">
        <div className="form-grid">
          <div>
            <label>Event name contains</label>
            <input value={filters.name} onChange={onChange('name')} />
          </div>
          <div>
            <label>Event type</label>
            <select value={filters.type} onChange={onChange('type')}>
              <option value="">Any</option>
              <option value="trip">Trip</option>
              <option value="bazaar">Bazaar</option>
              <option value="conference">Conference</option>
              <option value="workshop">Workshop</option>
            </select>
          </div>
          <div>
            <label>From (start date)</label>
            <input type="date" value={filters.from} onChange={onChange('from')} />
          </div>
          <div>
            <label>To (start date)</label>
            <input type="date" value={filters.to} onChange={onChange('to')} />
          </div>
        </div>
        <div style={{marginTop:12}}>
          <button className="btn" onClick={load} disabled={loading}>{loading ? 'Loading...' : 'Run Report'}</button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {data.length > 0 && (
        <div className="card mb" style={{padding:'16px', backgroundColor:'#f5f5f5'}}>
          <p style={{margin:0, fontSize:'16px', fontWeight:'600'}}>
            Total Attendances: <span style={{color:'#007bff'}}>{data.reduce((sum, r) => sum + (r.totalAttended || 0), 0)}</span>
          </p>
        </div>
      )}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Event</th>
              <th>Type</th>
              <th>Start</th>
              <th>Registered</th>
              <th>Attended</th>
              <th>No-show</th>
              <th>Attendance PDF</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 && <tr><td colSpan={7} className="muted">No results</td></tr>}
            {data.map(r => (
              <tr key={r.eventId}>
                <td>{r.title}</td>
                <td>{r.type}</td>
                <td>{r.startAt ? new Date(r.startAt).toLocaleString() : ''}</td>
                <td>{r.totalRegistrations}</td>
                <td>{r.totalAttended}</td>
                <td>{(r.totalRegistrations || 0) - (r.totalAttended || 0)}</td>
                <td>
                  <a className="btn" href={exportAttendancePdfUrl(r.eventId)} target="_blank" rel="noopener noreferrer">Download PDF</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
