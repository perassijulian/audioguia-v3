---
id: "013"
title: Caminata simulada con Playwright
status: review
depends_on: ["011", "012"]
---

## Contexto

Fase 3. Prueba de punta a punta en Chromium y WebKit: una ubicación simulada camina la ruta de `dev-test`, con una recarga sin conexión a mitad de camino. Corre en CI.

Se detalla al empezar la fase. Verificado en la documentación de Playwright 1.66: `context.setGeolocation({ latitude, longitude, accuracy })` con `accuracy` por defecto 0, `permissions: ['geolocation']`, `context.setOffline(true)`.

Sin verificar: la documentación dice que los service workers solo están soportados en navegadores Chromium, y que los permisos varían por navegador. La tarea empieza con una prueba corta: permiso de geolocalización en WebKit, y si el service worker corre y responde con `setOffline` en WebKit. Playwright WebKit tampoco es Safari de iOS: no reemplaza la caminata real.

## Criterios de aceptación

- Una prueba camina los 3 puntos y comprueba que cada audio llega a sonar (por eventos del elemento, no por texto en pantalla solamente).
- Incluye una lectura con precisión 80 m que no dispara y un salto de GPS que no dispara.
- Incluye llegar a un punto con otro sonando.
- A mitad de camino: sin conexión, recarga, continuar, y el punto siguiente suena.
- Pasa en Chromium y WebKit. Si la recarga sin conexión no se puede automatizar en WebKit, queda documentado con la evidencia de la prueba corta, corre solo en Chromium, y la prueba manual en iPhone se agrega a la tarea 022.
- `Empezar de nuevo` borra el progreso: con puntos escuchados, tocarlo, recargar sin escuchar nada y ver solo `Empezar`. Las pruebas buscan `Empezar` por nombre exacto, porque también existe `Empezar de nuevo`.
- CI la corre en cada PR. No se usa el modo UI ni watchers.

## Cómo verificar

- `pnpm exec playwright test` en CI: verde en los dos navegadores.
- Romper a propósito la regla de 2 lecturas en una rama y ver que la prueba falla.

## Evidencia

**Prueba corta** (Playwright 1.66.1, en CI sobre Linux, commit `66f211c`): 14 de 14, en 24 s. Ya no está en el repo.

| Comprobación | Chromium | WebKit |
|---|---|---|
| Geolocalización: hay permiso y cada lectura llega una sola vez, con su precisión | Sí | Sí |
| El audio llega a `playing` y el tiempo avanza, a mano y al llegar | Sí | Sí |
| El worker controla la página y `Descargar` termina | 42 archivos | 42 archivos |
| Recarga con `setOffline(true)`: responde el worker con la copia, y suena | Sí | Sí |
| Lo mismo con el servidor cortado de verdad | Sí | Sí |
| `context.route` alcanza las teselas con el worker en control | 8 de 8 | 4 de 8 |

- La recarga sin conexión se automatiza en los dos, aunque la documentación de Playwright diga que los service workers solo están soportados en Chromium. El WebKit de Playwright no es Safari de iOS: la prueba manual en iPhone quedó en la 022.
- La última fila fue un verde falso: `toEqual` da por iguales `[undefined]` y `[]`. En WebKit, las teselas que pasan por el worker se escapan de la intercepción y salieron a OpenStreetMap. Ahora no se intercepta: un proxy que no existe rechaza todo lo que no sea `localhost`, y cada prueba comprueba que ningún otro sitio respondió.
- "El navegador ya cuenta un toque antes de Empezar" era efecto de medirlo: `page.evaluate` emula un toque en los dos navegadores. Por eso la caminata se sigue por la consola, sin preguntarle nada a la página.

**En rojo**, en una rama descartable con `REQUIRED_CONSECUTIVE_FIXES = 1` y sin la llamada a `unlock()` en `Empezar` (y sin `pnpm test` en CI, que habría fallado antes). Fallan la caminata y el desbloqueo en los dos navegadores; las otras 4 pruebas siguen verdes:

