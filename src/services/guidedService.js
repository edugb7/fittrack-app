import { api } from './api';

/**
 * Clases guiadas y vídeos guiados generados por la IA.
 *
 * - Un entrenamiento guardado se puede seguir como clase guiada.
 * - Una plantilla del catálogo también, sin necesidad de guardarla.
 * - Cualquier entrenamiento puede convertirse en un vídeo guiado con IA.
 */

export const getGuidedClass = async (workoutId, lang) => {
  const res = await api.get(`/workouts/${workoutId}/guided`, { params: lang ? { lang } : {} });
  return res.data;
};

export const getGuidedTemplateClass = async (templateKey, lang) => {
  const res = await api.get(`/workouts/templates/${templateKey}/guided`, {
    params: lang ? { lang } : {},
  });
  return res.data;
};

export const generateGuidedVideo = async (workoutId, options = {}) => {
  const res = await api.post(`/workouts/${workoutId}/guided-video`, options);
  return res.data;
};

export const generateTemplateGuidedVideo = async (templateKey, options = {}) => {
  const res = await api.post(`/workouts/templates/${templateKey}/guided-video`, options);
  return res.data;
};

export const getGuidedVideos = async (workoutId) => {
  const res = await api.get(`/workouts/${workoutId}/guided-videos`);
  return res.data;
};

export const getTemplateGuidedVideos = async (templateKey) => {
  const res = await api.get(`/workouts/templates/${templateKey}/guided-videos`);
  return res.data;
};

export const getGuidedVideoJob = async (jobId) => {
  const res = await api.get(`/guided-videos/${jobId}`);
  return res.data;
};
