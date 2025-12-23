import React, { useState } from 'react';
import { post, del } from '../api/http.js';
import './FavoriteButton.css';

export default function FavoriteButton({ eventId, initialFavorited = false, currentUser, onChange, onRefresh }) {
  const [favorited, setFavorited] = useState(Boolean(initialFavorited));
  const [loading, setLoading] = useState(false);

  const allowed = ['student', 'staff', 'ta', 'professor'];
  if (!currentUser || !allowed.includes((currentUser.role || '').toString().toLowerCase())) return null;

  async function toggle(e) {
    e.preventDefault();
    e.stopPropagation();
    if (loading) return;
    setLoading(true);

    const next = !favorited;
    setFavorited(next);
    onChange?.(next);

    try {
      if (next) {
        await post(`/favorites/${eventId}`, {});
      } else {
        await del(`/favorites/${eventId}`);
        onRefresh?.(eventId); // Pass eventId so parent can remove it
      }
    } catch (err) {
      setFavorited(!next);
      onChange?.(!next);
      console.error('Favorite toggle failed', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      className={`fav-btn ${favorited ? 'fav' : ''} btn-icon`}
      onClick={toggle}
      aria-pressed={favorited}
      aria-label={favorited ? 'Remove favorite' : 'Add favorite'}
      disabled={loading}
      type="button"
    >
      <svg viewBox="0 0 24 24" className="heart" aria-hidden="true">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    </button>
  );
}