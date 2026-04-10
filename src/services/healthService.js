import AppleHealthKit from 'react-native-health';

const healthOptions = {
  permissions: {
    read: [
      AppleHealthKit.Constants.Permissions.HeartRate,
      AppleHealthKit.Constants.Permissions.DistanceWalkingRunning,
      AppleHealthKit.Constants.Permissions.StepCount,
      AppleHealthKit.Constants.Permissions.Workout,
    ],
    write: [
      AppleHealthKit.Constants.Permissions.HeartRate,
      AppleHealthKit.Constants.Permissions.DistanceWalkingRunning,
      AppleHealthKit.Constants.Permissions.StepCount,
      AppleHealthKit.Constants.Permissions.Workout,
    ],
  },
};

let isTracking = false;

export const initHealthKit = (callback) => {
  AppleHealthKit.initHealthKit(healthOptions, (err, results) => {
    if (err) {
      console.log('Error initializing HealthKit: ', err);
      callback(err);
      return;
    }
    callback(null, results);
  });
};

export const startHeartRateTracking = () => {
  if (isTracking) return;

  AppleHealthKit.subscribeToHeartRate((err, data) => {
    if (err) {
      console.log('HeartRate subscription error: ', err);
      return;
    }
    currentHeartRate = data.value;
  });

  isTracking = true;
};

export const stopHeartRateTracking = () => {
  AppleHealthKit.unsubscribeHeartRate();
  isTracking = false;
};

let currentHeartRate = 0;
export const getCurrentHeartRate = () => currentHeartRate;