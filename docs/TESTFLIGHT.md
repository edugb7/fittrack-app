# Publicar FitTrack en TestFlight

Guía operativa para compilar la app con EAS y distribuirla a testers por TestFlight.

---

## 0. Requisitos previos

| Requisito | Detalle | ¿Listo? |
| :--- | :--- | :--- |
| Apple Developer Program | 99 €/año. Sin esto no hay TestFlight. | ☐ |
| Cuenta Expo | Gratis en <https://expo.dev/signup> | ☐ |
| Mac (opcional) | **No es necesaria**: EAS compila en la nube. | — |
| Backend público con HTTPS | El móvil no puede llegar a `localhost`. Ver sección 1. | ☐ |

> El proyecto usa `react-native-health` y `react-native-maps`, que son módulos
> nativos. **Expo Go no sirve**: hace falta una build propia, que es justo lo que
> hace EAS.

---

## 1. Backend accesible desde el móvil (bloqueante)

`EXPO_PUBLIC_API_URL` se **incrusta en el bundle** al compilar. Si apunta a
`http://localhost:8090` la app arranca pero ninguna petición funciona en el móvil.

### Opción A — Túnel temporal (para validar rápido)

```bash
# instala cloudflared una vez
brew install cloudflared        # macOS
# o descarga el binario para Linux desde Cloudflare

# con el backend corriendo en :8090
cloudflared tunnel --url http://localhost:8090
```

Cloudflare imprime una URL tipo `https://algo-random.trycloudflare.com`.
Esa es tu `EXPO_PUBLIC_API_URL` **mientras el túnel siga vivo**.

Limitaciones: la URL cambia en cada arranque y el túnel debe seguir abierto.
Sirve para probar, no para dejar la app a terceros.

### Opción B — Despliegue real (recomendado para compartir)

Necesitas un host con HTTPS y una base PostgreSQL. Cualquiera de estos sirve:

- Railway / Render / Fly.io (los más rápidos para Spring Boot)
- Un VPS con Docker + Caddy/Nginx para TLS
- AWS ECS/Fargate si ya tienes cuenta

Variables de entorno mínimas del backend:

```
DB_URL=jdbc:postgresql://<host>:5432/fitness
DB_USERNAME=<usuario>
DB_PASSWORD=<password>
JWT_SECRET=<32+ caracteres aleatorios>
APP_CORS_ALLOWED_ORIGINS=*
SERVER_PORT=8080
```

Comprueba desde el móvil (navegador del teléfono):

```
https://TU-DOMINIO/actuator/health   →  {"status":"UP"}
```

---

## 2. Configurar el proyecto

### 2.1 Instalar EAS CLI

```bash
npm install -g eas-cli
eas --version
```

### 2.2 Iniciar sesión

```bash
eas login
eas whoami
```

### 2.3 Vincular el proyecto a Expo

```bash
cd strava-clone
eas init
```

Esto añade `owner` y `extra.eas.projectId` a `app.json`. **Sin este paso
`eas build` falla.**

### 2.4 Poner la URL real del backend

Edita `eas.json` y sustituye el placeholder en los tres perfiles:

```json
"env": {
  "EXPO_PUBLIC_API_URL": "https://api.tudominio.com"
}
```

> No lo pongas en `.env`: ese fichero está en `.gitignore`, así que **no se sube**
> a EAS y la build saldría con la URL por defecto (`localhost:8080`).

### 2.5 Identificadores de la app

Ya están puestos en `app.json`:

| Campo | Valor actual |
| :--- | :--- |
| `ios.bundleIdentifier` | `com.edugb7.fittrack` |
| `android.package` | `com.edugb7.fittrack` |
| `version` | `1.0.0` |
| `ios.buildNumber` | gestionado por EAS (`appVersionSource: remote`) |

Si `com.edugb7.fittrack` ya está ocupado por otra cuenta de Apple, cámbialo
aquí y en App Store Connect.

### 2.6 HealthKit (revisar)

`react-native-health` necesita la capability **HealthKit** activada en el App ID.
EAS suele gestionarlo, pero si la build falla con un error de entitlement,
actívala a mano en <https://developer.apple.com/account> → Identifiers →
`com.edugb7.fittrack` → HealthKit.

---

## 3. Compilar para TestFlight

```bash
eas build --platform ios --profile production
```

Qué ocurre:

1. EAS pide permiso para crear/gestionar certificados y provisioning profiles
   (responde **Yes**).
2. Si es la primera vez, te ofrece **registrar el dispositivo** y crear el App ID.
3. Compila en la nube (~10–20 min). Al terminar te da una URL del `.ipa`.

