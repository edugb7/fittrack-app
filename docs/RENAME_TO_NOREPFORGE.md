# Cambiar el nombre a NoRepForge — pasos

El cambio de nombre **en el código ya está hecho** (commit `54a25cb8`): nombre de
la app, textos de la interfaz, target del Watch, páginas legales, plantillas de
email del backend y marca en los GPX. El icono y el splash no llevan texto, así
que no hace falta arte nuevo.

Lo que queda es publicarlo. Coste obligatorio: **0 €**.

---

## 1. App Store Connect (5 minutos)

1. Entra en [App Store Connect](https://appstoreconnect.apple.com) → **Mis apps**
   → la app `com.edugb7.fittrack`.
2. **Información de la app** → campo **Nombre** → `NoRepForge`.
   - Máximo 30 caracteres; debe estar libre en la App Store.
   - El nombre nuevo se publica con la **próxima versión** que envíes a revisión.
3. Revisa también:
   - **Subtítulo** (30 caracteres): por ejemplo `Fuerza, running y creadores`.
   - **Palabras clave**: añade `norepforge` para que la búsqueda por el nombre
     nuevo te encuentre desde el primer día.
   - **Descripción** y **novedades**: sustituye las menciones a FitTrack.
4. Guarda. No hace falta subir una build nueva solo por el nombre: se puede
   cambiar la ficha y enviar la versión con la build que ya está en TestFlight.

## 2. TestFlight

- La app que ven los testers en TestFlight toma el nombre de App Store Connect,
  así que seguirán viendo "FitTrack" hasta que cambies el nombre del punto 1.
- El nombre **bajo el icono** ya es NoRepForge desde la build 8.

## 3. Lo que NO hay que tocar

| Elemento | Por qué |
| --- | --- |
| Bundle ID `com.edugb7.fittrack` | Cambiarlo crea una app nueva: se pierden TestFlight, reseñas, valoraciones e instalaciones. |
| `slug: "fittrack"` en `app.json` | Rompe el proyecto de EAS y sus credenciales. |
| Scheme `fittrack://` | Lo usa el retorno de Spotify; cambiarlo obliga a tocar el backend y rompe enlaces antiguos. |
| URLs de Render (`fittrack-web-wunr.onrender.com`, `fitness-backend-ly8m.onrender.com`) | `EXPO_PUBLIC_API_URL` va compilada en la app y el dominio del backend es el callback registrado en Strava. |
| Claves de `AsyncStorage` | Los usuarios perderían su sesión y sus ajustes. |

## 4. Opcional: dominio propio

- Registrar `norepforge.com` (~12 €/año).
- Render → fittrack-web → **Custom Domain** → añadir el dominio y el DNS.
- Si quieres enlaces universales (`https://norepforge.com/perfil/...`):
  - Añadir `associatedDomains` en `app.json` y un fichero
    `/.well-known/apple-app-site-association` en la web.
  - Requiere una build nueva (el entitlement va en el binario).

## 5. Opcional: marca

- Búsqueda de anterioridad gratuita en
  [EUIPO](https://euipo.europa.eu) y [USPTO](https://tmsearch.uspto.gov).
- Registro de marca UE: ~850 € por una clase (clase 9 software / 41 deporte).
- No es obligatorio para publicar, solo para tener exclusividad.

## 6. Si algún día quieres cambiar el bundle ID

El momento barato es **antes de lanzar en público**. Después implica:

1. Crear una app nueva en App Store Connect con el bundle nuevo.
2. Regenerar credenciales en EAS (`eas credentials -p ios`).
3. Perder el histórico de TestFlight, reseñas y valoraciones.
4. Los usuarios tienen que reinstalar.

Como las cuentas viven en el backend, los usuarios podrían volver a entrar con
su email y contraseña; lo que se pierde es la ficha de la App Store, no los datos.

---

## Checklist

- [ ] Nombre en App Store Connect → `NoRepForge`
- [ ] Subtítulo, palabras clave y descripción sin "FitTrack"
- [ ] Capturas y textos de la ficha revisados
- [ ] Enviar la próxima versión a revisión (1-3 días)
- [ ] (Opcional) dominio `norepforge.com`
- [ ] (Opcional) búsqueda de marca
