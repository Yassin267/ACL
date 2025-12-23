import { useState, useEffect } from 'react';
import { getAllSuggestions, updateSuggestion, deleteSuggestion } from '../../api/suggestions';
import useMyProfile from '../../utils/useMyProfile';
import Spinner from '../../components/Spinner';
import './EventSuggestionsPage.css';

const EventSuggestionsPage = () => {
  const profile = useMyProfile();
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({ status: '', adminNotes: '' });

  const statusOptions = [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'under_review', label: 'Under Review' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' }
  ];

  const statusColors = {
    pending: '#ffa726',
    under_review: '#42a5f5',
    approved: '#66bb6a',
    rejected: '#ef5350'
  };

  useEffect(() => {
    fetchSuggestions();
  }, [filterStatus]);

  const fetchSuggestions = async () => {
    try {
      setLoading(true);
      setError('');
      const status = filterStatus === 'all' ? null : filterStatus;
      const response = await getAllSuggestions(status);
      setSuggestions(response.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load suggestions');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (suggestion) => {
    setEditingId(suggestion._id);
    setEditData({
      status: suggestion.status,
      adminNotes: suggestion.adminNotes || ''
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditData({ status: '', adminNotes: '' });
  };

  const handleUpdate = async (id) => {
    try {
      await updateSuggestion(id, editData);
      setEditingId(null);
      fetchSuggestions();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update suggestion');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this suggestion?')) {
      return;
    }

    try {
      await deleteSuggestion(id);
      fetchSuggestions();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete suggestion');
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) return <Spinner />;

  return (
    <div className="event-suggestions-page">
      <div className="suggestions-header">
        <h1>Event Suggestions</h1>
        <p>Review and manage event suggestions from campus users</p>
      </div>

      <div className="suggestions-controls">
        <div className="filter-group">
          <label htmlFor="statusFilter">Filter by Status:</label>
          <select
            id="statusFilter"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="status-filter"
          >
            {statusOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="suggestions-count">
          Total: {suggestions.length} suggestion{suggestions.length !== 1 ? 's' : ''}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="suggestions-list">
        {suggestions.length === 0 ? (
          <div className="no-suggestions">
            <p>No suggestions found</p>
          </div>
        ) : (
          suggestions.map((suggestion) => (
            <div key={suggestion._id} className="suggestion-card">
              <div className="suggestion-header">
                <div className="suggestion-meta">
                  <h3>{suggestion.title}</h3>
                  <div className="meta-info">
                    <span className="category-badge">{suggestion.category}</span>
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: statusColors[suggestion.status] }}
                    >
                      {suggestion.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
                <div className="suggestion-actions">
                  {editingId === suggestion._id ? (
                    <>
                      <button
                        className="btn-icon btn-save"
                        onClick={() => handleUpdate(suggestion._id)}
                        title="Save"
                      >
                        ✓
                      </button>
                      <button
                        className="btn-icon btn-cancel"
                        onClick={handleCancelEdit}
                        title="Cancel"
                      >
                        ✕
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="btn-icon btn-edit"
                        onClick={() => handleEdit(suggestion)}
                        title="Edit"
                      >
                        ✎
                      </button>
                      {profile?.role === 'admin' && (
                        <button
                          className="btn-icon btn-delete"
                          onClick={() => handleDelete(suggestion._id)}
                          title="Delete"
                        >
                          🗑
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="suggestion-body">
                <p className="description">{suggestion.description}</p>

                {editingId === suggestion._id ? (
                  <div className="edit-form">
                    <div className="form-group">
                      <label>Status:</label>
                      <select
                        value={editData.status}
                        onChange={(e) => setEditData({ ...editData, status: e.target.value })}
                      >
                        <option value="pending">Pending</option>
                        <option value="under_review">Under Review</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Admin Notes:</label>
                      <textarea
                        value={editData.adminNotes}
                        onChange={(e) => setEditData({ ...editData, adminNotes: e.target.value })}
                        placeholder="Add notes about this suggestion..."
                        rows={3}
                        maxLength={500}
                      />
                    </div>
                  </div>
                ) : (
                  suggestion.adminNotes && (
                    <div className="admin-notes">
                      <strong>Admin Notes:</strong> {suggestion.adminNotes}
                    </div>
                  )
                )}
              </div>

              <div className="suggestion-footer">
                <span className="submitted-by">
                  Submitted by: {suggestion.user?.name || 'Unknown'} ({suggestion.user?.email || 'N/A'})
                </span>
                <span className="submitted-date">
                  {formatDate(suggestion.createdAt)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default EventSuggestionsPage;
