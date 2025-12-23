import { useState } from 'react';
import * as eo from '../api/eo.js';
import { useToast } from '../context/ToastContext.jsx';

export default function ExternalVisitorQRManager({ eventId, eventTitle, onClose }) {
  const { showToast } = useToast();
  const [tab, setTab] = useState('add'); // 'add' or 'manage'
  const [loading, setLoading] = useState(false);
  const [qrList, setQrList] = useState(null);

  // Add visitor form
  const [form, setForm] = useState({ name: '', email: '', visitorPhone: '', visitorIdNumber: '' });

  async function handleAddVisitor(e) {
    e.preventDefault();
    if (!form.name || !form.email) {
      showToast('Name and email required', 'error');
      return;
    }

    setLoading(true);
    try {
      await eo.registerExternalVisitor(eventId, form);
      showToast('✅ Visitor registered', 'success');
      setForm({ name: '', email: '', visitorPhone: '', visitorIdNumber: '' });
      loadQRCodes();
    } catch (err) {
      const errMsg = err?.response?.data?.message || err.message || 'Failed to register visitor';
      showToast(errMsg, 'error');
      console.error('[ExternalVisitorQRManager] Error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadQRCodes() {
    setLoading(true);
    try {
      const data = await eo.generateExternalVisitorQRCodes(eventId);
      setQrList(data.visitors || []);
      setTab('manage');
      showToast(`Loaded ${data.totalVisitors} visitor QR codes`, 'info');
    } catch (err) {
      const errMsg = err?.response?.data?.message || 'Failed to load QR codes';
      showToast(errMsg, 'error');
      console.error('[ExternalVisitorQRManager] Error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailQRCodes() {
    if (!confirm(`Send QR code emails to ${qrList?.length || 0} visitors?`)) return;
    setLoading(true);
    try {
      const result = await eo.emailExternalVisitorQRCodes(eventId);
      showToast(`✅ Sent ${result.emailsSent} of ${result.totalVisitors} QR code emails`, 'success');
    } catch (err) {
      const errMsg = err?.response?.data?.message || 'Failed to send emails';
      showToast(errMsg, 'error');
      console.error('[ExternalVisitorQRManager] Error:', err);
    } finally {
      setLoading(false);
    }
  }

  function downloadQRAsImage(qrDataUrl, visitorName) {
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qr-${visitorName.replace(/\s+/g, '_')}.png`;
    link.click();
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }} onClick={onClose}>
      <div style={{
        background: 'white',
        borderRadius: 8,
        padding: 24,
        maxWidth: 600,
        maxHeight: '90vh',
        overflow: 'auto',
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        minWidth: 400
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3>External Visitors: {eventTitle}</h3>
          <button onClick={onClose} style={{ background: '#ccc', border: 'none', cursor: 'pointer', padding: '4px 8px' }}>✕</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, borderBottom: '1px solid #ddd', paddingBottom: 8 }}>
          <button
            onClick={() => setTab('add')}
            style={{
              background: tab === 'add' ? '#007bff' : '#f0f0f0',
              color: tab === 'add' ? 'white' : 'black',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 4,
              cursor: 'pointer',
              fontWeight: tab === 'add' ? 'bold' : 'normal'
            }}
          >
            Add Visitor
          </button>
          <button
            onClick={loadQRCodes}
            style={{
              background: tab === 'manage' ? '#007bff' : '#f0f0f0',
              color: tab === 'manage' ? 'white' : 'black',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 4,
              cursor: 'pointer',
              fontWeight: tab === 'manage' ? 'bold' : 'normal'
            }}
            disabled={loading}
          >
            View QR Codes
          </button>
        </div>

        {/* Add Visitor Tab */}
        {tab === 'add' && (
          <form onSubmit={handleAddVisitor} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label>Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Visitor name"
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label>Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="Visitor email"
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label>Phone (optional)</label>
              <input
                type="tel"
                value={form.visitorPhone}
                onChange={e => setForm({ ...form, visitorPhone: e.target.value })}
                placeholder="Phone number"
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label>ID Number (optional)</label>
              <input
                type="text"
                value={form.visitorIdNumber}
                onChange={e => setForm({ ...form, visitorIdNumber: e.target.value })}
                placeholder="ID or passport number"
                style={{ width: '100%', padding: 8, borderRadius: 4, border: '1px solid #ddd', boxSizing: 'border-box' }}
              />
            </div>
            <button type="submit" disabled={loading} style={{ padding: '10px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}>
              {loading ? 'Adding...' : 'Add Visitor'}
            </button>
          </form>
        )}

        {/* Manage QR Codes Tab */}
        {tab === 'manage' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {qrList && qrList.length > 0 ? (
              <>
                <div style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, fontSize: 13 }}>
                  <strong>{qrList.length}</strong> visitor(s) registered
                </div>
                <div style={{ maxHeight: 400, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {qrList.map(visitor => (
                    <div key={visitor.visitorId} style={{ border: '1px solid #ddd', padding: 12, borderRadius: 4 }}>
                      <div style={{ fontWeight: 'bold', marginBottom: 8 }}>{visitor.visitorName}</div>
                      <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>{visitor.visitorEmail}</div>
                      <div style={{ marginBottom: 8 }}>
                        <img src={visitor.qrDataUrl} alt={`QR for ${visitor.visitorName}`} style={{ width: 150, height: 150 }} />
                      </div>
                      <button
                        onClick={() => downloadQRAsImage(visitor.qrDataUrl, visitor.visitorName)}
                        style={{ padding: '6px 12px', background: '#28a745', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
                      >
                        Download QR
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleEmailQRCodes}
                  disabled={loading}
                  style={{ padding: '10px 16px', background: '#17a2b8', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}
                >
                  {loading ? 'Sending...' : `Email QR Codes to ${qrList.length} Visitor${qrList.length !== 1 ? 's' : ''}`}
                </button>
              </>
            ) : (
              <div style={{ textAlign: 'center', color: '#999', padding: 24 }}>
                No external visitors registered yet. Add visitors to generate QR codes.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
