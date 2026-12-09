import { api } from './api';

// ─── RUTAS ────────────────────────────────────────────────
export const createRoute = async (data) => {
  const res = await api.post('/routes', data);
  return res.data;
};

export const getMyRoutes = async () => {
  const res = await api.get('/routes/me');
  return res.data;
};

export const getPopularRoutes = async (page = 0, size = 20) => {
  const res = await api.get('/routes/popular', { params: { page, size } });
  return res.data;
};

export const getNearbyRoutes = async (lat, lon, radius = 10) => {
  const res = await api.get('/routes/nearby', { params: { lat, lon, radius } });
  return res.data;
};

export const searchRoutes = async (q) => {
  const res = await api.get('/routes/search', { params: { q } });
  return res.data;
};

export const markRouteUsed = async (id) => {
  await api.post(`/routes/${id}/use`);
};

export const deleteRoute = async (id) => {
  await api.delete(`/routes/${id}`);
};

// ─── ENTRENAMIENTOS ───────────────────────────────────────
export const createWorkout = async (data) => {
  const res = await api.post('/workouts', data);
  return res.data;
};

export const importWorkout = async (data, source = 'json') => {
  const res = await api.post('/workouts/import', data, { params: { source } });
  return res.data;
};

export const getMyWorkouts = async () => {
  const res = await api.get('/workouts/me');
  return res.data;
};

export const getPublicWorkouts = async () => {
  const res = await api.get('/workouts/public');
  return res.data;
};

export const updateWorkout = async (id, data) => {
  const res = await api.put(`/workouts/${id}`, data);
  return res.data;
};

export const deleteWorkout = async (id) => {
  await api.delete(`/workouts/${id}`);
};

export const getWorkoutTemplates = async (activityType) => {
  const res = await api.get('/workouts/templates', {
    params: activityType ? { activityType } : {},
  });
  return res.data;
};

export const cloneWorkoutTemplate = async (key) => {
  const res = await api.post(`/workouts/templates/${key}/clone`);
  return res.data;
};

// ─── USUARIOS ─────────────────────────────────────────────
export const getMyProfile = async () => {
  const res = await api.get('/users/me');
  return res.data;
};

export const updateMyProfile = async (data) => {
  const res = await api.put('/users/me', data);
  return res.data;
};

export const toggleFollow = async (userId) => {
  const res = await api.post(`/users/${userId}/follow`);
  return res.data;
};

export const searchUsers = async (q) => {
  const res = await api.get('/users/search', { params: { q } });
  return res.data;
};

/**
 * Another athlete's public profile.
 *
 * <p>Separate from {@link getMyProfile} on purpose: the viewer is not the
 * owner, so the backend filters what comes back.</p>
 */
export const getUserProfile = async (userId) => {
  const res = await api.get(`/users/${userId}`);
  return res.data;
};

/** Public activities of another athlete, newest first. */
export const getUserActivities = async (userId) => {
  const res = await api.get(`/activities/user/${userId}`);
  return res.data;
};

/** Statistics of another athlete, computed over public activities only. */
export const getUserStats = async (userId) => {
  const res = await api.get(`/activities/user/${userId}/stats`);
  return res.data;
};