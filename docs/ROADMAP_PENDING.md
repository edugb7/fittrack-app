# Roadmap pendiente — NoRepForge

> El cambio de nombre en el código ya está hecho. Los pasos que quedan para
> publicarlo están en [RENAME_TO_NOREPFORGE.md](./RENAME_TO_NOREPFORGE.md).

Lo que queda por hacer cuando haya un Mac con Xcode (y credenciales/productos
cuando aplique).

## 1. Live Activity mientras grabas

- **Qué**: pausa/reanudar, distancia, ritmo y FC en pantalla bloqueada y
  Dynamic Island.
- **Prerrequisitos**: target Widget Extension con `ActivityKit`,
  `NSSupportsLiveActivities`.
- **Notas**: límite 8 h + 4 h; actualizar desde el tracking.

## 2. Widgets y complicaciones

- **Qué**: racha, próximo entreno y resumen semanal; familias accesorias como
  complicación del reloj.
- **Prerrequisitos**: target WidgetKit (`@bacons/apple-targets`, tipo `widget`).

## 3. Sign in with Apple

- **Qué**: botón SIWA junto a Google/Facebook (App Review 4.8).
- **Prerrequisitos**: capability en el App ID, `expo-apple-authentication`,
  verificación del identity token en el backend (JWKS de Apple) y nonce.

## 4. Tarjeta semanal compartible

- **Qué**: resumen visual de la semana (km, tiempo, sesiones, gráfica) para
  compartir por WhatsApp/Instagram.
- **Notas**: `react-native-view-shot` + `expo-sharing`; sin datos sensibles.

## 5. Retos de club con premios

- **Qué**: progreso visible, badges y cierre automático de retos.
- **Notas**: el backend ya tiene retos; falta gamificación y notificaciones.

## 6. Planes PaceForge ejecutables en el Watch

- **Qué**: convertir las sesiones del plan en entrenos estructurados con pasos
  y objetivos en vivo.
- **Prerrequisitos**: `HKWorkoutSession` en el target del reloj, importación de
  la estructura desde el backend.

## 7. Coach con Foundation Models

- **Qué**: inferencia on-device (iOS 26) para el coach, sin coste por petición.
- **Notas**: mantener el coach actual como fallback.

## 8. SharePlay y App Clip

- **SharePlay**: sesiones en grupo durante FaceTime.
- **App Clip**: “unirse a un club/reto” desde un QR en gimnasio o carrera.

## 9. CloudKit

- **Qué**: sincronizar estado social (feed/clubs/retos) entre dispositivos.
- **Regla**: **nunca** datos de salud en iCloud (App Review 5.1.3(ii)).

## 10. Monetización (StoreKit 2)

- Free / Plus / Pro, anual primero; créditos de coach; bundle con PaceForge.
- Prerrequisitos: productos y precios en App Store Connect; suscripción con
  valor continuo (3.1.2).

## 11. Push notifications (APNs)

- **Qué**: comentarios, seguidores, retos y recuperación de contraseña.
- **Prerrequisitos**: clave APNs, tabla de device tokens, emisor en el backend,
  `expo-notifications` + `expo-notifications` config plugin.

## 12. Rename de la app

- Elegir nombre libre (ver shortlist en el chat) y comprobarlo en App Store
  Connect y en el registro de marcas (OEPM/EUIPO/USPTO).
- Cambiar `expo.name` (nombre visible), ficha de App Store, iconos y textos.
- El **bundle id no cambia**; los testers siguen con el mismo build.
- Actualizar políticas, dominio y documentación.

## 13. Deuda técnica pendiente (ya en el repo, sin commit)

- Seguridad backend: rate limiting, login throttle y chequeo de postura
  (archivos sin commitear en `fitness-backend`).
- Endpoints `GET /activities/user/{id}` y `/activities/user/{id}/stats` que usa
  el nuevo perfil público de atleta (también sin commitear en el backend).
- Revisar y commitear ese bloque antes de la próxima build.
