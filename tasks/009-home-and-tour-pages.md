---
id: "009"
title: Inicio y página del recorrido
status: proposed
depends_on: ["003"]
---

## Contexto

Fase 2. Las dos primeras pantallas del diseño. Inicio: mapa y lista de recorridos. Recorrido: descripción, puntos, fuentes, aviso de IA. Entra Leaflet con teselas de OpenStreetMap. En v2 el mapa en vivo no tenía atribución.

Se detalla al empezar la fase. Usa `listVisibleTours`, `Tour` y `distanceM`.

## Criterios de aceptación

- Inicio muestra mapa y lista de los recorridos visibles. Sin recorridos, un mensaje claro.
- La página del recorrido muestra descripción, puntos en orden, imagen con su licencia, y las fuentes de cada punto cuando existan.
- Dice que el guion y la voz son de IA.
- Duración (suma de `audio.json` más caminata) y distancia (suma de tramos) se calculan; no se escriben a mano.
- El mapa muestra la atribución de OpenStreetMap y no precarga teselas.
- Si las teselas no cargan, la lista sigue funcionando.
- Interfaz en español.

## Cómo verificar

- Tests unitarios de las funciones de duración y distancia.
- Captura de ambas pantallas en ancho de teléfono con la atribución visible.
- Con las teselas bloqueadas en el navegador, la lista se puede usar.

## Evidencia

