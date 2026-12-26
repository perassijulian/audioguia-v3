---
id: "003"
title: Esquema de contenido y recorrido de prueba
status: proposed
depends_on: ["001"]
---

## Contexto

Fase 1. Define el formato de `content/tours/<slug>/`, lo valida y agrega `dev-test`, un recorrido borrador de 3 puntos con tonos generados por script. En v2 el contenido estaba escrito dentro de `page.tsx` y las duraciones declaradas no coincidían con el audio.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 003: Esquema de contenido y recorrido de prueba".

Las coordenadas de `dev-test` son provisorias. Julián las reemplaza en la tarea 008.

## Criterios de aceptación

- `loadTour`, `validateTour`, `showDrafts` y `listVisibleTours` existen con las firmas del plan.
- Un borrador puede estar incompleto. Radios superpuestos, ids repetidos, coordenadas fuera de rango y audios faltantes son errores.
- Un recorrido `published` falla con `published tours are not supported until task 016`.
- `pnpm content:validate` corre antes del build y en CI.
- `dev-test` valida sin problemas. Sus WAV salen de `pnpm content:test-tones` y `durationS` se calcula del archivo.
- Los borradores no se listan cuando `VERCEL_ENV` es `production`.

## Cómo verificar

- `pnpm exec vitest run lib/content`: todo pasa.
- `pnpm content:validate`: código 0.
- Abrir un WAV de `public/audio/dev-test/` y contar los pitidos por grupo.

## Evidencia

