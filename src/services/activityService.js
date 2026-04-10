import { api } from './api';

// Obtener ranking de actividades
export const getRanking = async () => {
  try {
    const token = await localStorage.getItem('token'); // o AsyncStorage en React Native
    const res = await api.get('/activities/ranking', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res;
  } catch (err) {
    console.error('Error getting ranking', err);
    return { data: [] };
  }
};

// Dar like a una actividad
export const likeActivity = async (activityId) => {
  try {
    const token = await localStorage.getItem('token');
    return await api.post(
      `/activities/${activityId}/like`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch (err) {
    console.error('Error liking activity', err);
  }
};

// Comentar una actividad
export const commentActivity = async (activityId, text) => {
  try {
    const token = await localStorage.getItem('token');
    return await api.post(
      `/activities/${activityId}/comment`,
      { text },
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch (err) {
    console.error('Error commenting activity', err);
  }
};