---
id: "041"
title: Mapa vectorial con los colores de la app
status: review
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

**Pruebas.** Rojo antes del código: `expected 2.55990537133204 to be greater than or equal to 3` (borde sobre el agua del prototipo) y `expected 3.680726147448109 to be greater than or equal to 4.5` (nombres). Corrida final de `pnpm exec vitest run lib/map lib/offline scripts/check-offline-build.test.ts`: 10 archivos, 133 pruebas, todas verdes.

**Con OpenFreeMap real**, en Chromium y fuera de la app: el fondo vuelve después de abrir sin señal, de cortarla con el mapa dibujado y de perder el contexto WebGL. Sin señal, lo ya dibujado no cambia.

**Revisión adversarial.** Dos rondas de arreglos. Resueltos: el fondo no volvía al recuperar la señal, ni al abrir ni con el mapa ya dibujado; un aviso de conexión se perdía durante un intento; pruebas que pasaban con el código roto; nombres de plazas y museos ocultos al abrir; una prueba dependiente del tiempo. Abiertos: tres casos menores, en la tarea 043.

**Desvíos**
- Senderos y bordes finos no llegan a 3:1 con `--line`: más claros no se verían.
- Quedaron afuera autopistas, trenes y límites, además de los comercios.
- Si un recorrido largo abre más lejos que zoom 16, los nombres de plazas aparecen al acercar.

**Sin verificar:** un teléfono real (fluidez, batería, vuelta de segundo plano en Safari y lectura al sol).
