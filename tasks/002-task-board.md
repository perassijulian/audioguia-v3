---
id: "002"
title: Tablero de tareas
status: proposed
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

- `pnpm exec vitest run lib/tasks/board.test.ts`: pasan los 10 casos.
- `pnpm tasks --check` sale con código 0 sobre las tareas reales.

## Evidencia

