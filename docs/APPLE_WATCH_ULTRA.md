# Apple Watch Ultra — app compañera

La app del reloj es un **target nativo watchOS** (SwiftUI + HealthKit).
No se puede generar desde Expo managed; este directorio contiene el
código base listo para añadirlo a Xcode.

## Archivos

| Archivo | Función |
|---|---|
| `FitTrackWatchApp.swift` | Punto de entrada del target watchOS |
| `ContentView.swift` | UI: iniciar/parar entreno, métricas en vivo, lista de rutas |
| `WorkoutManager.swift` | `HKWorkoutSession` + `HKLiveWorkoutBuilder` (distancia, FC, calorías) |
| `WatchSession.swift` | `WatchConnectivity` para recibir el token y enviar entrenos al iPhone |

## Cómo añadirlo (Xcode)

1. Genera el proyecto iOS nativo:
   ```bash
   npx expo prebuild --platform ios
   ```
2. Abre `ios/FitTrack.xcworkspace`.
3. **File → New → Target… → watchOS → Watch App for Existing iOS App**.
   - Product Name: `FitTrack Watch App`
   - Bundle ID: `com.edugb7.fittrack.watchkitapp`
   - Interface: **SwiftUI**, Language: **Swift**
4. Arrastra los 4 archivos de `targets/watch/` al grupo del nuevo target
   (marca *Copy items if needed* y el target del reloj en *Add to targets*).
5. En el target del reloj → **Signing & Capabilities**:
   - Team: tu equipo
   - **+ HealthKit** (background delivery opcional)
6. En el target de la app iOS → **Signing & Capabilities** → **+ HealthKit**
   (ya viene del plugin `react-native-health`).
7. En ambos targets → **+ Background Modes** → *Workout Processing*.

## Flujo de datos

```
Watch graba HKWorkout  →  HealthKit
                              ↓
iPhone: Ajustes → Apple Salud → "Importar entrenamientos"
                              ↓
POST /activities  (importSource: healthkit, syncedWithHealthKit: true)
```

Alternativa directa (sin pasar por Salud): el reloj envía el entreno por
`WatchConnectivity` (`WatchSession.sendWorkout`) y el iPhone hace
`POST /watch/workouts` → el backend lo procesa igual que una actividad normal
(récords, logros, retos, segmentos).

## Endpoints del backend para el reloj

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/watch/summary` | Racha actual/máxima para la complicación |
| `POST` | `/watch/workouts` | Ingesta de un entreno grabado en el reloj |
| `POST` | `/watch/quick-start` | Marca el inicio rápido de un tipo de actividad |

## Complicaciones (Watch Ultra)

Para mostrar la racha en la esfera, añade un **Widget Extension** al target del
reloj (*File → New → Target → Widget Extension*) y consume `GET /watch/summary`
con el token guardado en el Keychain compartido del App Group.

## Notas

- El Ultra tiene **Action Button**: puedes mapearlo a "Empezar entreno" desde
  Ajustes del reloj → Acción → Atajo → FitTrack.
- El GPS lo toma el reloj directamente (independiente del iPhone).
- La frecuencia cardiaca llega por `HKLiveWorkoutBuilder.statistics(for:)`.
- Para navegación de rutas en el reloj necesitas `MKMapView` en watchOS 10+
  (disponible en Ultra 2) o mostrar la ruta como lista de waypoints.
