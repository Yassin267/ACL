import { post, del } from './http.js';

export async function toggleFavorite(eventId, isFavorite) {
  if (isFavorite) {
    return post(`/favorites/${eventId}`, {});
  } else {
    return del(`/favorites/${eventId}`);
  }
}