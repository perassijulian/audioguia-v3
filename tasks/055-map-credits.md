---
id: "055"
title: Créditos del mapa detrás de una "i"
status: review
depends_on: ["053"]
---

## Contexto

Julián probó el mapa en un iPhone y pidió sacar los créditos de la esquina, o dejarlos en otro lado, el 2026-12-27.

Las licencias no dejan sacarlos del todo. La [guía de OpenStreetMap](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) permite plegarlos después de cinco segundos si queda una forma de encontrarlos, por ejemplo un botón "i" en la esquina. [OpenMapTiles](https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md) pide su crédito en la esquina del mapa. El de [OpenFreeMap](https://openfreemap.org/) es opcional.

## Criterios de aceptación

- Los créditos de OpenMapTiles y OpenStreetMap se ven al aparecer el mapa. A los cinco segundos queda solo la "i".
- La "i" los abre y los cierra, también con el teclado. Abiertos a mano, no se cierran solos.
- No se superponen con el encabezado, el panel, el zoom ni "Centrar en mí".
- OpenFreeMap sigue nombrado en el inicio.

## Cómo verificar

- `e2e/simulated-walk.spec.ts`, en Chromium y WebKit.
- Julián lo mira en su iPhone.

## Evidencia

Pendiente de CI: las pruebas de navegador no corren en la máquina local.
