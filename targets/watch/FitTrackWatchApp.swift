//
//  FitTrackWatchApp.swift
//  FitTrack Watch App
//
//  Entry point for the watchOS companion. Add this folder as a
//  "Watch App for Existing iOS App" target in Xcode (see docs/APPLE_WATCH_ULTRA.md).
//

import SwiftUI

@main
struct FitTrackWatchApp: App {
    @StateObject private var session = WatchSession()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(session)
        }
    }
}
