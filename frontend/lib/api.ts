import axios from 'axios';

let API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  // In production browser, fallback to relative '/api' so requests don't hit http://localhost
  // or trigger HTTPS Mixed Content security blocks.
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    API_URL = '/api';
  } else {
    API_URL = 'http://localhost:5000/api';
  }
}

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
