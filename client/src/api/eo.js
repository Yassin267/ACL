import { get, post, put, del, patch } from "./http.js";

// EO endpoints are mounted under /eo on the server
export const workshopQueue = async () => get("/eo/workshops/queue");
export const decideWorkshop = async (id, action, note) => post(`/eo/workshops/${id}/decision`, { action, note });
export const workshopDecision = async (id, body) => post(`/eo/workshops/${id}/decision`, body);
export const archivePastEvents = async () => patch('/eo/events/archive-past');
export const createEvent = async (body) => post('/eo/events', body);
export const editEvent = async (id, body) => patch(`/eo/events/${id}`, body);
export const exportRegistrationsUrl = (eventId) => {
  const base = import.meta.env.VITE_API_URL || 'http://localhost:5002';
  return `${base}/api/eo/events/${eventId}/registrations/export`;
};

export const exportAttendancePdfUrl = (eventId) => {
  const base = import.meta.env.VITE_API_URL || 'http://localhost:5002';
  return `${base}/api/eo/events/${eventId}/attendance-pdf`;
};

export const fetchAttendanceReport = async (params) => {
  // params: { name, type, from, to }
  const qs = new URLSearchParams(params || {}).toString();
  return get(`/eo/events/attendance-report${qs ? ('?' + qs) : ''}`);
};

export const fetchSalesReport = async (params) => {
  // params: { name, type, from, to, sort }
  const qs = new URLSearchParams(params || {}).toString();
  return get(`/eo/events/sales-report${qs ? ('?' + qs) : ''}`);
};

export const fetchDemandHeatmap = async () => get('/eo/events/demand-heatmap');

// --- External visitor management (NEW)
export const registerExternalVisitor = async (eventId, body) => post(`/eo/events/${eventId}/external-visitors`, body);
export const generateExternalVisitorQRCodes = async (eventId, format = 'json') => get(`/eo/events/${eventId}/external-visitors/qr-codes?format=${format}`);
export const emailExternalVisitorQRCodes = async (eventId) => post(`/eo/events/${eventId}/external-visitors/send-qr-emails`, {});

// --- NEW: fetch pending notifications for EO dashboard ---
export const fetchNotifications = async () => {
  const queue = await workshopQueue();
  return queue.pending || [];
};

// --- Demand Forecasting (NEW)
export const fetchDemandForecast = async (eventType = null) => {
  const qs = eventType ? `?eventType=${eventType}` : '';
  return get(`/eo/forecast${qs}`);
};

export const forecastCapacity = async (eventType, proposedCapacity) => {
  return post('/eo/forecast/capacity', { eventType, proposedCapacity });
};

export const compareToBenchmark = async (eventId) => {
  return get(`/eo/events/${eventId}/benchmark`);
};
