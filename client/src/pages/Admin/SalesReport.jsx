import { useState } from 'react';
import * as adminApi from '../../api/adminjs/admin.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function SalesReport() {
  const { showToast } = useToast();
  const [filters, setFilters] = useState({
    eventName: '',
    eventType: '',
    startDate: '',
    endDate: '',
    sortBy: 'revenue-desc'
  });

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleLoadReport(e) {
    e?.preventDefault();
    setLoading(true);
    try {
      const data = await adminApi.getSalesReport(filters);
      setReport(data);
      const msgText = `Loaded ${data.report.length} events with total revenue: $${data.totalRevenue.toFixed(2)}`;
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

    const headers = ['Event Title', 'Event Type', 'Event Date', 'Total Revenue', 'Paid Registrations', 'Avg Per Registration'];
    const rows = report.report.map(e => [
      e.eventTitle,
      e.eventType,
      new Date(e.eventDate).toLocaleDateString(),
      `$${e.totalRevenue.toFixed(2)}`,
      e.paidRegistrations,
      `$${e.averagePerRegistration.toFixed(2)}`
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <h3>Sales Report & Revenue</h3>
        <form onSubmit={handleLoadReport} style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <label>Event Name (search)</label>
              <input
                type="text"
                placeholder="e.g., Trip"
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
                <option value="trip">Trip</option>
                <option value="workshop">Workshop</option>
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
                <option value="revenue-desc">Revenue (High to Low)</option>
                <option value="revenue-asc">Revenue (Low to High)</option>
                <option value="registrations">Registrations (Most)</option>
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
                    <th style={{ padding: 12, textAlign: 'right' }}>Total Revenue</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>Paid Registrations</th>
                    <th style={{ padding: 12, textAlign: 'right' }}>Avg per Registration</th>
                    <th style={{ padding: 12, textAlign: 'left' }}>Event Date</th>
                  </tr>
                </thead>
                <tbody>
                  {report.report.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: 12 }}><strong>{row.eventTitle}</strong></td>
                      <td style={{ padding: 12 }}><span style={{ textTransform: 'capitalize' }}>{row.eventType}</span></td>
                      <td style={{ padding: 12, textAlign: 'right', fontWeight: 'bold', color: '#28a745' }}>${row.totalRevenue.toFixed(2)}</td>
                      <td style={{ padding: 12, textAlign: 'center' }}>{row.paidRegistrations}</td>
                      <td style={{ padding: 12, textAlign: 'right', color: '#666' }}>${row.averagePerRegistration.toFixed(2)}</td>
                      <td style={{ padding: 12 }}>{new Date(row.eventDate).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: '#999' }}>
              No events with revenue found matching the filters.
            </div>
          )}

          <div style={{ marginTop: 16, padding: 12, background: '#f9f9f9', borderRadius: 4, borderLeft: '4px solid #28a745' }}>
            <div style={{ fontWeight: 'bold', marginBottom: 4 }}>Summary</div>
            <div>Total Events with Revenue: <strong>{report.totalEvents}</strong></div>
            <div>Total Revenue: <strong>${report.totalRevenue.toFixed(2)}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
}
