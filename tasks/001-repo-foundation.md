---
id: "001"
title: Base del repo
status: review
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


PR: https://github.com/perassijulian/audioguia-v3/pull/1

Test en rojo, antes de escribir `distance.ts`:

```
 FAIL  lib/geo/distance.test.ts [ lib/geo/distance.test.ts ]
Error: Cannot find module './distance' imported from lib/geo/distance.test.ts
```

Corrida final, `pnpm exec vitest run lib/geo/distance.test.ts`:

```
 Test Files  1 passed (1)
      Tests  3 passed (3)
```

CI (typecheck, lint, tests y build) en verde sobre el commit `647d136`: https://github.com/perassijulian/audioguia-v3/actions/runs/51981861424. Los commits siguientes de la rama solo tocan `.gitignore` y este archivo; su CI está en el PR.

Archivos fuera del repo: la configuración global de git no se modificó (su última modificación es del 2026-06-04 y el primer commit de este repo, del 2026-12-26); la identidad personal está solo en la configuración propia del repo. `pnpm` usó su store y su caché compartidos, como en cualquier instalación. No se revisó nada más fuera del repo.

`git config user.email` devuelve el noreply de GitHub. `package.json` tiene las dependencias del scaffold más `vitest` y `tsx`.

Diferencias con el plan:

- `typecheck` es `next typegen && tsc --noEmit`, porque el layout usa un tipo que Next genera.
- `@types/node` pasa de `^20` a `^24`, que es lo que pide Vitest 5.
- La config de Vitest es `vitest.config.mts`, para evitar un aviso de Vite.
- `create-next-app` 16.5.3 fija TypeScript 5 y ESLint 10. Se dejan esas versiones.
