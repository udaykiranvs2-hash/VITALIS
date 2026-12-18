import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('vitalis_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('vitalis_token');
      localStorage.removeItem('vitalis_user');
      if (window.location.pathname !== '/') {
        window.location.href = '/';
      }
    }
    return Promise.reject(error);
  }
);

export const setAuthToken = (token) => {
  if (token) {
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    localStorage.setItem('vitalis_token', token);
  } else {
    delete apiClient.defaults.headers.common['Authorization'];
    localStorage.removeItem('vitalis_token');
  }
};

export const syncProfile = () => apiClient.post('/auth/sync');
export const fetchProfile = () => apiClient.get('/user/profile');
export const updateProfile = (data) => apiClient.put('/user/profile', data);
export const changePassword = (data) => apiClient.put('/user/password', data);
export const submitSymptomCheck = (data) => apiClient.post('/symptoms/assess', data);
export const fetchSymptomCatalog = () => apiClient.get('/symptoms/catalog');
export const fetchSymptomHistory = () => apiClient.get('/symptoms/history');
export const deleteSymptomHistoryItem = (id) => apiClient.delete(`/symptoms/history/${id}`);
export const deleteSymptomHistoryBatch = (ids) => apiClient.delete('/symptoms/history', { data: { ids } });
export const analyzeReport = (data) => {
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return apiClient.post('/health/report', data, { headers: { 'Content-Type': 'multipart/form-data' } });
  }
  return apiClient.post('/health/report', data);
};
export const analyzeXray = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiClient.post('/health/xray', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
};
export const fetchHistory = () => apiClient.get('/health/history');
export const getDoctors = (params) => apiClient.get('/doctors', { params });
export const bookAppointment = (data) => apiClient.post('/health/appointment', data);
export const searchMedicine = (query) => apiClient.get('/medicine/search', { params: { query } });
export const estimateCost = (data) => apiClient.post('/estimate', data);
export const sendAssistantMessage = (data) => apiClient.post('/assistant/chat', data);
export const fetchNotifications = () => apiClient.get('/user/notifications');
