---
id: "041"
title: Mapa vectorial con los colores de la app
status: doing
depends_on: ["039"]
---

## Contexto

Julián comparó cinco mapas sobre un recorrido real el 2026-12-27 y eligió este: los datos de OpenStreetMap que sirve OpenFreeMap, con un estilo propio basado en Positron. Aprobó la tarea y delegó el merge ese mismo día.

OpenFreeMap no pide clave ni cuenta y permite cualquier uso, pero no garantiza el servicio: el mapa es una ayuda y el recorrido tiene que funcionar sin él.

## Criterios de aceptación

- El fondo del mapa es vectorial, de OpenFreeMap, dibujado por MapLibre dentro del mapa de Leaflet. Marcadores, globos, posición, línea, controles y panel siguen como están.
- El estilo vive en el repo: tierra clara, agua celeste verdosa, plazas verdes, calles blancas y senderos visibles. Con nombres de calles, plazas y museos; sin comercios.
- El borde de un punto escuchado (`--line`) llega a 3:1 sobre agua, tierra, edificios, verde y calles, y los nombres a 4,5:1 sobre su fondo. Una prueba lo comprueba.
- Los puntos se ven sin esperar al fondo. Si no hay WebGL, falla la carga o no responde el servidor, siguen los puntos, la posición y el audio, sobre `--map-empty`.
- MapLibre se carga aparte, solo en las páginas con mapa. Un recorrido descargado sigue funcionando sin conexión, con el mapa sin fondo como hoy.
- Atribución visible: OpenFreeMap, OpenMapTiles y OpenStreetMap. Se quita el filtro de CSS de las teselas.
- El aviso de privacidad de la preparación nombra a OpenFreeMap. `CLAUDE.md` y el diseño describen el mapa nuevo.

## Cómo verificar

- `pnpm exec vitest run` sobre los archivos cambiados.
- CI: typecheck, lint, build y la caminata simulada en Chromium y WebKit.
- En el preview: mover y acercar el mapa a tamaño celular.

## Evidencia
