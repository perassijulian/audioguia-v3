---
id: "001"
title: Base del repo
status: proposed
depends_on: []
---

## Contexto

Fase 1. Deja el repo listo para trabajar: Next.js, Vitest, CI y las reglas del proyecto para agentes. Evita los errores de v2 con dependencias sin usar.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 001: Base del repo".

Necesita de Julián: crear el repo en GitHub y dar OK al primer push.

## Criterios de aceptación

- Scaffold de Next.js 16 con TypeScript, Tailwind, ESLint y App Router, sin Cache Components.
- `pnpm test` corre `vitest run`, sin modo watch.
- `git config user.email` en este repo devuelve el noreply de GitHub. Se configura solo en el repo.
- No cambió ningún archivo fuera del repo.
- `lib/geo/distance.ts` exporta `distanceM` con sus 3 tests en verde.
- CI corre typecheck, lint, tests y build en cada PR.
- `CLAUDE.md` tiene las reglas del proyecto.
- `package.json` solo tiene las dependencias del scaffold más `vitest` y `tsx`.

## Cómo verificar

- `pnpm exec vitest run lib/geo/distance.test.ts`: 3 tests pasan.
- El run de CI del PR está en verde.
- Leer `package.json` y confirmar que no hay dependencias de más.

## Evidencia

