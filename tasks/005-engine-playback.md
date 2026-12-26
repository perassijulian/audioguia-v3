---
id: "005"
title: "Motor: reglas de reproducción"
status: review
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


**Test en rojo**, antes de crear `engine.ts` e `index.ts` (`pnpm exec vitest run lib/tour-engine/engine.test.ts`). Falló el archivo entero:

```
 FAIL  lib/tour-engine/engine.test.ts [ lib/tour-engine/engine.test.ts ]
Error: Cannot find module './engine' imported from .../lib/tour-engine/engine.test.ts
 Test Files  1 failed (1)
      Tests  no tests
```

Como ese rojo no prueba cada caso, el implementador rompió `engine.ts` a propósito de 37 formas, de a una: en todas falló al menos un test.

**Corrida final**, posterior a la última edición (`pnpm exec vitest run lib/tour-engine`):

```
 Test Files  2 passed (2)
      Tests  80 passed (80)
   Start at  15:18:14
```

Son 61 en `engine.test.ts`, con los 27 casos del plan, y 19 en `geofence.test.ts`. El `grep` de imports no devuelve nada.

**Desvíos del plan.** El plan todavía describe las reglas anteriores; actualizarlo quedó en la 028.

- `user-pause` emite `pause` también cuando el audio está en `paused`. El plan solo lo pedía en `requested` y `playing`.
- `user-play` limpia `pendingId` si coincide con el punto reproducido. El plan no lo mencionaba.
- El `grep` de "Cómo verificar" buscaba comillas simples y el repo usa dobles, así que no podía fallar. Se corrigió en esta tarea; el del plan sigue igual.

**Revisión:** limpia después de 1 ronda de arreglos.

| Hallazgo | Resultado |
|---|---|
| Pausar justo después de retomar no pausaba: el audio sonaba con la pausa puesta | Arreglado, con test |
| Un punto pendiente reproducido a mano quedaba pendiente mientras sonaba | Arreglado, con test |
| El `grep` de verificación no podía fallar | Arreglado |
| Retomar desde los auriculares o la pantalla de bloqueo no vuelve a habilitar los disparos | Sale de una regla del plan: propuesto en la 028 |
| Una pausa del sistema mientras carga deja "Seguir" sin efecto | Sale de una regla del plan: propuesto en la 028 |

Descartados: ninguno. Los dos últimos siguen pasando en el código hasta que se resuelva la 028.

**Sin verificar al cerrar la tarea:** typecheck, lint y build, que corren en CI, y el comportamiento con un elemento de audio real, que llega con la 006 y la 007.
