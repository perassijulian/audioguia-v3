---
id: "042"
title: Camino a pie entre los puntos
status: review
depends_on: ["041"]
---

## Contexto

La línea y la distancia unen los puntos en recta. En un recorrido real eso cruza la bahía y muestra 1,5 km cuando a pie son unos 3,7 km. Julián aprobó la tarea y delegó el merge el 2026-12-27.

## Criterios de aceptación

- `pnpm content:route <slug>` pide una vez la ruta a pie entre los puntos a un servicio público de OpenStreetMap y la guarda en la carpeta del recorrido, con la distancia de cada tramo. La app nunca llama a ese servicio, y CI tampoco.
- Muestra por tramo la distancia a pie y en recta, y cuánto se aparta el camino de cada punto, para que una persona revise el trazado.
- El mapa dibuja ese camino. La distancia y la duración salen de él, y el texto que explica la cuenta lo dice.
- Si los puntos cambian de lugar o de orden, el camino guardado se detecta como vencido al validar.
- Un recorrido `draft` sin camino sigue con la línea recta. Un `published` sin camino vigente hace fallar el build.
- El camino se dibuja también sin conexión, en un recorrido descargado.

## Cómo verificar

- `pnpm exec vitest run` sobre los archivos cambiados y `pnpm content:validate`.
- CI, con la caminata simulada.

## Evidencia

**Pruebas.** Rojo antes del código: `expected '2 puntos · 130 m · 3 min' to be '2 puntos · 1,5 km · 21 min'` y, para el corte de la respuesta, `to contain 'no hubo respuesta del servicio de rut…'`. Corrida final de `pnpm exec vitest run lib/route lib/content lib/audio/generate.test.ts`: 13 archivos, 478 pruebas, todas verdes. `pnpm content:validate`: `2 tours, no problems`. Ninguna aprobación venció.

**Barcos y naufragios:** 2.416 m a pie contra 1.500 m en recta. El camino pasa a 16 m o menos de cada punto.

**Revisión adversarial.** Sin errores de comportamiento. Resueltos: ninguna prueba miraba que la línea llegara al mapa; un corte de red se informaba como falta de camino; un comentario prometía de más.

**Paso confirmado.** OpenStreetMap marca con `foot=no` el paso Luis Pedro Fique, entre los puntos 1 y 2, y la ruta rodeaba la Bahía Encerrada: 2.372 m. Julián confirmó el 2026-12-27 que se puede caminar. Quedó declarado en `walkways.json` y el tramo mide 1.113 m. Después de ese cambio: 24 archivos, 608 pruebas, todas verdes.

**Límite conocido.** Si un paso es la única conexión entre dos zonas, el servicio no da la vuelta que se descarta y el comando falla con un error, sin guardar nada.

**Desvíos**
- `dev-test` sigue en línea recta: otra rama está moviendo sus puntos.
- La ficha nombra a OpenStreetMap y FOSSGIS, como pide el servicio de rutas.
