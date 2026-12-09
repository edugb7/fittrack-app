const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SWIFT_HELPER = `

// FitTrack: HealthKit background observer for workouts only.
// Registered when the React Native bridge is created so Apple Health can wake
// the app as soon as an Apple Watch workout is saved.
private enum FitTrackHealthBackground {
  private static var registered = false

  static func register(bridge: RCTBridge) {
    guard !registered else { return }
    registered = true
    let health = RCTAppleHealthKit()
    health.bridge = bridge
    health.startObserving()
    health.fitness_registerObserver("Workout", bridge: bridge, hasListeners: true)
  }
}
`;

/**
 * Patches the generated iOS app so `react-native-health` can deliver new
 * workouts while the app is in the background:
 *  - imports the library in the Swift bridging header;
 *  - registers the workout observer when the RN bridge is created.
 */
module.exports = function withHealthBackgroundObserver(config) {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const root = cfg.modRequest.platformProjectRoot;
      const name = cfg.modRequest.projectName;
      const appDelegate = path.join(root, name, 'AppDelegate.swift');
      const bridging = path.join(root, name, `${name}-Bridging-Header.h`);

      if (fs.existsSync(bridging)) {
        let header = fs.readFileSync(bridging, 'utf8');
        if (!header.includes('RCTAppleHealthKit+Methods_Fitness.h')) {
          header += '\n#import "RCTAppleHealthKit+Methods_Fitness.h"\n';
          fs.writeFileSync(bridging, header);
        }
      }

      if (fs.existsSync(appDelegate)) {
        let swift = fs.readFileSync(appDelegate, 'utf8');
        if (!swift.includes('FitTrackHealthBackground.register')) {
          swift = swift.replace(
            'override func sourceURL(for bridge: RCTBridge) -> URL? {',
            'override func sourceURL(for bridge: RCTBridge) -> URL? {\n    FitTrackHealthBackground.register(bridge: bridge)',
          );
          // The original body was a single expression (implicit return). With
          // the extra statement Swift needs an explicit return.
          swift = swift.replace(
            '    bridge.bundleURL ?? bundleURL()\n',
            '    return bridge.bundleURL ?? bundleURL()\n',
          );
          swift += SWIFT_HELPER;
          fs.writeFileSync(appDelegate, swift);
        }
      }

      return cfg;
    },
  ]);
};