```
1) [chromium] › walks the three points, with a reload without connection in the middle › a jump of the GPS starts nothing
2) [webkit] › walks the three points, with a reload without connection in the middle › a jump of the GPS starts nothing
    - Array []
    + Array [
    +   "01-uno",
    + ]
3) [chromium] › Empezar unlocks the audio that later sounds by itself
    Error: 01-uno fires playing
    Expected: > 0
    Received:   0
4) [webkit] › Empezar unlocks the audio that later sounds by itself
    -   "file": "silence",
    -   "isInsideClick": true,
    +   "file": "01-uno.997c4c7b.wav",
    +   "isInsideClick": false,
```

**Primera corrida verde** en CI (la final está al pie), commit `6b5d55e`, con typecheck, lint y Vitest también verdes:

```
Running 8 tests using 2 workers
  ✓  2 [chromium] › Empezar unlocks the audio that later sounds by itself (7.7s)
  ✓  3 [chromium] › Empezar de nuevo forgets the points already heard (1.6s)
  ✓  4 [chromium] › a saved copy of another version is replaced by the new one (788ms)
  ✓  1 [chromium] › walks the three points, with a reload without connection in the middle (24.3s)
  ✓  6 [webkit] › Empezar unlocks the audio that later sounds by itself (7.9s)
  ✓  7 [webkit] › Empezar de nuevo forgets the points already heard (2.2s)
  ✓  8 [webkit] › a saved copy of another version is replaced by the new one (1.3s)
  ✓  5 [webkit] › walks the three points, with a reload without connection in the middle (30.7s)
  8 passed (43.7s)
```

**Cómo quedó:**

- CI corre las pruebas en cada PR contra el build de preview, antes de que el de producción lo pise. Si fallan, sube informe, trazas y capturas.
- Que algo no se dispara se afirma recién cuando la app terminó de procesar la lectura: lo que haría con ella se informa antes que la lectura. No hay esperas fijas.
- "Suena" es `playing` del archivo de ese punto, con el tiempo avanzando.
- Chromium corre con `--autoplay-policy=user-gesture-required`: cada elemento de audio espera su propio toque. Sin el `unlock()` de `Empezar`, el punto no suena.

**Límites conocidos:**

- En WebKit no se prueba que el desbloqueo haga falta. Un audio nuevo se bloquea (`NotAllowedError`), pero el de la app sonó sin `unlock()` y con el toque vencido; no se averiguó por qué. Ahí solo se comprueba que `unlock()` corre dentro del toque. El desbloqueo en iOS queda para la prueba en iPhone de la 022.
- Las teselas nunca cargan en estas pruebas: el mapa se prueba sin fondo.
- Entre lecturas, el Chromium de Playwright informa un error de posición (código 2). Es del simulador, y la app sigue con la lectura siguiente.
- La copia de otra versión se arma cambiando la guardada, no publicando dos builds.

**Revisión adversarial:** sin bloqueantes. Tres huecos por los que un defecto habría quedado en verde, cerrados en `e2e/` sin tocar la app:

1. `Continuar` sin desbloqueo. Ahora, después de tocarlo, lo primero y único que se reproduce es el silencio, dentro del toque.
2. `Empezar de nuevo` que borra lo guardado pero arranca con los puntos escuchados. Ahora el punto uno no puede decir "Ya sonó". Que ese texto aparece cuando corresponde se comprueba en la caminata.
3. Sin conexión solo se miraba quién respondía la página. Ahora el audio del punto tres, en la caminata, y todos los archivos de `/_next/static/`, en una prueba aparte, tienen que venir del worker. En WebKit cada audio trae antes una respuesta vacía con estado 0, que se descarta.

**En rojo**, con la app rota en una rama descartable: `unlock()` solo sin puntos escuchados, `Empezar de nuevo` con los puntos ya escuchados y un worker que no responde los `.css`. Fallan 6 y pasan 2, igual en los dos navegadores:

```
Error: Continuar unlocks the audio inside the tap
Error: the walk starts with nothing heard
Error: the worker answers /_next/static/
  6 failed
  2 passed (54.3s)
```

**Falla de la prueba, no de la app** (commit `d41a1dd`, 7 de 8): en WebKit, tras una segunda recarga, 4 fuentes y un `.js` no figuraban como respondidos por el worker. La traza muestra que WebKit reusó respuestas que el worker le había dado 0,27 s antes:

