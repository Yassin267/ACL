import { useState } from 'react';
import { fetchSalesReport } from '../../api/eo.js';

export default function SalesReport(){
  const [filters, setFilters] = useState({ name:'', type:'', from:'', to:'', sort:'' });
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const onChange = (k) => (e) => setFilters(s => ({ ...s, [k]: e.target.value }));

  const load = async () => {
    setError(null); setLoading(true);
    try{
      const res = await fetchSalesReport(filters);
      setData(res.data || []);
    }catch(e){
      setError(e.message || 'Failed');
    }finally{ setLoading(false); }
  };

  return (
    <div>
      <h2 className="mb">Sales Report</h2>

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
          <div>
            <label>Sort by revenue</label>
            <select value={filters.sort} onChange={onChange('sort')}>
              <option value="">Default (recent)</option>
              <option value="revenue_desc">Highest first</option>
              <option value="revenue_asc">Lowest first</option>
            </select>
          </div>
        </div>
        <div style={{marginTop:12}}>
          <button className="btn" onClick={load} disabled={loading}>{loading ? 'Loading...' : 'Run Report'}</button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Event</th>
              <th>Type</th>
              <th>Start</th>
              <th>Registrants</th>
              <th>Paid</th>
              <th>Total Paid</th>
              <th>Total Refunds</th>
              <th>Net Revenue</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 && <tr><td colSpan={8} className="muted">No results</td></tr>}
            {data.map(r => (
              <tr key={r.eventId}>
                <td>{r.title}</td>
                <td>{r.type}</td>
                <td>{r.startAt ? new Date(r.startAt).toLocaleString() : ''}</td>
                <td>{r.registrants}</td>
                <td>{r.paidCount}</td>
                <td>{(Number(r.totalPayments) || 0).toFixed(2)}</td>
                <td>{(Number(r.totalRefunds) || 0).toFixed(2)}</td>
                <td>{(Number(r.netRevenue) || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
