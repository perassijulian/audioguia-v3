---
id: "014"
title: Skill /tomar-tarea
status: proposed
depends_on: ["002"]
---

## Contexto

Se hace justo después de 002, para que el resto de la fase 1 ya use este flujo. `/tomar-tarea [id]` toma una tarea `todo` sin dependencias pendientes, la implementa en una rama, corre las pruebas, anota evidencia y la deja en `review`. La IA no promueve tareas: eso evita que el agente se invente trabajo sin fin.

Se detalla al empezar. Vive en `.claude/skills/tomar-tarea/`. Usa `pnpm tasks --ready`.

## Criterios de aceptación

- Sin id, toma la primera de `pnpm tasks --ready`. Con id, solo si esa tarea está lista.
- Se niega si la tarea no está en `todo` o tiene dependencias sin `done`, y dice por qué.
- Trabaja en una rama `task/NNN-slug`, pasa la tarea a `doing` al empezar y a `review` al terminar.
- Corre los tests de la tarea y pega la salida en "Evidencia".
- Nunca pasa una tarea a `todo` ni a `done`, nunca mergea, y pide OK antes de pushear o levantar servidores.
- Si se traba o la realidad contradice el plan, deja la tarea en `blocked` con el motivo. No improvisa.
- Quien implementa informa, con salida real: test en rojo, corrida final posterior a la última edición, desvíos del plan.
- Un agente nuevo revisa el diff en solo lectura, sin recibir la defensa de quien implementó. Cada hallazgo cita archivo, línea y escenario de falla.
- Se comprueba cada hallazgo antes de arreglarlo. Máximo 2 rondas; lo que quede abierto se informa a Julián.
- Los cambios fuera del alcance de la tarea se proponen como tarea nueva.
- El nombre no coincide con ninguna skill o comando global, y no depende de rutas ni skills de otros proyectos.
- Respeta las reglas de `CLAUDE.md`: sin watchers, sin typecheck ni lint locales.

## Cómo verificar

- Invocarla sobre una tarea `proposed`: se niega.
- Invocarla sobre una `todo` con una dependencia en `review`: se niega.
- Invocarla sobre una `todo` lista: termina en `review` con evidencia y un PR abierto.

## Evidencia

