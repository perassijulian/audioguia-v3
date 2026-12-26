---
id: "015"
title: Skill /probar-recorrido
status: proposed
depends_on: ["013", "014"]
---

## Contexto

Fase 3. `/probar-recorrido <slug>` recorre la app como un turista con GPS simulado, mira capturas y prueba casos raros. Cada hallazgo reproducible termina en una tarea `proposed`.

Se detalla al empezar la fase. Vive en `.claude/skills/probar-recorrido/`. Se apoya en la infraestructura de Playwright de 013. Antes de levantar un servidor pide OK, o trabaja contra un preview de Vercel.

## Criterios de aceptación

- Camina el recorrido completo en ancho de teléfono y guarda capturas de cada pantalla.
- Prueba al menos: GPS negado, play bloqueado, llegar con otro audio sonando, pausa, recarga a mitad de camino, sin conexión, puntos salteados, orden inverso.
- Cada hallazgo reproducible se escribe como `tasks/NNN-<slug>.md` en `proposed`, con pasos para reproducir, resultado esperado, resultado obtenido y captura.
- No crea tareas duplicadas de una que ya existe.
- Lo que no puede reproducir dos veces lo informa, pero no lo convierte en tarea.
- No cambia código de la app.
- Escribe los casos antes de probar, con acción, PASS y FAIL, incluido lo que no debe pasar. No cambia los casos durante la corrida.
- Con `--calle` no prueba nada: escribe la guía corta para la caminata de Julián (casos, qué anotar, qué captura sacar).

## Cómo verificar

- Correrla sobre `dev-test` con un defecto plantado a propósito en una rama: aparece una tarea `proposed` que lo describe.
- `pnpm tasks --check` pasa después de correrla.

## Evidencia

