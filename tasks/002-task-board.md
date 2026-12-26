---
id: "002"
title: Tablero de tareas
status: review
depends_on: ["001"]
---

## Contexto

Fase 1. El diseño pide un script que liste el tablero desde los archivos de `tasks/`, sin índice a mano. También valida el formato para que una tarea mal escrita no pase.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 002: Tablero de tareas".

## Criterios de aceptación

- `pnpm tasks` imprime las tareas agrupadas por estado.
- `pnpm tasks --ready` lista las `todo` con todas sus dependencias en `done`.
- `pnpm tasks --check` falla si hay ids repetidos, estados inválidos, un id que no coincide con el nombre del archivo, dependencias inexistentes o ciclos.
- CI corre `pnpm tasks --check`.

## Cómo verificar

- `pnpm exec vitest run lib/tasks/board.test.ts`: pasan los 17 casos.
- `pnpm tasks --check` sale con código 0 sobre las tareas reales.

## Evidencia


PR: https://github.com/perassijulian/audioguia-v3/pull/2

Test en rojo, antes de escribir `board.ts`:

```
 FAIL  lib/tasks/board.test.ts [ lib/tasks/board.test.ts ]
Error: Cannot find module './board' imported from lib/tasks/board.test.ts
```

`scripts/tasks.test.ts` prueba el comando real sobre una carpeta temporal. Sin `scripts/tasks.ts` fallaron sus 6 tests.

Corridas finales:

```
$ pnpm exec vitest run lib/tasks/board.test.ts
 Test Files  1 passed (1)
      Tests  17 passed (17)

$ pnpm exec vitest run scripts/tasks.test.ts
 Test Files  1 passed (1)
      Tests  6 passed (6)

$ pnpm tasks --check
23 tasks, no problems
(código de salida 0)
```

Siete de esos casos se agregaron después de una revisión y ya pasaban con el código existente. Para ver que pueden fallar, se alteró `board.ts` y se lo restauró sin cambios: al contar como `done` una dependencia en cada uno de los otros cinco estados, y al sacar el orden por id de `readyTasks` y de `formatBoard`, falló cada vez el test correspondiente.

CI corre `pnpm tasks --check` después de los tests. El resultado está en el PR.

Agregado al plan: si algún archivo está mal escrito, `pnpm tasks` y `pnpm tasks --ready` también salen con código 1, para no elegir una tarea desde un tablero roto.
