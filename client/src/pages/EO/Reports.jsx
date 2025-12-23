import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/AuthContext.jsx';
import { fetchAttendanceReport, fetchDemandHeatmap, fetchDemandForecast, forecastCapacity, exportAttendancePdfUrl } from '../../api/eo.js';
import * as adminApi from '../../api/adminjs/admin.js';

export default function Reports(){
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [mode, setMode] = useState(() => {
    // Restore mode from localStorage or default to 'attendance'
    return localStorage.getItem('reportsMode') || 'attendance';
  });
  const [filters, setFilters] = useState({ name:'', type:'', from:'', to:'', sort:'' });
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  
  // Forecasting state
  const [selectedType, setSelectedType] = useState('workshop');
  const [proposedCapacity, setProposedCapacity] = useState(50);
  const [capacityForecast, setCapacityForecast] = useState(null);
  const [forecasting, setForecasting] = useState(false);

  const onChange = (k) => (e) => setFilters(s => ({ ...s, [k]: e.target.value }));

  // Save mode to localStorage whenever it changes
  const changeMode = (newMode) => {
    setMode(newMode);
    localStorage.setItem('reportsMode', newMode);
  };

  const load = async () => {
    setError(null); setLoading(true);
    try{
      if(mode === 'attendance'){
        const attendanceApi = isAdmin ? adminApi.getAttendanceReport : fetchAttendanceReport;
        const res = await attendanceApi(filters);
        setData(res.data || []);
      } else if(mode === 'demand') {
        const res = await fetchDemandHeatmap();
        setData(res.data || []);
      } else if(mode === 'forecasting') {
        const res = await fetchDemandForecast();
        setData(res.predictions || []);
      }
    }catch(e){
      setError(e.message || 'Failed');
    }finally{ setLoading(false); }
  };

  const handleForecastCapacity = async () => {
    setForecasting(true);
    try {
      const result = await forecastCapacity(selectedType, parseInt(proposedCapacity));
      setCapacityForecast(result);
    } catch (e) {
      setError(e.message || 'Forecasting failed');
    } finally {
      setForecasting(false);
    }
  };

  // Auto-load forecasting data when switching to forecasting tab
  useEffect(() => {
    if (mode === 'forecasting') {
      load();
    }
  }, [mode]);

  return (
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12}}>
        <h2 className="mb">Reports</h2>
        <div>
          <button className={`btn ${mode==='attendance'? 'primary':''}`} onClick={()=>changeMode('attendance')} style={{marginRight:8}}>Attendance</button>
          <button className={`btn ${mode==='demand'? 'primary':''}`} onClick={()=>changeMode('demand')} style={{marginRight:8}}>Demand</button>
          <button className={`btn ${mode==='forecasting'? 'primary':''}`} onClick={()=>changeMode('forecasting')}>Forecasting</button>
        </div>
      </div>

      <div className="card mb">
        <div className="form-grid">
          {mode === 'forecasting' ? (
            <div>
              <label>Forecasting Dashboard</label>
              <div className="muted">Historical demand patterns and capacity insights.</div>
            </div>
          ) : mode !== 'demand' ? (
            <>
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

            </>
          ) : (
            <div>
              <label>Demand view</label>
              <div className="muted">Shows hottest events by waitlist and utilization.</div>
            </div>
          )}
        </div>
        {mode !== 'forecasting' && (
          <div style={{marginTop:12}}>
            <button className="btn" onClick={load} disabled={loading}>{loading ? 'Loading...' : 'Run Report'}</button>
          </div>
        )}
      </div>

      {error && <div className="error">{error}</div>}

      <div className="card">
        {mode === 'attendance' ? (
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Type</th>
                <th>Start</th>
                <th>Registrations</th>
                <th>Attended</th>
                <th>Attendance PDF</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={6} className="muted">No results</td></tr>}
              {data.map(r => {
                const now = new Date();
                const eventStart = r.startAt ? new Date(r.startAt) : null;
                const isFuture = eventStart && eventStart > now;
                const metric = isFuture ? r.totalRegistrations : r.totalAttended;
                const pdfUrl = isAdmin ? adminApi.exportAttendancePdfUrl(r.eventId) : exportAttendancePdfUrl(r.eventId);
                return (
                  <tr key={r.eventId}>
                    <td>{r.title}</td>
                    <td>{r.type}</td>
                    <td>{eventStart ? eventStart.toLocaleString() : ''}</td>
                    <td>{r.totalRegistrations}</td>
                    <td>{isFuture ? 'Registrations' : 'Attendance'}: {metric}</td>
                    <td>
                      <a className="btn" href={pdfUrl} target="_blank" rel="noopener noreferrer">Download PDF</a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : mode === 'demand' ? (
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Type</th>
                <th>Start</th>
                <th>Capacity</th>
                <th>Registered</th>
                <th>Waitlist</th>
                <th>Utilization</th>
                <th>Demand score</th>
                <th>Vendor interest</th>
                <th>Momentum</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={10} className="muted">No results</td></tr>}
              {data.map(r => {
                const now = new Date();
                const eventStart = r.startAt ? new Date(r.startAt) : null;
                const isFuture = eventStart && eventStart > now;
                const metric = isFuture ? r.registered : r.totalAttended;
                return (
                  <tr key={r.eventId}>
                    <td>{r.title}</td>
                    <td>{r.type}</td>
                    <td>{eventStart ? eventStart.toLocaleString() : ''}</td>
                    <td>{r.capacity || '—'}</td>
                    <td>{r.registered}</td>
                    <td>{r.waitlisted}</td>
                    <td>{r.utilization != null ? `${Math.round(r.utilization*100)}%` : '—'}</td>
                    <td>{r.demandScore != null ? r.demandScore.toFixed(2) : '—'}</td>
                    <td>{r.vendorInterest || 0}</td>
                    <td>{isFuture ? 'Registrations' : 'Attendance'}: {metric}/{r.capacity || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <ForecastingView 
            data={data} 
            selectedType={selectedType}
            setSelectedType={setSelectedType}
            proposedCapacity={proposedCapacity}
            setProposedCapacity={setProposedCapacity}
            capacityForecast={capacityForecast}
            handleForecastCapacity={handleForecastCapacity}
            forecasting={forecasting}
          />
        )}
      </div>
    </div>
  );
}

function ForecastingView({ data, selectedType, setSelectedType, proposedCapacity, setProposedCapacity, capacityForecast, handleForecastCapacity, forecasting }) {
  const getPressureColor = (pressure) => {
    switch (pressure) {
      case 'high': return '#dc3545';
      case 'medium': return '#ffc107';
      case 'low': return '#28a745';
      default: return '#6c757d';
    }
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* Historical Forecasts */}
      <div>
        <h3 style={{ marginTop: 0 }}>Historical Demand Patterns</h3>
        {data.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#999' }}>
            No historical data available. Events need to be completed for forecasting.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {data.map((forecast, idx) => (
              <div key={idx} style={{ 
                border: '1px solid #ddd', 
                borderLeft: `4px solid ${getPressureColor(forecast.avgWaitlistPressure)}`,
                padding: '16px',
                borderRadius: '4px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div>
                    <h4 style={{ margin: 0, textTransform: 'capitalize' }}>{forecast.eventType}</h4>
                    <small style={{ color: '#666' }}>Based on {forecast.eventCount} past events</small>
                  </div>
                  <span style={{
                    padding: '4px 12px',
                    borderRadius: '4px',
                    backgroundColor: getPressureColor(forecast.avgWaitlistPressure),
                    color: 'white',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    height: 'fit-content'
                  }}>
                    {forecast.avgWaitlistPressure.toUpperCase()} DEMAND
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '12px' }}>
                  <div>
                    <div style={{ fontSize: '14px', color: '#666', marginBottom: '4px' }}>Avg Capacity Utilization</div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold' }}>
                      {(forecast.avgCapacityUtilization * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '14px', color: '#666', marginBottom: '4px' }}>Avg Waitlist Ratio</div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold' }}>
                      {(forecast.avgWaitlistRatio * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                {forecast.peakMonths && forecast.peakMonths.length > 0 && (
                  <div style={{ backgroundColor: '#f5f5f5', padding: '8px', borderRadius: '4px', fontSize: '14px' }}>
                    <div style={{ color: '#666', marginBottom: '4px' }}>Peak Months:</div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {forecast.peakMonths.map((pm, i) => (
                        <span key={i} style={{ padding: '3px 8px', backgroundColor: 'white', borderRadius: '3px' }}>
                          {pm.month} ({pm.eventCount})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
