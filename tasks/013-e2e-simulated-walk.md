---
id: "013"
title: Caminata simulada con Playwright
status: doing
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
