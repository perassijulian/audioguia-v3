---
id: "042"
title: Camino a pie entre los puntos
status: doing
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
