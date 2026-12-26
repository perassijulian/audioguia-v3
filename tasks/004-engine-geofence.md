---
id: "004"
title: "Motor: detección de llegada"
status: review
depends_on: ["001"]
---

## Contexto

Fase 1. Primera mitad del motor: decide si la persona está dentro de un punto. Aplica el filtro de precisión (50 m) y la regla de 2 lecturas seguidas. TypeScript puro.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 004: Motor, detección de llegada".

## Criterios de aceptación

- `updateGeofence` y `confirmedInside` cumplen las reglas del plan.
- Precisión de 50 m se acepta; 50,01 m se ignora sin cortar la racha.
- Coordenadas no finitas no rompen nada.
- Un salto de GPS (adentro, afuera, adentro) no confirma la llegada.
- No importa React, DOM, Leaflet ni Node.

## Cómo verificar

- `pnpm exec vitest run lib/tour-engine/geofence.test.ts`: pasan los 12 casos y los 2 de inmutabilidad.

## Evidencia


**Test en rojo**, antes de crear `geofence.ts` y `types.ts` (`pnpm exec vitest run lib/tour-engine/geofence.test.ts`). Falló el archivo entero, no se vio cada caso por separado:

```
 FAIL  lib/tour-engine/geofence.test.ts [ lib/tour-engine/geofence.test.ts ]
Error: Cannot find module './geofence' imported from .../lib/tour-engine/geofence.test.ts
 Test Files  1 failed (1)
      Tests  no tests
```

**Corrida final**, posterior a la última edición, mismo comando:

```
 Test Files  1 passed (1)
      Tests  19 passed (19)
   Start at  15:08:28
```

Sin imports de React, Next, Leaflet ni Node en `lib/tour-engine` y `lib/geo`: `grep` sin resultados.

**Desvíos del plan:** 19 tests en lugar de 14. Los 5 de más cubren lo que encontró la revisión. Código e interfaces, sin desvíos.

**Revisión:** limpia después de 1 ronda de arreglos. Cuatro hallazgos, todos huecos de los tests y ninguno del código. Cada test nuevo se vio fallar con su mutación:

| Hueco | Mutación que sobrevivía |
|---|---|
| Tres o más lecturas seguidas adentro | `>=` por `===` en `confirmedInside` |
| Radio propio de cada punto | `<= 35` fijo |
| `lastFix` es la última lectura válida | `state.lastFix ?? fix` |
| `lng` no finita con `lat` válida | sin el chequeo de `lng` |

Descartados: ninguno. Abiertos: ninguno.

**Sin verificar al cerrar la tarea:** typecheck, lint y build, que corren en CI. Una precisión negativa se acepta, porque el plan solo descarta valores no finitos o mayores a 50; la API de geolocalización no debería darla.
