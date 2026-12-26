---
id: "023"
title: Skill /planificar-fase
status: proposed
depends_on: ["002"]
---

## Contexto

El plan solo detalla la fase 1. `/planificar-fase <n>` detalla la siguiente cuando le toca, con lo aprendido hasta ahí. Conviene tenerla antes de empezar la fase 2. Vive en `.claude/skills/planificar-fase/`.

## Criterios de aceptación

- Un subagente planifica, para no cargar la conversación principal. Lee diseño, plan, tareas de la fase, código actual y notas de `docs/field-tests/`.
- Termina en `BLOCKED`, con preguntas, opciones y recomendación, o en `PLAN READY`. Las preguntas las responde Julián, nunca el orquestador.
- Cada ruta y cada tipo que cita existe en el código o está marcado como nuevo. Incluye un árbol de archivos nuevos y modificados.
- Escribe el detalle en `docs/superpowers/plans/` y enlaza las tareas de la fase. Si faltan tareas, las crea en `proposed`.
- No implementa, no cambia tareas a `todo` y termina pidiendo aprobación.
- El nombre no coincide con ninguna skill o comando global, y no depende de rutas ni skills de otros proyectos.

## Cómo verificar

- Correrla para la fase 2: el plan cubre 009 a 012 y `pnpm tasks --check` pasa.
- Plantar una contradicción entre una tarea y el diseño: devuelve `BLOCKED`, no elige sola.

## Evidencia
