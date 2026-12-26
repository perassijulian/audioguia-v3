---
id: "004"
title: "Motor: detección de llegada"
status: proposed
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

