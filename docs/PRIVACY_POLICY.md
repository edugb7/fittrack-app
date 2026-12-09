# Política de Privacidad — NoRepForge

**Última actualización:** 7 de diciembre de 2026

> **Plantilla.** Antes de publicarla, revisa los datos entre corchetes y
> valídala con un profesional legal si vas a distribuir la app de forma pública.

---

## 1. Quién trata tus datos

- **Responsable:** Eduardo González Blanco
- **Correo de contacto:** edugonzalezblanco@gmail.com
- **País:** España (Unión Europea)

---

## 2. Qué datos recogemos

### 2.1 Datos de cuenta

Nombre, dirección de correo electrónico, contraseña (almacenada con hash
BCrypt, nunca en texto plano), foto de perfil, biografía, ciudad y país.
Son necesarios para crear y mantener tu cuenta.

### 2.2 Datos de actividad deportiva

Actividades que registras (tipo de deporte, duración, distancia, ritmo,
calorías estimadas), rutas GPS, entrenamientos creados o guardados,
objetivos, logros y comentarios en el feed social.

### 2.3 Datos de ubicación

Mientras grabas una actividad usamos tu ubicación **para registrar el
recorrido**. El permiso es «solo con la app en uso». No accedemos a tu
ubicación en segundo plano.

### 2.4 Datos de salud (Apple HealthKit)

Con tu permiso explícito, NoRepForge **lee** de la app Salud:

- frecuencia cardíaca durante el entrenamiento
- número de pasos
- entrenamientos registrados por otros dispositivos

Y **escribe** en Salud tus entrenamientos, para que aparezcan en tu Apple Watch
y en otras apps que leen Salud.

**Uso de los datos de HealthKit:**

- Se usan **únicamente** para mostrarte tus métricas y guardar tu actividad.
- **No** se venden ni se ceden a terceros.
- **No** se usan para publicidad ni para perfilado comercial.
- **No** se comparten con anunciantes, brókers de datos ni corredores de seguros.
- El tratamiento de datos de HealthKit cumple los requisitos de Apple y de la
  Ley Orgánica 3/2018 (LOPDGDD) y el RGPD.

Puedes revocar el acceso en cualquier momento desde **Ajustes → Salud → Acceso
a datos y dispositivos → NoRepForge**.

### 2.5 Fotos y vídeos

Si añades fotos o vídeos a una actividad, se suben a nuestro servidor y quedan
asociadas a esa actividad según su visibilidad (pública o privada).

### 2.6 Integraciones opcionales

- **Spotify / SoundCloud / YouTube:** solo si conectas tu cuenta. No
  almacenamos tu contraseña de esos servicios; usamos los mecanismos de
  autorización que ellos proporcionan.
- **MyWhoosh, Garmin:** únicamente si usas esas funciones.

---

## 3. Base legal del tratamiento

| Tratamiento | Base legal |
| :--- | :--- |
| Cuenta y actividad | Ejecución de un contrato (art. 6.1.b RGPD) |
| Datos de salud | **Consentimiento explícito** (art. 9.2.a RGPD) |
| Ubicación | Consentimiento (permiso del sistema operativo) |
| Comunicaciones del servicio | Interés legítimo (art. 6.1.f RGPD) |

---

## 4. Con quién compartimos datos

- **Proveedor de alojamiento:** Render (servidores en la UE).
- **Base de datos:** Supabase (PostgreSQL alojado en la UE, región Fráncfort/Zúrich).
- **Otros atletas:** solo la información que decidas publicar en actividades
  marcadas como públicas.

**No vendemos tus datos personales a nadie.**

---

## 5. Cuánto tiempo los conservamos

- Cuenta y actividades: mientras tu cuenta esté activa.
- Si eliminas tu cuenta: los datos se borran en un plazo máximo de **30 días**.
- Copias de seguridad: máximo **30 días** adicionales.

---

## 6. Tus derechos

Puedes ejercer en cualquier momento:

- **Acceso:** consultar qué datos tenemos.
- **Rectificación:** corregir datos inexactos.
- **Supresión:** borrar tu cuenta y tus datos («derecho al olvido»).
- **Portabilidad:** exportar tus datos (la app permite exportar GPX).
- **Limitación y oposición** al tratamiento.
- **Retirar el consentimiento** de HealthKit desde los ajustes de iOS.

Para ejercerlos, escribe a **edugonzalezblanco@gmail.com**. También puedes
reclamar ante la **Agencia Española de Protección de Datos**
(<https://www.aepd.es>).

---

## 7. Seguridad

- Contraseñas con hash BCrypt (factor 12).
- Comunicaciones cifradas con HTTPS/TLS.
- Tokens JWT con caducidad.
- Acceso a la base de datos restringido y cifrado en tránsito.
- Rate limiting en el inicio de sesión.

Ningún sistema es 100 % infalible, pero aplicamos medidas razonables y
proporcionadas al riesgo.

---

## 8. Menores

NoRepForge no está dirigida a menores de **16 años**. No recogemos
conscientemente datos de menores. Si detectamos una cuenta de un menor,
la eliminaremos.

---

## 9. Cambios en esta política

Si modificamos esta política, actualizaremos la fecha del encabezado y, si el
cambio es relevante, te avisaremos dentro de la app.

---

## 10. Contacto

**edugonzalezblanco@gmail.com**