Comprobar el estado:

```bash
eas build:list --platform ios --limit 5
```

---

## 4. Subir a App Store Connect

### 4.1 Crear el registro de la app

En <https://appstoreconnect.apple.com> → **My Apps** → **+** → **New App**:

| Campo | Valor |
| :--- | :--- |
| Platform | iOS |
| Name | FitTrack |
| Primary Language | Spanish |
| Bundle ID | `com.edugb7.fittrack` |
| SKU | `fittrack-001` |

Al crearla, la URL del navegador contiene el **Apple ID numérico** de la app
(ej. `.../app/1234567890/...`). Ese número es el `ascAppId`.

### 4.2 Rellenar los datos de `eas.json`

Sustituye los placeholders del bloque `submit`:

```json
"submit": {
  "production": {
    "ios": {
      "appleId": "tu-apple-id@ejemplo.com",
      "ascAppId": "1234567890",
      "appleTeamId": "ABCDE12345"
    }
  }
}
```

`appleTeamId` está en <https://developer.apple.com/account> → Membership.

### 4.3 Subir la build

```bash
eas submit --platform ios --profile production
```

Si prefieres subir el `.ipa` que ya compilaste:

```bash
eas submit --platform ios --path ./ruta/al/build.ipa
```

La build tarda unos minutos en procesarse en App Store Connect. Recibirás un
email cuando esté lista.

---

## 5. Publicar en TestFlight

En App Store Connect → tu app → pestaña **TestFlight**:

### 5.1 Rellenar la información de prueba

- **Test Information** → descripción de qué debe probar el tester
- **Email de contacto**
- **What to Test** (obligatorio para testers externos)

### 5.2 Testers internos (hasta 100)

Requieren ser usuarios de tu equipo en App Store Connect (Users and Access).

1. **Internal Testing** → **+** → crear grupo
2. Añadir testers
3. Asignar la build

**No pasan revisión de Apple.** Disponible en minutos.

### 5.3 Testers externos (hasta 10.000)

1. **External Testing** → **+** → crear grupo
2. Añadir emails de testers
3. Enviar a **Beta App Review** (suele tardar 1–2 días la primera vez)

Los testers reciben un email con un enlace para instalar **TestFlight** desde el
App Store y luego la app.

### 5.4 Notas importantes para testers

- La build caduca a los **90 días**. Hay que subir una nueva antes.
- Los testers deben aceptar la invitación desde el iPhone.
- En la primera apertura iOS pedirá permisos de ubicación, fotos y Salud.

---

## 6. Iterar

Cada nueva versión:

```bash
# 1. subir el número de versión si cambian features
#    app.json → "version": "1.0.1"

# 2. compilar y subir de una vez
eas build --platform ios --profile production --auto-submit
```

`autoIncrement: true` en el perfil `production` hace que EAS suba el
`buildNumber` automáticamente, así que no hay que tocarlo a mano.

---

## 7. Problemas frecuentes

| Síntoma | Causa | Solución |
| :--- | :--- | :--- |
| La app abre pero no carga datos | `EXPO_PUBLIC_API_URL` apunta a localhost | Sección 1 y 2.4 |
| `Missing projectId` | Falta `eas init` | Ejecutar `eas init` |
| `Provisioning profile` error | Certificados no gestionados | `eas credentials` y dejar que EAS los regenere |
| Error de entitlement HealthKit | Capability no activada | Sección 2.6 |
| Build rechazada en Beta Review | Falta información de prueba o política de privacidad | Rellenar *Test Information* y añadir URL de privacidad |
| Los testers no ven la build | No está asignada al grupo | TestFlight → grupo → asignar build |
| Aviso `expo-av` deprecado | SDK 54 movió audio a `expo-audio` | Informativo; migrar cuando se pueda |

---

## 8. Checklist resumen

```
☐ Apple Developer Program activo
☐ Backend con HTTPS público y /actuator/health OK desde el móvil
☐ npm install -g eas-cli && eas login
☐ eas init  (añade owner + extra.eas.projectId)
☐ eas.json → EXPO_PUBLIC_API_URL con la URL real (3 perfiles)
☐ App creada en App Store Connect con bundle com.edugb7.fittrack
☐ eas.json → submit con appleId, ascAppId, appleTeamId
☐ eas build --platform ios --profile production
☐ eas submit --platform ios --profile production
☐ TestFlight → Test Information relleno
☐ Grupo de testers creado y build asignada
☐ Testers invitan y aceptan
```
