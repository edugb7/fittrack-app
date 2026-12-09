/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch',
  name: 'FitTrackWatch',
  displayName: 'NoRepForge',
  // Se añade al bundle id de la app: com.edugb7.fittrack.watchkitapp
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/icon.png',
  frameworks: ['HealthKit', 'WatchConnectivity', 'SwiftUI'],
  entitlements: {
    'com.apple.developer.healthkit': true,
    'com.apple.developer.healthkit.access': [],
  },
};
