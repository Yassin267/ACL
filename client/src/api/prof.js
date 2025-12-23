import { get, post, put, del } from './http.js';
export const createWR = (b)=> post('/prof/workshops', b);
export const myWR = ()=> get('/prof/workshops');
export const editWR = (id,b)=> put(`/prof/workshops/${id}`, b);
export const deleteAccepted = (id)=> del(`/prof/workshops/${id}/accepted`);
export const createWRFromEvent = (id)=> post(`/prof/workshops/from-event/${id}`);
export const getRequest = (id)=> get(`/prof/workshops/${id}`);
export const listParticipants = (id) => get(`/prof/workshops/${id}/participants`);
