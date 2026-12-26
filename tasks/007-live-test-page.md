---
id: "007"
title: Página de prueba en vivo
status: review
depends_on: ["003", "005", "006"]
---

## Contexto

Fase 1. La página mínima que une motor, GPS y audio para salir a probar a la calle: `/recorridos/<slug>/en-vivo`, sin mapa todavía. Incluye un panel de debug con simulador de llegada.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 007: Página de prueba en vivo".

Necesita de Julián: proyecto en Vercel con las variables de sistema activadas, y decidir cómo abre los previews desde el teléfono. Antes de levantar `pnpm dev` se le pide OK.

## Criterios de aceptación

- `createTourSession` conecta motor y reproductor, con tests.
- `Empezar` desbloquea el audio, pide el wake lock y arranca el GPS dentro del mismo toque.
- Hay un solo `<audio>` en la página.
- La lista permite reproducir cualquier punto a mano; se ve cuál suena, cuál está pendiente y cuáles ya sonaron.
- Se muestran los avisos de GPS negado, wake lock no disponible, play bloqueado (`Tocá para escuchar`) y audio que no cargó.
- La ruta es estática y con `VERCEL_ENV=production` `dev-test` no se genera.

## Cómo verificar

- `pnpm exec vitest run lib/session/session.test.ts`: pasan los 6 casos.
- En CI, no en la Mac: `pnpm build` lista `/recorridos/dev-test/en-vivo`; `VERCEL_ENV=production pnpm build` no.
- En el navegador: `Empezar`, `Simular llegada` del punto 1 (suena), del punto 2 mientras suena el 1 (queda pendiente y suena después).

## Evidencia

**Test en rojo**, antes de escribir el código, con `pnpm exec vitest run lib/session/session.test.ts`:

```
Error: Cannot find module './session'
Test Files  1 failed (1)
     Tests  no tests
```

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/session/session.test.ts lib/browser/audio-player.test.ts
Test Files  2 passed (2)
     Tests  26 passed (26)
```

`session.test.ts` tiene 9: los 6 del plan, 2 por el doble `audio-failed` y 1 que pidió la revisión.

**En el navegador**, con `pnpm dev`, en un navegador de escritorio basado en Chromium y con el GPS negado:

| Paso | Resultado |
|---|---|
| `Empezar` | El silencio se reproduce y se pausa. Se ven los avisos de ubicación y de pantalla. Un solo `<audio>`. |
| `Simular llegada` del punto 1 | Suena; la lista dice "Sonando". |
| `Simular llegada` del punto 2 con el 1 sonando | "Pendiente"; el 1 no se corta. |
| Fin del punto 1 (20 s) | El 2 arranca solo, 27 ms después. El 1 dice "Ya sonó". |
| `Pausar` y `Seguir` | Para y retoma desde el mismo segundo. |
| `Escuchar` del punto 3 | Corta el 2 y suena el 3. |
| `play()` bloqueado a propósito | Aparece `Tocá para escuchar`; al tocarlo, suena. |
| Archivo inexistente a propósito | `No se pudo cargar el audio.` y `Reintentar`, que vuelve a reproducir. |
| Ancho de 375 px | Sin desborde. Botones de 48 px de alto como mínimo. |

Que "suena" sale de los eventos y del tiempo del elemento, no de oírlo.

**Para repetir la prueba, negá el GPS.** Con ubicación real, una lectura lejos del punto 2 borra el pendiente y el 2 no suena. Es la regla del motor: solo suena si la persona sigue ahí.

**Desvíos del plan:** ninguno de fondo.

- "Ya sonó" sale de los `audio-playing` recibidos, no de `triggeredIds`, que incluye puntos que fallaron.
- La lista suma la marca "En pausa".
- CI comprueba en el manifiesto del build que `dev-test` esté en el normal y no en el de producción.
- `AudioPlayerEvent` pasó a ser el `Extract` de `EngineEvent` que pedía la 006.

**Revisión adversarial:** limpia. 3 hallazgos; la segunda mirada al diff completo no encontró nada nuevo.

1. El GPS real borra el pendiente simulado. Descartado como defecto: el motor cumple su regla, y anular el GPS después de simular podría arruinar una caminata por un toque accidental. Queda documentado arriba.
2. Si un audio falla con otro punto pendiente, no se ve el aviso. Cierto, pero la página cumple el plan: queda como tarea 030.
3. Ningún test comprobaba que el suscriptor viera el estado nuevo. Arreglado; el test se vio fallar rompiendo el código a propósito.

**CI:** la primera corrida falló en el lint, por un `Date.now()` dentro de `DebugPanel` (`react-hooks/purity`). La lectura simulada ahora se arma fuera del componente. No cambia el comportamiento, así que no volvió al revisor. La corrida de arriba y los tests de sesión se repitieron después de ese arreglo; la prueba en el navegador es anterior.

**Fuera de alcance:** la 029 propone mostrar que el recorrido está pausado aunque no suene nada.

**Sin verificar:** typecheck, lint y los dos builds, que corren en CI. Audio, GPS y wake lock en un teléfono real, que son la 008.
