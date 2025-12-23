import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import EventCard from '../components/EventCard.jsx';
import { get, del } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [removing, setRemoving] = useState({});
  const nav = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await get('/favorites');
        if (!mounted) return;
        setFavorites(data.favorites || []);
      } catch (err) {
        if (!mounted) return;
        setError(err.message || 'Error loading favorites');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  async function handleRemove(eventId) {
    setRemoving(prev => ({ ...prev, [eventId]: true }));
    const previous = favorites;
    setFavorites(prev => prev.filter(e => String(e._id) !== String(eventId)));

    try {
      await del(`/favorites/${eventId}`);
    } catch (err) {
      setFavorites(previous);
      console.error(err);
      setError('Failed to remove favorite');
    } finally {
      setRemoving(prev => { const p = { ...prev }; delete p[eventId]; return p; });
    }
  }

  const handleRefresh = () => {
    // Reload favorites after any change
    setLoading(true);
    get('/favorites')
      .then(data => setFavorites(data.favorites || []))
      .catch(err => setError(err.message));
  };

  if (loading) return <div className="card">Loading favorites…</div>;
  if (error) return <div className="card" role="alert">Error: {error}</div>;
  if (!favorites.length) return <div className="card">You have no favorites yet.</div>;

  return (
    <div className="grid" style={{ gap: 12 }}>
      <h1>My Favorites</h1>
      {favorites.map(ev => (
        <div key={ev._id} style={{ position: 'relative' }}>
          <EventCard 
            ev={ev} 
            onOpen={() => nav(`/events/${ev._id}`)}
            onRefresh={handleRefresh}
          />
          <button
            onClick={(e) => { e.stopPropagation(); handleRemove(ev._id); }}
            disabled={!!removing[ev._id]}
            aria-label={`Remove ${ev.title} from favorites`}
            style={{
              position: 'absolute', right: 12, top: 12,
              background: '#ff6b6b', color: '#fff', border: 'none', 
              padding: '6px 12px', borderRadius: 6, cursor: 'pointer',
              fontSize: '12px', fontWeight: 'bold'
            }}
          >
            {removing[ev._id] ? '✕ Removing…' : '✕ Remove'}
          </button>
        </div>
      ))}
    </div>
  );
}