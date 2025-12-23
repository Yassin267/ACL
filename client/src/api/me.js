import { get, post } from './http.js';
export const dashboard = ()=> get('/me/dashboard');
export const vendorMyReqs = ()=> get('/me/vendor/requests');
export const favorites = ()=> get('/me/favorites');
// profile(force=false) - pass force=true to bypass 304 caching by adding a timestamp query
export const profile = (force = false) => get('/me/profile', force ? { _t: Date.now() } : undefined);
export const notifications = () => get('/me/notifications');
export const markNotificationRead = (id) => post(`/me/notifications/${id}/read`);
