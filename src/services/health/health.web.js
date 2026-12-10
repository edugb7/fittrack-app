// Stub para web y Expo Go — no hace nada pero no rompe
export const isHealthKitAvailable  = () => false;
export const initHealthKit         = async () => false;
export const startHeartRateTracking = () => {};
export const stopHeartRateTracking  = () => {};
export const getCurrentHeartRate    = () => 0;
export const saveWorkoutToHealthKit = async () => null;
export const getRecentWorkouts      = async () => ({ workouts: [], error: null });
export const getTodaySteps          = async () => 0;
export const getStepCountBetween    = async () => 0;
export const getTodayCalories       = async () => 0;