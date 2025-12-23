import { useState } from 'react';
import * as adminApi from '../../api/adminjs/admin.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function AttendeeReport() {
  const { showToast } = useToast();
  const [filters, setFilters] = useState({
    eventName: '',
    eventType: '',
    startDate: '',
    endDate: '',
    sortBy: 'count-desc'
  });

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleLoadReport(e) {
    e?.preventDefault();
    setLoading(true);
    try {
      const data = await adminApi.getAttendeeReport(filters);
      setReport(data);
      const msgText = `Loaded ${data.report.length} events with ${data.totalAttendees} total attendees`;
      showToast(msgText, 'success');
    } catch (err) {
      const errMsg = err?.response?.data?.message || err.message || 'Failed to load report';
      showToast(errMsg, 'error');
      console.error('Report error:', err);
    } finally {
      setLoading(false);
    }
  }

  function downloadCSV() {
    if (!report || report.report.length === 0) {
      showToast('No data to export', 'info');
      return;
    }

    const headers = ['Event Title', 'Event Type', 'Event Date', 'Registered Count', 'External Count', 'Internal Count', 'Attended Count'];
    const rows = report.report.map(e => [
      e.eventTitle,
      e.eventType,
      new Date(e.eventDate).toLocaleDateString(),
      e.registeredCount,
      e.externalCount,
      e.internalCount,
      e.attendedCount
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendee-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <h3>Attendee Count Report</h3>
        <form onSubmit={handleLoadReport} style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <label>Event Name (search)</label>
              <input
                type="text"
                placeholder="e.g., Workshop"
                value={filters.eventName}
                onChange={e => setFilters({ ...filters, eventName: e.target.value })}
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label>Event Type</label>
              <select
                value={filters.eventType}
                onChange={e => setFilters({ ...filters, eventType: e.target.value })}
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              >
                <option value="">All Types</option>
                <option value="workshop">Workshop</option>
                <option value="trip">Trip</option>
                <option value="bazaar">Bazaar</option>
                <option value="conference">Conference</option>
                <option value="platform">Platform</option>
              </select>
            </div>

            <div>
              <label>Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={e => setFilters({ ...filters, startDate: e.target.value })}
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label>End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={e => setFilters({ ...filters, endDate: e.target.value })}
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label>Sort By</label>
              <select
                value={filters.sortBy}
                onChange={e => setFilters({ ...filters, sortBy: e.target.value })}
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              >
                <option value="count-desc">Attendance (High to Low)</option>
                <option value="count-asc">Attendance (Low to High)</option>
                <option value="date">Event Date</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={loading} style={{ padding: '10px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}>
            {loading ? 'Loading...' : 'Load Report'}
          </button>
        </form>
      </div>

      {report && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3>Results: {report.report.length} Events</h3>
            <button onClick={downloadCSV} style={{ padding: '8px 16px', background: '#28a745', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}>
              📥 Export CSV
            </button>
          </div>

          {report.report.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #ddd', background: '#f5f5f5' }}>
                    <th style={{ padding: 12, textAlign: 'left' }}>Event Title</th>
                    <th style={{ padding: 12, textAlign: 'left' }}>Type</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>Registered</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>External</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>Internal</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>Attended</th>
                    <th style={{ padding: 12, textAlign: 'left' }}>Event Date</th>
                  </tr>
                </thead>
                <tbody>
                  {report.report.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: 12 }}><strong>{row.eventTitle}</strong></td>
                      <td style={{ padding: 12 }}><span style={{ textTransform: 'capitalize' }}>{row.eventType}</span></td>
                      <td style={{ padding: 12, textAlign: 'center', fontWeight: 'bold' }}>{row.registeredCount}</td>
                      <td style={{ padding: 12, textAlign: 'center', color: '#666' }}>{row.externalCount}</td>
                      <td style={{ padding: 12, textAlign: 'center', color: '#666' }}>{row.internalCount}</td>
                      <td style={{ padding: 12, textAlign: 'center', color: '#28a745' }}>{row.attendedCount}</td>
                      <td style={{ padding: 12 }}>{new Date(row.eventDate).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: '#999' }}>
              No events found matching the filters.
            </div>
          )}

          <div style={{ marginTop: 16, padding: 12, background: '#f9f9f9', borderRadius: 4, borderLeft: '4px solid #007bff' }}>
            <div style={{ fontWeight: 'bold', marginBottom: 4 }}>Summary</div>
            <div>Total Events: <strong>{report.totalEvents}</strong></div>
            <div>Total Attendees: <strong>{report.totalAttendees}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
}
