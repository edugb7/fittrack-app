//
//  WorkoutManager.swift
//  FitTrack Watch App
//
//  Records a workout with HealthKit on the watch. The saved HKWorkout
//  (with its HKWorkoutRoute) is then imported by the iPhone app via the
//  existing "importar entrenamientos de Apple Salud" flow, or sent
//  directly with WatchSession.sendWorkout(_:).
//

import Foundation
import HealthKit

@MainActor
final class WorkoutManager: NSObject, ObservableObject {
    @Published var isRunning = false
    @Published var isPaused = false
    @Published var distance: Double = 0          // meters
    @Published var duration: TimeInterval = 0    // seconds
    @Published var heartRate: Double = 0

    /// Current discipline, so the watch can show which sport is being recorded.
    @Published var discipline: String = "Correr"
    @Published var disciplineIndex: Int = 0
    @Published var disciplineCount: Int = 1

    private let healthStore = HKHealthStore()
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var timer: Timer?

    private let typesToShare: Set = [
        HKQuantityType.workoutType(),
        HKSeriesType.workoutRoute(),
        HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!,
        HKQuantityType.quantityType(forIdentifier: .distanceWalkingRunning)!,
        HKQuantityType.quantityType(forIdentifier: .distanceCycling)!,
    ]

    private let typesToRead: Set = [
        HKQuantityType.quantityType(forIdentifier: .heartRate)!,
        HKQuantityType.quantityType(forIdentifier: .distanceWalkingRunning)!,
        HKQuantityType.quantityType(forIdentifier: .distanceCycling)!,
        HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!,
    ]

    func requestAuthorization() async throws {
        try await healthStore.requestAuthorization(toShare: typesToShare, read: typesToRead)
    }

    func start(activityType: HKWorkoutActivityType = .running) {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = activityType
        configuration.locationType = .outdoor

        do {
            session = try HKWorkoutSession(healthStore: healthStore, configuration: configuration)
            builder = session?.associatedWorkoutBuilder()
            builder?.dataSource = HKLiveWorkoutDataSource(healthStore: healthStore,
                                                          workoutConfiguration: configuration)
            session?.startActivity(with: Date())
            builder?.beginCollection(withStart: Date()) { _, _ in }
            isRunning = true
            isPaused = false
            startTimer()
        } catch {
            print("Workout start failed: \(error)")
        }
    }

    /// Pauses the HealthKit session and the on-screen timer.
    func pause() {
        guard isRunning, !isPaused else { return }
        session?.pause()
        timer?.invalidate()
        timer = nil
        isPaused = true
    }

    /// Resumes the HealthKit session and restarts the timer.
    func resume() {
        guard isRunning, isPaused else { return }
        session?.resume()
        isPaused = false
        startTimer()
    }

    func togglePause() {
        if isPaused { resume() } else { pause() }
    }

    /// Moves to the next planned discipline (multi-sport sessions).
    func nextDiscipline(_ names: [String]) {
        guard !names.isEmpty else { return }
        disciplineIndex = min(disciplineIndex + 1, names.count - 1)
        discipline = names[disciplineIndex]
        disciplineCount = names.count
    }

    /// Configures the discipline list received from the phone.
    func setDisciplines(_ names: [String]) {
        guard !names.isEmpty else { return }
        disciplineCount = names.count
        disciplineIndex = 0
        discipline = names[0]
    }

    func stop() {
        timer?.invalidate()
        isRunning = false
        isPaused = false
        session?.end()
        builder?.endCollection(withEnd: Date()) { [weak self] _, _ in
            self?.builder?.finishWorkout { _, _ in
                DispatchQueue.main.async {
                    self?.distance = 0
                    self?.duration = 0
                }
            }
        }
    }

    private func startTimer() {
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            guard let self else { return }
            Task { @MainActor in
                self.duration += 1
                self.updateMetrics()
            }
        }
    }

    private func updateMetrics() {
        guard let builder else { return }
        let distanceType = HKQuantityType.quantityType(forIdentifier: .distanceWalkingRunning)!
        if let stats = builder.statistics(for: distanceType) {
            distance = stats.sumQuantity()?.doubleValue(for: .meter()) ?? distance
        }
        let hrType = HKQuantityType.quantityType(forIdentifier: .heartRate)!
        if let stats = builder.statistics(for: hrType),
           let bpm = stats.mostRecentQuantity()?.doubleValue(for: .count().unitDivided(by: .minute())) {
            heartRate = bpm
        }
    }
}
