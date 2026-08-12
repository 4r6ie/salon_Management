import axios from 'axios';
// Physical devices must use this computer's LAN IPv4 address, never localhost.
export const API_URL='http://192.168.254.158:5000/api';
const api=axios.create({baseURL:API_URL}); export const setToken=t=>{api.defaults.headers.common.Authorization=t?`Bearer ${t}`:undefined}; export default api;
