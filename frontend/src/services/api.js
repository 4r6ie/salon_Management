import axios from 'axios';

// In Docker, Nginx serves the web app and proxies this relative path to Express.
// VITE_API_URL remains available for local or separately-hosted deployments.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export default api;
