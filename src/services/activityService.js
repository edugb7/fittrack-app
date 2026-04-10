import { api } from './api';

// El interceptor de api.js ya añade el token; no hay que pasarlo manualmente

export const getMyActivities = async () => {
  const res = await api.get('/activities/me');
  return res.data;
};

export const getActivityById = async (id) => {
  const res = await api.get(`/activities/${id}`);
  return res.data;
};

export const createActivity = async (data) => {
  const res = await api.post('/activities', data);
  return res.data;
};

export const updateActivity = async (id, data) => {
  const res = await api.put(`/activities/${id}`, data);
  return res.data;
};

export const deleteActivity = async (id) => {
  await api.delete(`/activities/${id}`);
};

export const getFeed = async (page = 0, size = 20) => {
  const res = await api.get('/activities/feed', { params: { page, size } });
  return res.data;
};

export const getPublicFeed = async (page = 0, size = 20) => {
  const res = await api.get('/activities/public', { params: { page, size } });
  return res.data;
};

export const getRanking = async (type = 'RUNNING', sortBy = 'distance') => {
  const res = await api.get('/activities/ranking', { params: { type, sortBy } });
  return res.data;
};

export const getMyStats = async () => {
  const res = await api.get('/activities/stats');
  return res.data;
};

// Like / Unlike
export const toggleLike = async (activityId) => {
  const res = await api.post(`/activities/${activityId}/like`);
  return res.data;
};

// Comentar
export const addComment = async (activityId, text) => {
  const res = await api.post(`/activities/${activityId}/comment`, { text });
  return res.data;
};

// Historial por rango de fechas
export const getHistory = async (start, end) => {
  const res = await api.get('/activities/history', { params: { start, end } });
  return res.data;
};