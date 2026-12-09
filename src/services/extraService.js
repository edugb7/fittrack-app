import { api, BASE_URL, getTokenCache } from './api';

export const getGoals = () => api.get('/goals').then((r) => r.data);
export const createGoal = (data) => api.post('/goals', data).then((r) => r.data);
export const deleteGoal = (id) => api.delete(`/goals/${id}`);

export const getRecords = () => api.get('/stats/records').then((r) => r.data);
export const getStreak = () => api.get('/stats/streak').then((r) => r.data);
export const getAnalysis = (activityId) =>
  api.get(`/stats/analysis/${activityId}`).then((r) => r.data);

export const getSegments = () => api.get('/segments').then((r) => r.data);
export const getNearbySegments = (lat, lon, radius = 10) =>
  api.get('/segments/nearby', { params: { lat, lon, radius } }).then((r) => r.data);
export const createSegment = (data) => api.post('/segments', data).then((r) => r.data);
export const addSegmentEffort = (id, data) =>
  api.post(`/segments/${id}/efforts`, data).then((r) => r.data);

export const getChallenges = () => api.get('/challenges').then((r) => r.data);
export const getMyChallenges = () => api.get('/challenges/me').then((r) => r.data);
export const createChallenge = (data) => api.post('/challenges', data).then((r) => r.data);
export const joinChallenge = (id) => api.post(`/challenges/${id}/join`).then((r) => r.data);

export const getAchievements = () => api.get('/achievements').then((r) => r.data);

export const getClubs = () => api.get('/clubs').then((r) => r.data);
export const getMyClubs = () => api.get('/clubs/me').then((r) => r.data);
export const searchClubs = (q) => api.get('/clubs/search', { params: { q } }).then((r) => r.data);
export const createClub = (data) => api.post('/clubs', data).then((r) => r.data);
export const joinClub = (id) => api.post(`/clubs/${id}/join`).then((r) => r.data);
export const leaveClub = (id) => api.post(`/clubs/${id}/leave`).then((r) => r.data);

export const getNotifications = () => api.get('/notifications').then((r) => r.data);
export const getUnreadCount = () => api.get('/notifications/unread-count').then((r) => r.data);
export const markAllNotificationsRead = () => api.post('/notifications/read-all');

export const getPlans = () => api.get('/plans').then((r) => r.data);
export const createPlan = (data) => api.post('/plans', data).then((r) => r.data);
export const togglePlanSession = (planId, sessionId) =>
  api.post(`/plans/${planId}/sessions/${sessionId}/toggle`).then((r) => r.data);
export const deletePlan = (id) => api.delete(`/plans/${id}`);

export const getPrivacyZones = () => api.get('/wellness/privacy-zones').then((r) => r.data);
export const createPrivacyZone = (data) =>
  api.post('/wellness/privacy-zones', data).then((r) => r.data);
export const deletePrivacyZone = (id) => api.delete(`/wellness/privacy-zones/${id}`);
export const getNutrition = (from, to) =>
  api.get('/wellness/nutrition', { params: { from, to } }).then((r) => r.data);
export const upsertNutrition = (data) => api.post('/wellness/nutrition', data).then((r) => r.data);

export const updateBeacon = (latitude, longitude) =>
  api.post('/beacon', { latitude, longitude }).then((r) => r.data);
export const stopBeacon = () => api.delete('/beacon');
export const getBeacon = (token) => api.get(`/beacon/${token}`).then((r) => r.data);

export const exportGpxUrl = (activityId) =>
  `${BASE_URL}/gpx/activities/${activityId}?token=${getTokenCache() || ''}`;
export const exportGpx = (activityId) =>
  api.get(`/gpx/activities/${activityId}`, { responseType: 'text' }).then((r) => r.data);
export const importGpx = (gpx) => api.post('/gpx/import', { gpx }).then((r) => r.data);

export const getRanking = (type = 'RUNNING', sortBy = 'distance', period = 'ALL') =>
  api.get('/activities/ranking', { params: { type, sortBy, period } }).then((r) => r.data);

