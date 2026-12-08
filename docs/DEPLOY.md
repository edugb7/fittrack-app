# Despliegue

La web de FitTrack vive en Render como **static site**. El despliegue lo dispara
GitHub Actions por API, no el auto-deploy de Render, para que solo llegue a
producción un commit que haya pasado tests.

## Flujo

```
push a main
   └─ Security (build + E2E + gitleaks)   → si falla, se detiene aquí
        └─ Deploy (workflow_run)          → POST /v1/services/{id}/deploys
             └─ espera estado "live"      → 10 min máximo
```

Un push roto nunca despliega: el job `Deploy` solo se ejecuta cuando el
workflow `Security` termina en `success`.

## Configuración (una vez)

### 1. API key de Render

1. Render → **Account Settings → API Keys → Create API Key**.
2. Copia el valor (`rnd_...`). No se puede volver a ver.

### 2. Service ID

En la URL del servicio en el dashboard:

```
https://dashboard.render.com/static/srv-dcbrk3tg1s2s73ahau10
                                  └────────┬──────────┘
                                     esto es el ID
```

### 3. Secretos del repositorio

GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secreto | Valor |
|---|---|
| `RENDER_API_KEY` | la key del paso 1 |
| `RENDER_SERVICE_ID` | `srv-...` del paso 2 |

Sin ambos, el job falla en el primer paso con un mensaje explícito.

## Uso manual

Actions → **Deploy** → **Run workflow**. Despliega el HEAD actual de `main` sin
esperar a un push. Útil para re-desplegar tras cambiar variables de entorno en
Render.

## Comprobar qué versión está sirviendo

```bash
curl -s https://fittrack-app-1178.onrender.com/ | grep -o 'AppEntry-[a-f0-9]*'
```

Compara ese hash con el del build local (`npm run build:web && ls dist/_expo/static/js/web/`).
Si difieren, el despliegue no ha llegado.

> Render cachea 5 minutos (`s-maxage=300`) vía Cloudflare: usa `Ctrl+Shift+R`
> o espera ese margen antes de concluir que el deploy falló.

## Por qué no se usa el auto-deploy de Render

El servicio se creó a mano en el dashboard, así que no lo gestiona el
`render.yaml` del repo. Eso deja sin aplicar las cabeceras de seguridad
(CSP, `X-Frame-Options`, `Permissions-Policy`) y la caché inmutable definidas
allí. Dos opciones:

1. **Renombrar el servicio** en Render a `fittrack-web` para que el Blueprint lo
   adopte (cambia la URL).
2. Mantener el servicio actual y aceptar que las cabeceras no se aplican.

Mientras no se decida, el despliegue por API funciona igual en ambos casos.
