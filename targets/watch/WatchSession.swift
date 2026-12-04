//
//  WatchSession.swift
//  FitTrack Watch App
//
//  Talks to the phone (WatchConnectivity) to receive the API token and
//  pushes finished workouts so the phone can upload them to the backend.
//

import Foundation
import WatchConnectivity

final class WatchSession: NSObject, ObservableObject, WCSessionDelegate {
    @Published var token: String?
    @Published var lastSync: Date?
    @Published var pendingWorkouts: Int = 0

    override init() {
        super.init()
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    /// Called by the watch UI after a workout finishes.
    func sendWorkout(_ workout: [String: Any]) {
        guard WCSession.default.activationState == .activated else {
            queue(workout)
            return
        }
        WCSession.default.transferUserInfo(["workout": workout])
        lastSync = Date()
    }

    private func queue(_ workout: [String: Any]) {
        pendingWorkouts += 1
    }

    // MARK: - WCSessionDelegate

    func session(_ session: WCSession,
                 activationDidCompleteWith activationState: WCSessionActivationState,
                 error: Error?) {
        token = session.receivedApplicationContext["token"] as? String
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        DispatchQueue.main.async {
            self.token = applicationContext["token"] as? String
        }
    }
}