export const getRouteGpx = (id) =>
  api.get(`/routes/${id}/gpx`, { responseType: 'text' }).then((r) => r.data);
export const getRouteTcx = (id) =>
  api.get(`/routes/${id}/tcx`, { responseType: 'text' }).then((r) => r.data);
export const getRouteElevation = (id) =>
  api.get(`/routes/${id}/elevation`).then((r) => r.data);
export const markRouteSentToDevice = (id, device) =>
  api.post(`/routes/${id}/devices/${device}`).then((r) => r.data);
export const getRouteDevices = (id) =>
  api.get(`/routes/${id}/devices`).then((r) => r.data);
export const getRoute = (id) => api.get(`/routes/${id}`).then((r) => r.data);

export const getWatchSummary = () => api.get('/watch/summary').then((r) => r.data);
export const sendWatchWorkout = (data) => api.post('/watch/workouts', data).then((r) => r.data);

export const getNews = (params = {}) =>
  api.get('/discovery/news', { params }).then((r) => r.data);
export const getEvents = (region) =>
  api.get('/discovery/events', { params: region ? { region } : {} }).then((r) => r.data);

/**
 * Real races from the organisers' own pages, each with its registration link.
 *
 * <p>Separate from {@link getEvents}: those are in-app community events, these
 * are official races the athlete registers for outside the app.</p>
 */
export const getRealRaces = () =>
  api.get('/discovery/races').then((r) => r.data);

/**
 * Real federations and club directories, each with its official join page.
 *
 * <p>Different from the in-app clubs: these are organisations outside NoRepForge
 * that issue a licence or a membership.</p>
 */
export const getRealClubs = (sport) =>
  api.get('/clubs/real', { params: sport ? { sport } : {} }).then((r) => r.data);
export const registerToEvent = (id) =>
  api.post(`/discovery/events/${id}/register`).then((r) => r.data);
export const unregisterFromEvent = (id) =>
  api.delete(`/discovery/events/${id}/register`).then((r) => r.data);
export const createEvent = (payload) =>
  api.post('/discovery/events', payload).then((r) => r.data);

export const getCrossfitMovements = () =>
  api.get('/crossfit/movements').then((r) => r.data);
export const getCrossfitBenchmarks = () =>
  api.get('/crossfit/benchmarks').then((r) => r.data);
/** Hero WODs: fixed benchmarks, offered as selectable sessions. */
export const getCrossfitHeroes = () =>
  api.get('/crossfit/heroes').then((r) => r.data);

export const getMyWhooshStatus = () =>
  api.get('/mywhoosh/status').then((r) => r.data);
export const exportRouteToMyWhoosh = (id) =>
  api.get(`/mywhoosh/routes/${id}/export`).then((r) => r.data);
export const syncRouteToMyWhoosh = (id) =>
  api.post(`/mywhoosh/routes/${id}/sync`).then((r) => r.data);
export const importMyWhooshActivity = (payload) =>
  api.post('/mywhoosh/activities/import', payload).then((r) => r.data);
export const getMyWhooshActivities = () =>
  api.get('/mywhoosh/activities').then((r) => r.data);

export const getAiStatus = () => api.get('/ai/status').then((r) => r.data);
export const getAiCoach = () => api.get('/ai/coach').then((r) => r.data);
export const parseWorkoutText = (payload) =>
  api.post('/ai/parse-workout', payload).then((r) => r.data);
export const importWorkoutWithAi = (payload) =>
  api.post('/ai/import-workout', payload).then((r) => r.data);

// AI workout generator (equipment + format based)
export const getGeneratorEquipment = () =>
  api.get('/ai/equipment').then((r) => r.data);
export const getGeneratorMuscles = () =>
  api.get('/ai/muscles').then((r) => r.data);
export const generateWorkout = (payload) =>
  api.post('/ai/generate-workout', payload).then((r) => r.data);
export const generateAndSaveWorkout = (payload) =>
  api.post('/ai/generate-workout/save', payload).then((r) => r.data);
