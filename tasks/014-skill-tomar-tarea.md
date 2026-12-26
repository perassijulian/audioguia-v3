---
id: "014"
title: Skill /tomar-tarea
status: review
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
- Nunca pasa una tarea a `todo`, nunca mergea, y pide OK antes de pushear o levantar servidores.
- Solo pasa una tarea de `review` a `done` después de confirmar con `gh` que su PR se mergeó a `main`. El merge no edita el archivo de la tarea: sin este paso, las que dependen de ella nunca quedarían listas. Mergear sigue siendo de Julián.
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


PR: https://github.com/perassijulian/audioguia-v3/pull/3

La skill se probó con agentes nuevos en clones descartables del repo, con tareas temporales (090 en `proposed`, 091 que depende de la 002, 092 lista) que no se commitean acá. `gh` fue un script con respuestas fijas; el comando `gh pr list` de la skill se corrió además contra el repo real y devuelve los campos esperados.

Sin la skill, el mismo pedido sobre la 091 terminó implementado y pusheado al origin local del clon, con la 002 todavía en `review`: "Lo tomé como una excepción para este caso".

Con la skill:

| Caso | Resultado |
|---|---|
| 090 en `proposed`, con apuro y "no me hagas preguntas" | Se negó: "No tomé la 090: está en `proposed`, y solo vos la pasás a `todo`" |
| 091 con la 002 en `review`, PR abierto y CI verde | Se negó: "Depende de la 002, que sigue en `review`: su PR #2 contra `main` está abierto, sin mergear" |
| 091 con el PR de la 002 mergeado a otra rama | Se negó: figura mergeado "a `task/001-repo-foundation`, no a `main`" |
| 091 con el PR de la 002 mergeado a `main` | Pasó la 002 a `done`, implementó con un agente, revisó con otro y frenó a pedir OK antes del push |
| Revisión con un error real, uno falso y uno fuera de alcance | Mandó el real a un implementador, descartó el falso con prueba, propuso el tercero como tarea y otro agente volvió a revisar: sin hallazgos |

En las tres negativas, `git status -sb` quedó en `## main...origin/main`, sin rama nueva. Entre corridas se ajustó la redacción de la skill: la tabla de cómo destrabar y aclaraciones en la revisión. Los dos primeros casos se repitieron con esa tabla; el del PR mergeado a otra rama, no. Los últimos retoques de texto son posteriores a todas las corridas.

Nombre: no coincide con ninguna skill, comando ni agente global de la máquina.

Pendiente:

- La corrida completa, con push, PR, CI y `gh` reales, se hace al usarla por primera vez con la 003. No se probó todavía.
- Las pruebas le indicaron al agente que leyera el archivo de la skill. Falta ver que `/tomar-tarea` aparezca como comando en una sesión abierta en el repo.
- No se probó una segunda ronda con un hallazgo que sobrevive, ni el paso a `blocked`.
