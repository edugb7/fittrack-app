# Seguridad

Estado de las medidas aplicadas y de lo que queda pendiente. Este documento es
la referencia para no repetir auditorías desde cero.

## Aplicado

### API (`fitness-backend`)

- **Contraseñas**: BCrypt coste 12; registro exige 8-72 caracteres con al menos
  una letra, un dígito y un carácter especial (`RegisterRequest`). Nunca se
  registra la contraseña. El cliente muestra los requisitos en vivo antes de
  enviar.
- **JWT**: HS256 con secreto de ≥32 caracteres inyectado por entorno; 24 h de
  validez; firma verificada en cada petición (`JwtAuthFilter`).
- **Refresh tokens** (`RefreshTokenService`): 30 días, 256 bits aleatorios,
  guardados solo como hash SHA-256. Rotación en cada `/auth/refresh`; reutilizar
  un token ya rotado se interpreta como robo y revoca **todas** las sesiones del
  usuario (`SessionRevoker`, transacción independiente para que la revocación
  sobreviva al rechazo). `/auth/logout` revoca la sesión de forma idempotente.
- **Rate limiting** (`RateLimitFilter`): 20 req/min en `/auth/*` y 200 req/min
  en el resto, por IP. Cubetas acotadas con evicción (sin fuga de memoria),
  `X-Forwarded-For` validado como IP, health probes exentos, `429` con
  `Retry-After`.
- **Cabeceras**: HSTS con subdominios, CSP, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, Referrer-Policy.
- **CORS**: origen explícito con credenciales, o patrón comodín **sin**
  credenciales (`allowCredentials=false`).
- **Subidas**: allowlist de MIME (jpeg/png/webp/heic) y límite de tamaño.
- **Errores**: `server.error.include-message=never` y stacktrace desactivado en
  producción; el handler global no filtra detalles internos.
- **CI** (`.github/workflows/security.yml`): gitleaks en cada push/PR y build +
  tests con JDK 21. Dependabot semanal para Maven y GitHub Actions.

### App (`fittrack-app`)

- **Tokens**: `expo-secure-store` (Keychain / Android Keystore) en móvil;
  migración automática de tokens antiguos en AsyncStorage. En web no existe
  equivalente del navegador, así que se apoya en CSP estricta + vida corta.
- **Contraseñas**: la validación del cliente replica la del servidor.
- **Mensajes**: los avisos usan un diálogo propio con el tema de la app
  (`AppDialog`), no el `alert`/`confirm` del navegador, que además expone un
  texto distinto por plataforma.
- **Logs**: los deep links se registran sin query string (pueden llevar tokens).
- **Sitio web** (`render.yaml`): CSP, `nosniff`, `frame-ancestors 'none'`,
  Referrer-Policy, Permissions-Policy y caché inmutable para bundles con hash.
- **CI**: gitleaks, `npm ci`, `npm audit --audit-level=critical` y export web.
  Dependabot semanal.

## Tests de seguridad

| Suite | Dónde | Qué cubre |
|---|---|---|
| `AuthSecurityE2ETest` (14 casos) | backend | política de contraseñas, hash BCrypt, token y refresh token, rotación, detección de reutilización, logout, login fallido sin enumeración de cuentas, duplicados, cabeceras, ausencia de stack traces, rate limiting |
| `RateLimitFilterTest` (4 casos) | backend | límite por IP, aislamiento entre clientes, exención de health, `X-Forwarded-For` falsificado |
| `e2e/auth.security.spec.js` (5 casos) | app web | validación local antes de llamar a la API, sesión persistida tras login, error de credenciales sin intento de refresh |

El suite de Playwright se ejecuta contra el bundle exportado (`dist/`) servido
por `scripts/serve-dist.js`, con el backend simulado: no toca producción ni
necesita credenciales.

## Pendiente (por prioridad)

1. **Cookies `HttpOnly; Secure; SameSite=Strict` en web**: elimina la
   exfiltración por XSS que permite `localStorage`.
2. **Verificación de email** y bloqueo progresivo por cuenta (el rate limit es
   por IP, no frena un ataque distribuido).
3. **CORS restringido en producción**: sustituir `APP_CORS_ALLOWED_ORIGINS=*`
   por la lista real de dominios del frontend.
4. **Passkeys (WebAuthn)** y 2FA TOTP.
5. **Paginación e índices** revisados en feed/actividades.

## Nota

Ninguna auditoría estática garantiza "cero fallos". Antes de abrir la app a un
público amplio conviene un pentest sobre los flujos de autenticación, subida de
ficheros y permisos de recursos ajenos (IDOR).
