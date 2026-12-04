# IA en FitTrack (gratuita)

La app incluye un motor de IA **sin coste y sin API key** que funciona offline.

## Cómo funciona

`AiService` combina dos capas:

1. **Heurísticas locales** (siempre activas, sin red):
   - **Coach**: analiza tus últimas 4 semanas de actividades → volumen semanal,
     comparación con la semana anterior, constancia (% de días activos),
     deporte dominante y recomendaciones (riesgo de sobrecarga, falta de fuerza…).
   - **Parser de rutinas**: extrae ejercicios de texto libre.
   - **Plantillas de vídeo**: infiere un entrenamiento según el título del vídeo.

2. **LLM opcional** (si configuras un modelo local): se activa con
   `AI_ENABLED=true` y `AI_BASE_URL`.

## Parser de rutinas

Reconoce estos formatos (combinables, en cualquier orden):

```
- 4x10 sentadillas 80kg
- 3 series de 12 flexiones
- Press banca 4x8 70 kg
- 3x15 abdominales
- Dominadas 4x6
Sentadilla: 4 series x 10
```

Salida: nombre, series, repeticiones, peso y **grupo muscular inferido**
(LEGS, CHEST, BACK, SHOULDERS, ARMS, CORE, FULL_BODY).

## Plantillas desde vídeo

Sin transcripción (requiere API de pago), se infiere la plantilla por palabras
clave del título:

| Palabras clave | Plantilla |
|---|---|
| hiit, cardio, burpee, tabata, circuito | Burpees, Mountain climbers, Jumping jacks, Plancha |
| fuerza, pesas, gym, crossfit, hipertrofia | Sentadilla, Press banca, Peso muerto, Remo |
| yoga, estiramiento, movilidad, pilates | Saludo al sol, Isquiotibiales, Cadera, Postura del niño |
| (otros) | Trote, Series 400 m, Estiramientos |

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/ai/status` | Proveedor activo (`local-heuristics` o `llm:…`) |
| GET | `/ai/coach` | Insight personalizado del entrenador |
| POST | `/ai/parse-workout` | Previsualiza ejercicios sin guardar |
| POST | `/ai/import-workout` | Parsea y guarda el entrenamiento |

## Activar un LLM local (opcional)

Con [Ollama](https://ollama.com) (gratuito, local):

```bash
ollama pull llama3.2
ollama serve     # http://localhost:11434
```

Y arranca el backend con:

```bash
AI_ENABLED=true AI_BASE_URL=http://localhost:11434 ./mvnw spring-boot:run
```

> Alternativas gratuitas en la nube (Groq, Together) se pueden añadir
> implementando un adaptador que apunte a su endpoint compatible con OpenAI.

## Privacidad

Con la configuración por defecto **ningún dato sale del servidor**: todo el
análisis es local. Solo si activas un LLM remoto se envían los datos a ese
proveedor.
