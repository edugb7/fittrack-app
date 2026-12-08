import { api } from './api';

/**
 * Per-exercise strength log ("mis marcas").
 *
 * Every logged set is kept, so the progression of an exercise (polea, press,
 * sentadilla...) can be shown week after week.
 */

export const addExerciseRecord = (payload) =>
  api.post('/records/exercises', payload).then((r) => r.data);

export const getExerciseHistory = () =>
  api.get('/records/exercises').then((r) => r.data);

export const getExerciseProgress = () =>
  api.get('/records/exercises/progress').then((r) => r.data);

export const deleteExerciseRecord = (id) =>
  api.delete(`/records/exercises/${id}`).then((r) => r.data);
