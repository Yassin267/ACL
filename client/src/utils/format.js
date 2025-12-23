import dayjs from 'dayjs';
export const fmtDate = d => d ? dayjs(d).format('YYYY-MM-DD') : '';
export const fmtDT = d => d ? dayjs(d).format('YYYY-MM-DD HH:mm') : '';
export const cls = (...a) => a.filter(Boolean).join(' ');
export const title = s => s?.replace(/\b\w/g, c => c.toUpperCase()) ?? '';
