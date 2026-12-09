import { api } from './api';

/** Athletes who publish video workouts. */
export const getCreators = () => api.get('/creators').then((r) => r.data);

export const getCreator = (id) => api.get(`/creators/${id}`).then((r) => r.data);

/** Enables or updates the creator profile of the signed-in user. */
export const updateMyCreator = (patch) =>
  api.put('/creators/me', patch).then((r) => r.data);

export const createCreatorPost = (post) =>
  api.post('/creators/me/posts', post).then((r) => r.data);

export const deleteCreatorPost = (id) =>
  api.delete(`/creators/me/posts/${id}`).then((r) => r.data);
