import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5002';
export const http = axios.create({ 
  baseURL: baseURL + '/api', 
  withCredentials: true  // CHANGED: was false, now true
});

http.interceptors.request.use(cfg=>{
  const t = sessionStorage.getItem('cc3_token');
  if(t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

http.interceptors.response.use(
  r => r,
  err => {
    if(err?.response?.status === 401){
      sessionStorage.removeItem('cc3_token');
      alert('Session expired. Please log in again.');
      window.location.href='/login';
    }
    return Promise.reject(err);
  }
);

export const get = async (url, params) => (await http.get(url,{params})).data;
export const post = async (url, body) => (await http.post(url, body)).data;
export const patch = async (url, body) => (await http.patch(url, body)).data;
export const put = async (url, body) => (await http.put(url, body)).data;
export const del = async (url) => (await http.delete(url)).data;
