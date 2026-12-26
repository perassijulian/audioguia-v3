---
id: "015"
title: Skill /probar-recorrido
status: doing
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


**En curso.** Faltan las corridas en GitHub Actions: nada de esto corrió todavía en un navegador.

**Cómo quedó:**

- La skill: `SKILL.md`, los casos con acción, PASS y FAIL en `casos.md`, y la base de la guía de `--calle` en `calle.md`.
- La caminata: `e2e/tourist.ts`, con `playwright.tourist.config.ts`. Reusa `e2e/walk.ts`, que ahora acepta cualquier recorrido. Los puntos, radios y audios salen de `content/`. La CI de cada PR no la corre.
- `.github/workflows/probar-recorrido.yml`: se lanza a mano con el slug y una rama, compila como preview y sube las capturas y un registro por 3 días. Cada caso corre dos veces en Chromium y dos en WebKit.
- La captura de un hallazgo se copia a `docs/findings/`, porque el artefacto se borra. Dentro de `tasks/`, una carpeta rompería la búsqueda del id libre de `/tomar-tarea`.

**Desvío:** la tarea decía levantar un servidor con OK o usar un preview de Vercel. Corre en GitHub Actions: en la máquina no se bajan navegadores, y los previews piden login.

**Comprobado en la máquina:**

- `playwright test --config playwright.tourist.config.ts --list`, con `TOUR_SLUG=dev-test`: `Total: 36 tests in 1 file`. Con la configuración de CI siguen siendo 10, todos de `simulated-walk.spec.ts`.
- La validación del slug del workflow acepta `dev-test` y rechaza `a;b`, `$(id)`, `../x`, uno inexistente y uno con salto de línea.

**Límites conocidos:**

- No prueba el desbloqueo del audio: sacar una captura cuenta como un toque de la persona. Lo cubren la 013, en parte, y la guía de `--calle`.
- De cada audio suenan los primeros 6 segundos y los últimos 4: la prueba salta el medio.
- El play bloqueado es simulado: la prueba rechaza `play()` fuera de un toque.

**Falta:** la corrida sobre `dev-test` sin defecto, la del defecto plantado hasta su tarea `proposed`, y typecheck y lint en CI.
