import { post } from './http.js';
export const login = (body)=> post('/auth/login', body);
export const signup = (body)=> post('/auth/signup', body);
