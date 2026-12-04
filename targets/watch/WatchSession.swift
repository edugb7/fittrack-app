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
    /// Disciplines of the multi-sport session running on the phone.
    @Published var receivedDisciplines: [String] = []
    /// Last control command received from the phone (pause / resume / stop / next).
    @Published var receivedCommand: String?

    override init() {
        super.init()
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    /// Sends a control command (pause / resume / stop / next) to the phone so
    /// both devices stay in sync during a session.
    func sendCommand(_ command: String) {
        guard WCSession.default.activationState == .activated else { return }
        WCSession.default.sendMessage(["command": command], replyHandler: nil) { _ in }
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

    /// Receives the disciplines of the session started on the phone.
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        DispatchQueue.main.async {
            if let disciplines = message["disciplines"] as? [String] {
                self.receivedDisciplines = disciplines
            }
            if let command = message["command"] as? String {
                self.receivedCommand = command
            }
        }
    }
}
