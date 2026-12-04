//
//  ContentView.swift
//  FitTrack Watch App
//
//  Main watch UI: start/stop a workout, live metrics, and a routes list.
//  Optimised for the Apple Watch Ultra's larger display (action button + big targets).
//

import SwiftUI
import HealthKit

struct ContentView: View {
    @EnvironmentObject var session: WatchSession
    @StateObject private var workout = WorkoutManager()
    @State private var showRoutes = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                if workout.isRunning {
                    runningView
                } else {
                    idleView
                }
            }
            .padding()
            .navigationTitle("FitTrack")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showRoutes = true } label: {
                        Image(systemName: "map")
                    }
                }
            }
            .sheet(isPresented: $showRoutes) {
                RouteListView()
            }
            .task {
                try? await workout.requestAuthorization()
            }
        }
    }

    private var idleView: some View {
        VStack(spacing: 14) {
            Text("Listo para entrenar")
                .font(.headline)
            Button {
                workout.start(activityType: .running)
            } label: {
                Label("Empezar", systemImage: "play.fill")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(.purple)

            if session.pendingWorkouts > 0 {
                Text("\(session.pendingWorkouts) pendientes de sincronizar")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
        }
    }

    private var runningView: some View {
        VStack(spacing: 10) {
            HStack(spacing: 16) {
                metric(value: String(format: "%.2f", workout.distance / 1000), unit: "km")
                metric(value: timeString(workout.duration), unit: "tiempo")
            }
            HStack(spacing: 16) {
                metric(value: String(format: "%.0f", workout.heartRate), unit: "bpm")
            }
            Button(role: .destructive) {
                workout.stop()
            } label: {
                Label("Parar", systemImage: "stop.fill")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(.red)
        }
    }

    private func metric(value: String, unit: String) -> some View {
        VStack(spacing: 2) {
            Text(value).font(.system(size: 28, weight: .bold, design: .rounded))
            Text(unit).font(.caption2).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
    }

    private func timeString(_ seconds: TimeInterval) -> String {
        let m = Int(seconds) / 60
        let s = Int(seconds) % 60
        return String(format: "%d:%02d", m, s)
    }
}

struct RouteListView: View {
    @Environment(\.dismiss) private var dismiss

    // In a full implementation this fetches GET /routes/me with the token
    // received through WatchSession. Placeholder rows for the scaffold.
    var body: some View {
        List {
            Section("Mis rutas") {
                Text("Puerto de Navacerrada (bici)")
                Text("Recta del Retiro")
            }
            Section {
                Text("Sincroniza desde el iPhone para ver tus rutas")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("Rutas")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cerrar") { dismiss() }
            }
        }
    }
}
