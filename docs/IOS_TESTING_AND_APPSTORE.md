# FitTrack — Guía de pruebas en iPhone y publicación en App Store

## 1. Qué necesitas

| Elemento | Detalle |
|---|---|
| Cuenta | **Apple Developer Program** (99 €/año) — imprescindible para instalar en iPhone físico y publicar |
| Cuenta | **Expo** (gratuita) — para EAS Build (`npx eas-cli login`) |
| Mac (recomendado) | Xcode 15+ para builds locales; **no es obligatorio** si usas EAS Build en la nube |
| iPhone | iOS 15+ |

> **Expo Go no sirve** para esta app: HealthKit, Apple Maps nativo y `react-native-health` son módulos nativos. Necesitas un **development build**.

---

## 2. Probar la app en tu iPhone (development build)

### 2.1 Backend accesible desde el móvil

El iPhone tiene que llegar al backend por tu **IP local** (no `localhost`).

```bash
# En tu ordenador (Linux/macOS): averigua tu IP
hostname -I | awk '{print $1}'      # Linux
ipconfig getifaddr en0              # macOS
```

Arranca el backend escuchando en todas las interfaces (ya lo hace: `server.address=0.0.0.0`) y comprueba desde el iPhone en Safari:

```
http://TU_IP:8080/actuator/health
```

Debe responder `{"status":"UP"}`. Si no, revisa el firewall.

### 2.2 Configurar la app

```bash
cd ~/Workspace/KnowMad/fittrack-app
cp .env.example .env
# edita .env:
# EXPO_PUBLIC_API_URL=http://TU_IP:8080
```

### 2.3 Compilar el development build (en la nube, sin Mac)

```bash
npx eas-cli login
npx eas-cli build:configure          # una sola vez (crea/actualiza eas.json)
npx eas-cli build --profile development --platform ios
```

EAS te pedirá:
1. Iniciar sesión en Apple (genera certificados y provisioning profile automáticamente).
2. **Registrar el dispositivo** (te dará un enlace para instalar el perfil UDID en el iPhone).

Al terminar te da un **QR/enlace**. Ábrelo desde el iPhone → instala la app.

### 2.4 Conectar la app al servidor de desarrollo

```bash
npx expo start --dev-client
```

Abre la app instalada en el iPhone y conéctala al QR.

### 2.5 Alternativa con Mac y Xcode (build local)

```bash
npx expo prebuild --platform ios --clean
npx expo run:ios --device
```

> `prebuild` genera la carpeta `ios/` con los permisos de HealthKit, ubicación, cámara y fotos ya inyectados por los config plugins.

### 2.6 Habilitar HealthKit en Xcode (solo si compilas localmente)

1. Abre `ios/FitTrack.xcworkspace`.
2. Target → **Signing & Capabilities** → selecciona tu Team.
3. **+ Capability** → **HealthKit** (y "Background Delivery" si quieres datos en segundo plano).
4. En `Info.plist` ya están `NSHealthShareUsageDescription` y `NSHealthUpdateUsageDescription`.

En EAS Build esto se aplica automáticamente desde `app.json` (plugin `react-native-health`).

---

## 3. Qué probar (checklist)
- [ ] **Mapa en Grabar**: al abrir, el mapa se centra en tu ubicación real; botón de localizar (icono diana) re-centra.
- [ ] **Grabar**: Empezar → caminar 50 m → la distancia sube y el pin se mueve (usa `followsUserLocation`).
- [ ] **Música**: botón Spotify / SoundCloud → elegir canción → suena mientras grabas (MiniPlayer visible).
- [ ] **Vídeo**: botón "Vídeo" → abre YouTube; en iOS abre la app de YouTube (vuelve a FitTrack para seguir grabando).
- [ ] **Apple Salud**: Ajustes → Conectar Apple Salud → acepta permisos → verás pasos y kcal del día → "Importar entrenamientos" trae los workouts de Salud al backend.
- [ ] **Redes**: Social → Instagram/Facebook con tu `@usuario` → abre tu perfil.
- [ ] **Tema claro/oscuro**: Ajustes → switch.
- [ ] **Foto**: detalle de actividad → Añadir foto (cámara/galería).

---

## 4. Instalar en tu iPhone SIN App Store

Cuatro opciones, de la más sencilla a la más completa. Todas necesitan
**Apple Developer Program** salvo la primera (limitada).

| Opción | Duración | Dispositivos | HealthKit | Esfuerzo |
|---|---|---|---|---|
| **A. Expo Go** | — | cualquiera | ❌ | mínimo |
| **B. Build ad-hoc (EAS `preview`)** | 1 año | hasta 100 registrados | ✅ | bajo |
| **C. TestFlight** | 90 días por build | hasta 10.000 | ✅ | bajo |
| **D. Xcode directo al iPhone** | 7 días (free) / 1 año | 1 | ✅ | medio |

> **Nota**: el perfil `preview` de tu `eas.json` ya está configurado con
> `distribution: "internal"`, que genera un build **ad-hoc**.

### Opción A — Expo Go (solo para ver la interfaz)

```bash
npm start        # escanea el QR con Expo Go
```

✅ Sirve para revisar diseño, navegación, tema, feed, social.
❌ **No funciona**: HealthKit, mapas nativos de Apple, `react-native-health`.
El mapa caerá a la versión web y Apple Salud mostrará "No disponible".

### Opción B — Build ad-hoc (la recomendada) ⭐

Es una app real instalada en tu iPhone, **sin pasar por revisión de Apple**.

