import { get, post } from './http.js';

export const list = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.type) params.append('type', filters.type);
  if (filters.location) params.append('location', filters.location);
  if (filters.q) params.append('q', filters.q);
  if (filters.prof) params.append('prof', filters.prof);
  if (filters.date) params.append('date', filters.date);
  if (filters.sortBy) params.append('sortBy', filters.sortBy);
  
  const queryString = params.toString();
  // If a free-text query or professor filter is provided, use the server search endpoint
  if (filters.q || filters.prof) {
    return get(`/events/search${queryString ? '?' + queryString : ''}`);
  }
  return get(`/events${queryString ? '?' + queryString : ''}`);
};

export const search = (q) => get('/events/search', q);

export const byId = (id) => get(`/events/${id}`);

export const rateEvent = (eventId, score) => 
  post(`/events/${eventId}/rate`, { score });

export const commentOnEvent = (eventId, text) => 
  post(`/comments/events/${eventId}`, { text });
