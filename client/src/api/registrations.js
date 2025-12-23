import { get, post, del } from './http.js';

export const mine = () => get('/registrations/mine');
export const create = (body) => post('/registrations', body);
export const remove = (id) => del(`/registrations/${id}`);
export const list = (query) => get('/registrations', query); // <-- new
export const refund = (id) => post(`/registrations/${id}/refund`);
