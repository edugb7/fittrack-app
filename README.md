# NoRepForge — App móvil (Expo)

Cliente de NoRepForge: actividades GPS, rutas, entrenamientos, social y música.
Consume la API de `fitness-backend`.

## Requisitos

- **Node 20+** (probado con 22)
- **Backend** en marcha (`fitness-backend`)

## Arranque

```bash
cp .env.example .env      # ajusta EXPO_PUBLIC_API_URL
npm install
npm run web               # navegador
npm start                 # QR para Expo Go (iOS/Android)
```

### URL del backend

`EXPO_PUBLIC_API_URL` en `.env`:

- Emulador Android: `http://10.0.2.2:8080`
- Simulador iOS / web: `http://localhost:8080`
- Móvil físico: `http://<IP-LAN-de-tu-PC>:8080`

## Instalar en iPhone sin App Store

Ver la guía completa: **[docs/IOS_TESTING_AND_APPSTORE.md](docs/IOS_TESTING_AND_APPSTORE.md)**

Resumen rápido (build ad-hoc, sin revisión de Apple):

```bash
npx eas-cli login
npx eas-cli device:create --platform ios      # registra tu iPhone
npx eas-cli build --profile preview --platform ios
```

Al terminar, abre el enlace del build **desde el iPhone** e instálalo.

## Apple Salud (HealthKit)

La integración usa `react-native-health`, que es un **módulo nativo**.
**No funciona en Expo Go**: requiere un *development build*.

```bash
npx expo prebuild --platform ios
npx expo run:ios            # requiere macOS + Xcode
```

El plugin de Expo ya añade automáticamente:

- `NSHealthShareUsageDescription` y `NSHealthUpdateUsageDescription`
- Entitlement `com.apple.developer.healthkit`
- Permisos de lectura/escritura de entrenamientos, pasos, distancia, energía y ruta

En Xcode hay que habilitar la capability **HealthKit** para el bundle
`com.edugb7.fittrack` con un equipo de firma válido.

Concedido el permiso, en **Ajustes → Apple Salud** puedes conectar, ver los pasos
y calorías del día, e **importar entrenamientos recientes** (se suben al backend
con `importSource: healthkit` y `healthKitWorkoutId` para evitar duplicados).

En web y Android la integración queda desactivada sin romper la app.

## Mapa

- **Web**: Leaflet + teselas de Esri World Street Map (sin API key).
- **iOS/Android**: `react-native-maps` (Apple Maps / Google Maps según plataforma).

## Estructura

```
src/
├── components/Map      # Mapa multiplataforma (native / web)
├── music               # Spotify + SoundCloud
├── screens             # 17 pantallas
├── services            # api, actividades, rutas, workouts, fotos, gps, health
├── store               # Zustand (tema, actividades)
├── theme               # Paleta Aurora (claro + oscuro)
└── utils               # Formateo
```
