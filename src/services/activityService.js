import { api } from './api';

export const getMyActivities = () =>
  api.get('/activities/me').then((r) => r.data);

export const getMyStats = () =>
  api.get('/activities/stats').then((r) => r.data);

export const getActivityById = (id) =>
  api.get(`/activities/${id}`).then((r) => r.data);

export const createActivity = (data) =>
  api.post('/activities', data).then((r) => r.data);

export const updateActivity = (id, data) =>
  api.put(`/activities/${id}`, data).then((r) => r.data);

export const deleteActivity = (id) =>
  api.delete(`/activities/${id}`);

export const getFeed = (page = 0, size = 20) =>
  api.get('/activities/feed', { params: { page, size } }).then((r) => r.data);

export const getPublicFeed = (page = 0, size = 20) =>
  api.get('/activities/public', { params: { page, size } }).then((r) => r.data);

export const getRanking = (type = 'RUNNING', sortBy = 'distance') =>
  api.get('/activities/ranking', { params: { type, sortBy } }).then((r) => r.data);

export const toggleLike = (activityId) =>
  api.post(`/activities/${activityId}/like`).then((r) => r.data);

export const addComment = (activityId, text) =>
  api.post(`/activities/${activityId}/comment`, { text }).then((r) => r.data);

export const getHistory = (start, end) =>
  api.get('/activities/history', { params: { start, end } }).then((r) => r.data);