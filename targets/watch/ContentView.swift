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
            .navigationTitle("NoRepForge")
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
            // Current discipline (multi-sport aware)
            HStack(spacing: 6) {
                Image(systemName: "figure.run")
                    .font(.caption2)
                Text(workout.discipline)
                    .font(.caption2.weight(.bold))
                if workout.disciplineCount > 1 {
                    Text("\(workout.disciplineIndex + 1)/\(workout.disciplineCount)")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
            .foregroundStyle(workout.isPaused ? .orange : .purple)

            HStack(spacing: 16) {
                metric(value: String(format: "%.2f", workout.distance / 1000), unit: "km")
                metric(value: timeString(workout.duration), unit: "tiempo")
            }
            HStack(spacing: 16) {
                metric(value: String(format: "%.0f", workout.heartRate), unit: "bpm")
            }

            // Pause / resume
            Button {
                workout.togglePause()
                session.sendCommand(workout.isPaused ? "pause" : "resume")
            } label: {
                Label(workout.isPaused ? "Reanudar" : "Pausar",
                      systemImage: workout.isPaused ? "play.fill" : "pause.fill")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(.orange)

            // Next discipline (only for multi-sport sessions)
            if workout.disciplineCount > 1,
               workout.disciplineIndex < workout.disciplineCount - 1 {
                Button {
                    workout.nextDiscipline(session.receivedDisciplines)
                    session.sendCommand("next")
                } label: {
                    Label("Siguiente", systemImage: "forward.fill")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
            }

            Button(role: .destructive) {
                workout.stop()
                session.sendCommand("stop")
            } label: {
                Label("Parar", systemImage: "stop.fill")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(.red)
        }
        .onChange(of: session.receivedDisciplines) { _, names in
            workout.setDisciplines(names)
        }
        .onChange(of: session.receivedCommand) { _, command in
            switch command {
            case "pause": workout.pause()
            case "resume": workout.resume()
            case "next": workout.nextDiscipline(session.receivedDisciplines)
            case "stop": workout.stop()
            default: break
            }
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
