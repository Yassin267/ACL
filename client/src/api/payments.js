import { post } from './http.js';

export const createIntent = (body) => post('/payments/create-intent', body);
