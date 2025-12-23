import { get, post, del } from './http.js';
export const occupancy = (type,date)=> get('/courts/occupancy',{type,date});
export const reserve = (b)=> post('/courts/reserve', b);
export const cancel = (id)=> del(`/courts/reservations/${id}`);
export const myUpcoming = ()=> get('/courts/mine/upcoming');
