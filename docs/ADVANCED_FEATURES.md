# FitTrack — Integraciones avanzadas

Estado de las features que necesitan configuración extra, más allá de la app.

---

## 1. Widget de iOS (pantalla de inicio)

Muestra el resumen semanal sin abrir la app (km, racha, próximo reto).

**Requisito**: development build / build nativo (no funciona en Expo Go).

### Opción A — `expo-apple-targets` (recomendado, mantenido por Expo)

```bash
npx expo install expo-apple-targets
npx create-expo-app-target@latest --type widget
```

Genera `targets/widget/` con un proyecto SwiftUI + WidgetKit. El widget lee datos
compartidos mediante **App Groups**:

1. En `app.json` añade el App Group al plugin:

```json
["expo-apple-targets", { "appleTeamId": "TU_TEAM_ID" }]
```

2. En Xcode → *Signing & Capabilities* → añade **App Groups**
   (`group.com.edugb7.fittrack`) tanto a la app como al target del widget.
3. La app escribe el resumen en `UserDefaults(suiteName: "group.com.edugb7.fittrack")`.
4. El widget lo lee en su `TimelineProvider`.

Datos a exponer: `weeklyDistance`, `weeklyDuration`, `currentStreak`, `goalProgress`.

> El código Swift del widget vive fuera de `src/` (en `targets/widget/`).
> No se incluye aquí porque requiere Xcode para compilar.

---

## 2. Apple Watch

**No existe** forma de publicar una app de Watch con Expo managed sin código nativo.

### Opción A — Watch app nativa (SwiftUI + HealthKit)

1. `npx expo prebuild --platform ios`
2. En Xcode: *File → New → Target → watchOS → Watch App for Existing iOS App*.
3. La app del reloj graba el workout con `HKWorkoutSession` y lo guarda en Salud.
4. FitTrack ya importa workouts desde Salud (`getRecentWorkouts` → `/gpx/import` o
   `POST /activities` con `importSource: healthkit`).

Esto es lo que hacen Strava/Garmin: **el reloj escribe en Salud, la app importa**.

### Opción B — atajo intermedio

Usar la app nativa **WorkOutDoors** o **Apple Entrenamiento** para grabar y dejar
que FitTrack importe desde Salud. Cero código, funciona hoy.

---

## 3. Integraciones externas

### Strava

- **Importar desde Strava**: requiere registro de app en
  https://www.strava.com/settings/api (client_id + secret) y OAuth2.
  Flujo: `GET /oauth/authorize` → callback → `POST /oauth/token` →
  `GET /api/v3/athlete/activities`.
- Ya existe el patrón de OAuth con Spotify (`SpotifyService`), replicable.

### Garmin Connect

- API oficial solo para partners; alternativa: importar el `.fit`/`.gpx`
  exportado (FitTrack ya soporta `POST /gpx/import`).

### Google Fit / Health Connect (Android)

- `expo-health-connect` para leer pasos/calorías. Análogo a HealthKit.

### Whoop / Oura

- APIs OAuth2 con datos de recuperación y sueño. Se integrarían como fuente de
  `wellness`.

**Recomendación**: empezar por **GPX import/export** (ya implementado) y Strava
OAuth, que cubre el 90% de los usuarios.

---

## 4. Modo offline (implementado)

- Al guardar una actividad sin red, se encola en `AsyncStorage`
  (`src/services/offlineQueue.js`).
- Al arrancar la app con token, `flushQueue()` reintenta la sincronización.
- Errores 4xx (salvo 408) descartan el elemento; 5xx/red lo mantienen en cola.

---

## 5. Beacon en vivo (implementado)

- Botón **Beacon** en la pantalla Grabar: publica tu posición y genera un enlace
  `https://fittrack.app/beacon/<token>`.
- Endpoint `POST /beacon` (actualiza) y `GET /beacon/{token}` (consulta).
- En memoria con TTL de 2 h. Para producción, mover a Redis para soportar varias
  instancias.

---

## 6. Auto-detección de actividad (implementado)

- `detectActivityType(distance, duration)` en `offlineQueue.js` infiere el deporte
  por velocidad media (caminar < 7 km/h < correr < 15 < bici < 40).
- Se expone como `detectedType` desde el controller de tracking.
