import { useState, useEffect } from 'react';
import * as admin from '../../api/adminjs/admin.js';
import VendorPoll from '../../components/VendorPoll.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';

export default function ActivePolls() {
  const { user } = useAuth();
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);

  const canVote = user && ['student', 'staff', 'ta', 'professor'].includes(String(user.role || '').toLowerCase());

  useEffect(() => {
    loadPolls();
    // Reload every 10 seconds
    const interval = setInterval(loadPolls, 10000);
    return () => clearInterval(interval);
  }, []);

  async function loadPolls() {
    try {
      const response = await admin.getActivePolls();
      console.log('📊 Polls loaded:', response.length, 'polls');
      setPolls(response);
      setLoading(false);
    } catch (err) {
      console.error('Error loading polls:', err);
      setLoading(false);
    }
  }

  async function handlePollUpdate() {
    // Reload polls immediately after vote/conclusion
    console.log('🔄 Reloading polls after update...');
    await loadPolls();
  }

  if (!canVote) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2>🔒 Access Denied</h2>
        <p>Only students, staff, TAs, and professors can vote on vendor polls.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: '20px 0' }}>
      <h1>🗳️ Active Vendor Polls</h1>
      <p className="small" style={{ color: '#666', marginBottom: 24 }}>
        Vote for which vendors should get booth space. The vendor with the most votes wins!
      </p>

      {loading ? (
        <div className="card">Loading polls...</div>
      ) : polls.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: '#999' }}>
          <h3>📭 No Active Polls</h3>
          <p>There are no vendor polls at the moment. Check back soon!</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 20 }}>
          {polls.map(poll => (
            <VendorPoll 
              key={poll._id} 
              poll={poll} 
              onUpdate={handlePollUpdate}
            />
          ))}
        </div>
      )}
    </div>
  );
}