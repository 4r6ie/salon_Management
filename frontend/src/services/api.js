import axios from 'axios';

// In Docker, Nginx serves the web app and proxies this relative path to Express.
// VITE_API_URL remains available for local or separately-hosted deployments.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
// If a request with a stored token comes back 401 the session expired —
// drop it and let the app return to the login screen.
api.interceptors.response.use(
  r => r,
  e => {
    if (e.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(e);
  }
);
export default api;
