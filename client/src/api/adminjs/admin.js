import { del, get, post } from '../http.js';

export const users = ()=> get('/admin/users');
export const createUser = (b)=> post('/admin/users', b);
export const block = (id)=> post(`/admin/users/${id}/block`);
export const verify = (id)=> post(`/admin/users/${id}/verify`);
export const resend = (id)=> post(`/admin/users/${id}/resend`);
export const changeRole = (id, role)=> post(`/admin/users/${id}/role`, { role });
export const deleteUser = (id)=> del(`/admin/users/${id}`);

export const adminEvents = ()=> get('/events');
export const forceDeleteEvent = (id)=> del(`/admin/events/${id}`);

export const registrations = (email)=> get('/admin/registrations', email?{email}:{});
export const deleteRegistration = (id)=> del(`/admin/registrations/${id}`);

// reports
export const getAttendeeReport = (filters = {})=> get('/admin/reports/attendees', filters);
export const getSalesReport = (filters = {})=> get('/admin/reports/sales', filters);

// attendance report (new)
export const getAttendanceReport = async (params) => {
  const qs = new URLSearchParams(params || {}).toString();
  return get(`/admin/events/attendance-report${qs ? ('?' + qs) : ''}`);
};

// attendance PDF (new)
export const exportAttendancePdfUrl = (eventId) => {
  const base = import.meta.env.VITE_API_URL || 'http://localhost:5002';
  return `${base}/api/admin/events/${eventId}/attendance-pdf`;
};

export const vendorQueue = ()=> get('/vendor-requests/all');
export const vendorDecision = (id, body)=> post(`/vendor-requests/${id}/decision`, body);

export const getActivePolls = ()=> get('/polls/active');

export const getPollDetails = (pollId)=> get(`/polls/${pollId}`);

export const voteOnPoll = (pollId, vendorRequestId) => {
  console.log('Sending vote:', { pollId, vendorRequestId });
  return post(`/polls/${pollId}/vote`, { 
    vendorRequestId: String(vendorRequestId) 
  });
};

export const concludePoll = (pollId)=> post(`/polls/${pollId}/conclude`);
