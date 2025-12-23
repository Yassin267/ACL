import React, { useEffect, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

export default function EventComments({ eventId, currentUser }) {
  const { showToast } = useToast();
  const [comments, setComments] = useState([]);
  const token = localStorage.getItem('token'); // adjust if you store elsewhere

  useEffect(() => {
    fetch(`/api/events/${eventId}/comments`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => setComments(data.comments || []))
      .catch(console.error);
  }, [eventId]);

  function handleDelete(commentId) {
    if (!confirm('Delete this comment?')) return;
    fetch(`/api/comments/${commentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    })
      .then((r) => {
        if (!r.ok) throw new Error('Failed');
        setComments((c) => c.filter((x) => x._id !== commentId));
        showToast('Comment deleted', 'success');
      })
      .catch((e) => showToast('Delete failed', 'error'));
  }

  function handleBlock(userId) {
    if (!confirm('Block this user?')) return;
    fetch(`/api/users/${userId}/block`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    })
      .then((r) => {
        if (!r.ok) throw new Error('Failed');
        showToast('User blocked', 'success');
      })
      .catch(() => showToast('Block failed', 'error'));
  }

  return (
    <div>
      <h3>Comments & Ratings</h3>
      {comments.length === 0 && <p>No comments yet.</p>}
      <ul>
        {comments.map((c) => (
          <li key={c._id}>
            <strong>{c.user?.name || c.user?.email}</strong> ({c.user?.role}) — {c.rating ?? '—'}<br/>
            <div>{c.text}</div>
            <small>{new Date(c.createdAt).toLocaleString()}</small>
            {currentUser?.role === 'admin' && (
              <div>
                <button onClick={() => handleDelete(c._id)}>Delete</button>
                <button onClick={() => handleBlock(c.user._id)}>Block user</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}