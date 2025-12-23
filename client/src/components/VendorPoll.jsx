import { useState, useEffect } from 'react';
import * as api from '../api/adminjs/admin.js';
import dayjs from 'dayjs';
import { useAuth } from '../auth/AuthContext.jsx';

export default function VendorPoll({ poll, onUpdate }) {
  const { user } = useAuth();
  
  // Debug log
  useEffect(() => {
    console.log('🔍 User role debug:', {
      user: user,
      role: user?.role,
      roleType: typeof user?.role,
      roleLowercase: String(user?.role || '').toLowerCase().trim(),
      allowedRoles: ['admin', 'event_office', 'event office', 'eo', 'EO'],
      roleInList: ['admin', 'event_office', 'event office', 'eo', 'EO'].includes(String(user?.role || '').toLowerCase().trim())
    });
  }, [user]);

  const canConclude = user && ['admin', 'events_office', 'event_office', 'eo', 'EO'].includes(String(user.role || '').toLowerCase().trim());
  
  console.log('canConclude:', canConclude);

  const [loading, setLoading] = useState(false);
  const [userVote, setUserVote] = useState(null);
  const [votesByVendor, setVotesByVendor] = useState({});
  const [localPoll, setLocalPoll] = useState(poll);
  const [expanded, setExpanded] = useState(false);

  const canVote = user && ['student', 'staff', 'ta', 'professor'].includes(String(user.role || '').toLowerCase());
  const isActive = localPoll.status === 'active';

  useEffect(() => {
    const counts = {};
    localPoll.vendorRequests.forEach(vr => {
      counts[vr._id] = 0;
    });
    if (localPoll.votes && Array.isArray(localPoll.votes)) {
      localPoll.votes.forEach(v => {
        const vId = v.vendorRequestId.toString();
        if (counts.hasOwnProperty(vId)) {
          counts[vId]++;
        }
      });
    }
    setVotesByVendor(counts);
  }, [localPoll]);

  async function handleVote(vendorRequestId) {
    if (!canVote || !isActive || loading) return;
    setLoading(true);
    try {
      const response = await api.voteOnPoll(localPoll._id, vendorRequestId);
      setUserVote(vendorRequestId);
      setLocalPoll(response);
      setTimeout(() => {
        onUpdate?.();
      }, 500);
    } catch (err) {
      console.error('Vote error:', err);
      showToast('Error voting: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleConclude() {
    if (!canConclude || !isActive || loading) return;
    const confirm = window.confirm('Conclude this poll and announce winner?');
    if (!confirm) return;
    
    setLoading(true);
    try {
      console.log('📊 Concluding poll:', localPoll._id);
      const response = await api.concludePoll(localPoll._id);
      console.log('✅ Poll concluded:', response);
      setLocalPoll(response);
      
      // Reload parent immediately
      setTimeout(() => {
        onUpdate?.();
      }, 500);
    } catch (err) {
      console.error('Conclude error:', err);
      showToast('Error concluding poll: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  const totalVotes = Object.values(votesByVendor).reduce((a, b) => a + b, 0);

  return (
    <div className="card" style={{ borderLeft: '6px solid #7C6B5D', background: '#F9F8F6', padding: '0' }}>
      {/* Header - Always Visible */}
      <div 
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px',
          cursor: 'pointer',
          background: expanded ? '#EFE9E0' : '#F9F8F6',
          borderBottom: expanded ? '2px solid #7C6B5D' : 'none'
        }}
      >
        <div>
          <h4 style={{ marginBottom: 4, color: '#7C6B5D', fontSize: '16px', margin: 0 }}>
            🗳️ Poll - {dayjs(localPoll.startAt).format('MMM DD')} ({localPoll.durationWeeks}w)
          </h4>
          <div className="small" style={{ color: '#9B8B7D', fontSize: '12px', margin: 0 }}>
            📍 {localPoll.locationCells.join(', ')} • {localPoll.vendorRequests.length} vendors • {totalVotes} votes
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className="badge" style={{ background: isActive ? '#6BA887' : '#A8A8A8', fontSize: '12px', margin: 0, color: '#fff' }}>
            {isActive ? '🔴 Active' : '✅ Concluded'}
          </span>
          <span style={{ fontSize: '24px', transition: 'transform 0.2s', color: '#7C6B5D' }}>
            {expanded ? '▼' : '▶'}
          </span>
        </div>
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div style={{ padding: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 12 }}>
            {localPoll.vendorRequests.map((vr) => {
              const voteCount = votesByVendor[vr._id] || 0;
              const isMyVote = userVote === vr._id;
              const isWinner = localPoll.status === 'concluded' && localPoll.winnerVendorRequestId === vr._id;
              const endDate = dayjs(vr.startAt).add(vr.durationWeeks, 'week');

              return (
                <div
                  key={vr._id}
                  style={{
                    border: isWinner ? '3px solid #6BA887' : isMyVote ? '3px solid #5B8DB8' : '2px solid #C9BFBA',
                    borderRadius: 8,
                    padding: 10,
                    background: isWinner ? '#EDF5F0' : isMyVote ? '#EEF4FA' : '#FDFCFB',
                    boxShadow: isMyVote ? '0 2px 6px rgba(91, 141, 184, 0.15)' : isWinner ? '0 2px 6px rgba(107, 168, 135, 0.15)' : '0 1px 3px rgba(124, 107, 93, 0.1)'
                  }}
                >
                  <h5 style={{ marginTop: 0, marginBottom: 8, fontSize: '14px', color: '#7C6B5D', fontWeight: 'bold' }}>
                    {vr.companyName || 'Unknown'}
                  </h5>

                  {/* Vendor Details - Compact */}
                  <div style={{ 
                    background: '#F5F3F0', 
                    padding: 8, 
                    borderRadius: 4, 
                    marginBottom: 8,
                    border: '1px solid #D9D3CB',
                    fontSize: '11px'
                  }}>
                    <div style={{ marginBottom: 4, color: '#5A5350' }}>
                      <strong style={{ color: '#7C6B5D' }}>Duration:</strong> <span style={{ color: '#5B8DB8' }}>{vr.durationWeeks}w</span>
                    </div>
                    <div style={{ marginBottom: 4, color: '#5A5350' }}>
                      <strong style={{ color: '#7C6B5D' }}>Start:</strong> <span style={{ color: '#5B8DB8' }}>{dayjs(vr.startAt).format('MMM DD')}</span>
                    </div>
                    <div style={{ marginBottom: 4, color: '#5A5350' }}>
                      <strong style={{ color: '#7C6B5D' }}>End:</strong> <span style={{ color: '#5B8DB8' }}>{endDate.format('MMM DD')}</span>
                    </div>
                    <div style={{ marginBottom: 4, color: '#5A5350' }}>
                      <strong style={{ color: '#7C6B5D' }}>Booth:</strong> <span style={{ color: '#5B8DB8' }}>{vr.boothSize}</span>
                    </div>
                    <div style={{ marginBottom: 4, color: '#5A5350' }}>
                      <strong style={{ color: '#7C6B5D' }}>Cells:</strong> <span style={{ color: '#5B8DB8' }}>{vr.locationCells.join(',')}</span>
                    </div>
                    <div style={{ marginBottom: 0, color: '#5A5350' }}>
                      <strong style={{ color: '#7C6B5D' }}>👥:</strong> <span style={{ color: '#5B8DB8' }}>{vr.people?.length || 0}</span>
                    </div>
                  </div>

                  {/* Vote Count */}
                  <div style={{
                    padding: '8px',
                    background: '#F5EFDA',
                    borderRadius: 4,
                    textAlign: 'center',
                    fontWeight: 'bold',
                    color: '#9B8A61',
                    marginBottom: 8,
                    fontSize: '13px',
                    border: '1px solid #D9CCAA'
                  }}>
                    🗳️ {voteCount}
                  </div>

                  {/* Vote Button */}
                  {isActive && canVote && (
                    <button
                      onClick={() => handleVote(vr._id)}
                      disabled={loading}
                      style={{
                        width: '100%',
                        padding: '8px',
                        background: isMyVote ? '#5B8DB8' : '#8B9B7F',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 4,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        opacity: loading ? 0.6 : 1,
                        fontWeight: 'bold',
                        fontSize: '12px'
                      }}
                    >
                      {isMyVote ? '✓ Your vote' : 'Vote'}
                    </button>
                  )}

                  {/* Winner Badge */}
                  {isWinner && (
                    <div style={{
                      marginTop: 8,
                      padding: '8px',
                      background: '#6BA887',
                      color: '#fff',
                      borderRadius: 4,
                      textAlign: 'center',
                      fontWeight: 'bold',
                      fontSize: '13px'
                    }}>
                      🏆 Winner
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Conclude Button */}
          {isActive && canConclude && (
            <button
              onClick={handleConclude}
              disabled={loading}
              style={{
                padding: '10px 16px',
                background: '#6BA887',
                color: '#fff',
                width: '100%',
                borderRadius: 6,
                fontSize: '14px',
                fontWeight: 'bold',
                border: 'none',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1
              }}
            >
              {loading ? '⏳ Concluding...' : '✅ Conclude Poll'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}