---
id: "005"
title: "Motor: reglas de reproducción"
status: doing
depends_on: ["004"]
---

## Contexto

Fase 1. Segunda mitad del motor: un reductor `step(state, event)` que devuelve estado y acciones. Corrige errores de v2: solo el punto actual podía dispararse y el estado "sonando" se marcaba aunque `play()` fallara.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 005: Motor, reglas de reproducción".

Interpretaciones del diseño que aplica (ver "Interpretaciones del diseño que tomé" en el plan): un punto pendiente que se pierde puede dispararse en una visita posterior, y escuchar a mano cuenta como disparado.

## Criterios de aceptación

- Cada punto se dispara solo una vez.
- Si ya suena un audio, el punto nuevo queda pendiente y suena al terminar solo si la persona sigue adentro.
- Una pausa manual frena los disparos hasta retomar.
- Cualquier punto se reproduce a mano, en cualquier orden, sin GPS.
- `isPlaying` solo es verdadero después del evento `audio-playing`.
- Un audio fallido o bloqueado no impide el punto siguiente.
- `step` no muta el estado ni lanza.

## Cómo verificar

- `pnpm exec vitest run lib/tour-engine`: pasan los 27 casos de `engine.test.ts` y los de `geofence.test.ts`.
- `grep -rnE "from ['\"](react|next|leaflet|node:)" lib/tour-engine lib/geo` no devuelve nada.

## Evidencia

