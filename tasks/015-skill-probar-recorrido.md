---
id: "015"
title: Skill /probar-recorrido
status: done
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


**Cómo quedó:**

- La skill: `SKILL.md`, los casos con acción, PASS y FAIL en `casos.md`, y la base de la guía de `--calle` en `calle.md`. La guía se entrega en el chat; al repo van las notas, después de caminar.
- La caminata: `e2e/tourist.ts`, con `playwright.tourist.config.ts`. Reusa `e2e/walk.ts`, que ahora acepta cualquier recorrido. Los puntos, radios y audios salen de `content/`. La CI de cada PR no la corre.
- `.github/workflows/probar-recorrido.yml`: se lanza a mano con el slug y una rama, compila como preview y sube las capturas y un registro por 3 días. Cada caso corre dos veces en Chromium y dos en WebKit.
- La captura de un hallazgo se copia a `docs/findings/`, porque el artefacto se borra. Dentro de `tasks/`, una carpeta rompería la búsqueda del id libre de `/tomar-tarea`.

**Desvío:** la tarea decía levantar un servidor con OK o usar un preview de Vercel. Corre en GitHub Actions: en la máquina no se bajan navegadores, y los previews piden login.

**Primera corrida**, sobre `dev-test` sin defectos, en una rama descartable con un disparador temporal: 256 capturas, 36 registros, ningún `NO PASÓ`, 4,5 minutos en total.

```
Running 36 tests using 3 workers
  36 passed (3.4m)
```

**Defecto plantado**, corrida 52016261322: un agente sin contexto siguió la skill y no supo qué se había roto. El defecto hacía que el encabezado nombrara el punto pendiente en vez del que sonaba.

- La corrida no lo marcó: el registro salía bien y se veía solo en las capturas.
- Lo encontró en 4-otro-sonando y 5-pausa, en los dos navegadores y las dos vueltas, sin hallazgos falsos.
- Escribió una tarea `proposed`, "El encabezado nombra el punto que suena aunque haya otro pendiente", con pasos, esperado, obtenido y captura. `pnpm tasks --check`: 35 tareas, sin problemas. No se subió: el defecto era a propósito.

**Revisión adversarial y dudas de ese agente**, corregidas después de esas corridas:

- Ninguna captura mostraba a la persona en el mapa. Ahora camina entre dos puntos, y al final acerca el mapa: en un recorrido largo, los marcadores la taparían.
- `se detiene` y `vuelve a sonar` daban PASÓ aunque los botones no hicieran nada, porque el navegador pausa antes de terminar y el corte del audio lo reinicia. Ahora no puede haber un corte ni un final después del toque. Comprobado con los cuatro registros reales de 5-pausa (dan que sí) y con los de 4-otro-sonando, donde nadie pausó (dan que no; el criterio anterior daba que sí para la pausa).
- La búsqueda de duplicados no miraba `main`.
- Un audio que no suena ya no hace esperar su final, y el límite total subió a 40 minutos para que una falla amplia en 10 puntos entre.

**Comprobado en la máquina:** la validación del slug acepta `dev-test` y rechaza `a;b`, `$(id)`, `../x`, uno inexistente y uno con salto de línea.

**Límites conocidos:**

- No prueba el desbloqueo del audio: sacar una captura cuenta como un toque de la persona. Lo cubren la 013, en parte, y la guía de `--calle`.
- De cada audio suenan los primeros 6 segundos y los últimos 4: la prueba salta el medio.
- El play bloqueado es simulado: la prueba rechaza `play()` fuera de un toque.
- Dos puntos del mismo recorrido con el mismo título cortan 2-gps-negado, que busca el botón `Escuchar` por título.

**Segunda corrida**, 52017736540, sobre `dev-test` sin defectos y con las correcciones (commit `8682ca1`): 36 de 36 en 3,5 minutos, 260 capturas, ningún `NO PASÓ`. `se detiene` y `vuelve a sonar` dan PASÓ en las cuatro vueltas de 5-pausa. La persona se ve separada de los marcadores en `entre-puntos` y `cerca-en-el-mapa`, en los dos navegadores. La CI de ese commit, 52017735770, verde.

**Segunda revisión:** en un recorrido de más de 1,5 km, dos `Acercar` no alcanzaban. El mapa abriría en zoom 13 y quedaría en 15, a 2,75 m por píxel: con los dos primeros puntos a 100 m, la persona quedaría a 18 px de cada marcador, tapada en parte, y daría un FAIL falso. Ahora son tres, hasta 16. El mapa nunca abre a más de 16, tampoco con un solo punto, y su máximo es 19: los tres toques encuentran el botón habilitado. Desde unos 3 km abre más lejos, y podría volver a pasar.

**Tercera corrida**, 52018612558, sobre `dev-test` con el tercer `Acercar` (commit `8064e9d`): 36 de 36 en 3,5 minutos, 260 capturas, ningún `NO PASÓ`. La persona se ve en `cerca-en-el-mapa` en los dos navegadores. La CI de ese commit, 52018613553, verde.

**Lanzada con `gh workflow run` desde `main`**, 52019625575, después del merge: 36 de 36 en 3,5 minutos, 260 capturas, ningún `NO PASÓ`.

**Sin verificar:** un recorrido con audios reales.