```bash
# 1) Login y registro del dispositivo
npx eas-cli login
npx eas-cli device:create          # elige iOS → te da un enlace para el iPhone
```

Abre el enlace **desde el iPhone**, instala el perfil y copia el UDID que te
muestra. Repite `device:create` para cada iPhone adicional (máx. 100/año).

```bash
# 2) Build ad-hoc
npx eas-cli build --profile preview --platform ios
```

Al terminar, EAS te da un **QR + enlace**. Ábrelo desde el iPhone e instala
(te pedirá confiar en el perfil: *Ajustes → General → VPN y gestión de
dispositivos → Confiar*).

```bash
# 3) Actualizar la app tras cambios
npx eas-cli build --profile preview --platform ios
```

Puntos clave:
- Los **certificados y provisioning profiles los gestiona EAS** automáticamente.
- El build **caduca a los 12 meses** (renovando la membresía) — basta con volver a compilar.
- El backend debe ser accesible: `EXPO_PUBLIC_API_URL` se **incrusta en el build**,
  así que si cambias de IP hay que recompilar.

### Opción C — TestFlight (la más cómoda para varias personas)

TestFlight es la app de Apple para betas. **No es la App Store**: la app queda
en pruebas privadas.

```bash
npx eas-cli build --profile production --platform ios
npx eas-cli submit --platform ios --latest
```

Después, en **App Store Connect → TestFlight**:
1. Añade **Internal Testers** (hasta 100, tu equipo) — sin revisión.
2. O **External Testers** (hasta 10.000) — requiere una **revisión ligera** de Apple (24-48 h la primera vez).

Instalas TestFlight desde el App Store y desde ahí tu app. Cada build dura **90 días**.

> Ventaja: no hay que registrar UDIDs ni conectar el móvil al ordenador.

### Opción D — Xcode directo al iPhone (sin cuenta de pago)

Con una **Apple ID gratuita** puedes instalar en tu propio iPhone desde Xcode:

```bash
npx expo prebuild --platform ios --clean
open ios/FitTrack.xcworkspace
```

En Xcode: **Signing & Capabilities** → Team = tu Apple ID personal → selecciona
tu iPhone → ▶ Run.

- ⚠️ Con cuenta **gratuita**: el build **caduca a los 7 días** (hay que reinstalar).
- ⚠️ **HealthKit requiere** una cuenta de pago: la capability no está disponible
  con Apple ID gratuito.
- Con cuenta de pago: dura 1 año, pero hay que repetir el proceso para cada cambio.

---

## 5. Publicar en App Store

### 5.1 Requisitos previos

- Apple Developer Program activo.
- App creada en **App Store Connect** (*My Apps → + → New App*):
  - **Bundle ID**: `com.edugb7.fittrack` (debe coincidir con `app.json`)
  - Nombre, idioma principal, SKU
- Datos legales: política de privacidad (URL pública) y soporte.

### 5.2 Identidad visual

- **Icono**: `assets/icon.png` — **1024×1024 px, sin transparencia, sin esquinas redondeadas**.
- **Splash**: `assets/splash.png`.
- Añade en `app.json`:

```json
"icon": "./assets/icon.png",
"splash": { "image": "./assets/splash.png", "resizeMode": "contain", "backgroundColor": "#0B0B14" }
```

### 5.3 Ficha de la app (obligatorio en App Store Connect)

- **Capturas**: 6.7" (iPhone 15/16 Pro Max) y 6.5"; mínimo 3 por tamaño.
- **Descripción**, palabras clave, categoría (*Health & Fitness*), edad recomendada.
- **Privacidad (App Privacy)**: declara que recoges ubicación precisa, datos de salud, fotos y datos de contacto.
- **Revisión**: si usas Apple Salud, describe para qué (importar/guardar entrenamientos).

> ⚠️ **HealthKit**: Apple exige que la app no use datos de salud para publicidad y que tenga política de privacidad explícita. Además, si usas HealthKit **debes** declararlo en la revisión y en la ficha.

### 5.4 Build de producción

```bash
# sube la versión (buildNumber lo incrementa EAS automáticamente con autoIncrement)
npx eas-cli build --profile production --platform ios
```

### 5.5 Subida a App Store Connect

**Opción A — automática:**

Rellena en `eas.json` tus datos de `submit.production.ios` (Apple ID, App Store Connect App ID, Team ID) y:

```bash
npx eas-cli submit --platform ios --latest
```

**Opción B — manual:** descarga el `.ipa` del build y súbelo con **Transporter** (Mac) o `xcrun altool`.

### 5.6 Envío a revisión

En App Store Connect → tu app → **Build** → selecciona el build → completa "App Review Information" → **Submit for Review**.

Tiempos típicos: 24–48 h. Un rechazo habitual es declarar mal los permisos (ubicación/health) o faltar la política de privacidad.

---

## 6. Notas técnicas

- **Bundle ID** y **Team** deben coincidir entre `app.json`, Xcode y App Store Connect.
- **Versionado**: `version` (marketing, 1.0.0) en `app.json`; `buildNumber` lo gestiona EAS (`appVersionSource: remote`).
- **Permisos declarados** en `app.json`: ubicación, Salud (lectura/escritura), fotos, cámara.
- **Spotify**: la reproducción dentro de la app requiere Spotify Premium y el SDK; actualmente se abre la app/web de Spotify. Si quieres reproducción embebida, hay que integrar `react-native-spotify-remote` o el Web Playback SDK (solo web).
- **YouTube**: se abre la app oficial (cumple con los términos de YouTube). Para reproducir embebido en iOS necesitarías `react-native-youtube-iframe` + `react-native-webview`.