- Los 5 están en `archivos.json` y se pidieron ya sin conexión.
- Traen solo los tres encabezados que pone el worker (`Accept-Ranges`, `Content-Length`, `Content-Type`), sin el `ETag` del servidor.
- Tardaron cerca de 1 ms; en la recarga anterior, 10 ms.

La comprobación no se aflojó: se hace en una página nueva, abierta ya sin conexión, que no recibió antes nada del worker. Incluye el código del mapa, que se carga después. La caminata y el cambio de versión siguen recargando, y ahí no se mira de dónde sale cada archivo de `/_next/static/`.

**El mapa que no cargaba en WebKit** (commit `7b99c28`: 9 de 10, y 45 de 50 repitiendo todo 5 veces; siempre la prueba nueva). Era un error de la prueba, no del uso sin conexión:

- El worker respondió con 200 el código y los estilos del mapa, completos. El error fue `Invalid LatLng object: (NaN, NaN)`, de Leaflet.
- La prueba tocaba `Empezar` sin fijar una ubicación. Con el permiso dado y ninguna ubicación, el WebKit de Playwright entrega una hecha de `NaN`: el panel de debug decía `Precisión: NaN m` cuando el mapa todavía estaba cargando, y la app muestra ahí `coords.accuracy` sin tocarlo. Chromium informa un error.
- Las demás pruebas fijan una ubicación. Ahora se fija en todas.

**Límite conocido:** el motor ignora una lectura con `NaN`, pero el mapa no, y queda en "No se pudo cargar el mapa" hasta recargar. No se vio en ningún navegador real. Queda propuesto en la tarea 034.

**Con un worker que no responde los `.css`**, en una rama descartable: `2 failed`, `8 passed (49.2s)`. Falla solo la prueba nueva, en cada navegador por un camino distinto:

- Chromium: `the worker answers /_next/static/`. Los dos `.css` salieron de una caché del servidor.
- WebKit falla un paso antes, en `.leaflet-container`: sin red no pudo pedir los estilos del mapa (`ChunkLoadError: Failed to load chunk /_next/static/chunks/3-xlz9gxkxdeq.css`) y el mapa no cargó. La rotura se detecta, pero esta corrida no llegó a la comprobación de quién responde.

**Corrida final** en CI, commit `d41fab0`, con typecheck, lint y Vitest también verdes:

```
Running 10 tests using 2 workers
  ✓   1 [chromium] › Empezar unlocks the audio that later sounds by itself (7.6s)
  ✓   3 [chromium] › Empezar de nuevo forgets the points already heard (1.6s)
  ✓   4 [chromium] › without connection, the worker answers every file of the page (1.1s)
  ✓   5 [chromium] › a saved copy of another version is replaced by the new one (922ms)
  ✓   2 [chromium] › walks the three points, with a reload without connection in the middle (24.0s)
  ✓   7 [webkit] › Empezar unlocks the audio that later sounds by itself (7.9s)
  ✓   8 [webkit] › Empezar de nuevo forgets the points already heard (2.1s)
  ✓   9 [webkit] › without connection, the worker answers every file of the page (1.4s)
  ✓  10 [webkit] › a saved copy of another version is replaced by the new one (1.3s)
  ✓   6 [webkit] › walks the three points, with a reload without connection in the middle (25.5s)
  10 passed (38.8s)
```

El mismo commit, con cada prueba repetida 5 veces: `50 passed (3.1m)`. En esas corridas, la página nueva de WebKit nunca reusó respuestas anteriores.

**Segunda revisión:** que responda el worker no prueba que salga de lo guardado, porque si no encuentra la copia pide el archivo y puede contestarle la caché del navegador. Ahora también se exige que la respuesta no traiga `ETag`: el servidor lo manda siempre y la copia nunca lo tiene.

- En verde, commit `4a1f71d`: `10 passed (38.9s)`.
- Con un worker que no encuentra los archivos guardados de `/_next/static/`, en una rama descartable: `4 failed`, `6 passed (59.6s)`. En Chromium falla la prueba de la página nueva, con todos esos archivos como `the worker, not from the saved copy`. En WebKit la página no llega a funcionar sin conexión, y fallan esa prueba, la caminata y el cambio de versión.

**Sin verificar:** nada de esto corrió en un teléfono. Safari de iOS queda para la 022.
