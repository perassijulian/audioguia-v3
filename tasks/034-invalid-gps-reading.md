---
id: "034"
title: Una lectura inválida del GPS no tira el mapa
status: proposed
depends_on: ["010"]
---

## Contexto

Salió de la 013. Si el navegador entrega una posición con `NaN`, el motor la ignora pero el mapa no: Leaflet corta con `Invalid LatLng object: (NaN, NaN)` y la pantalla en vivo queda en "No se pudo cargar el mapa. Podés seguir con la lista." hasta recargar. Además se va el aviso de que se está buscando la ubicación, como si hubiera una.

Solo se vio en el WebKit de Playwright, con el permiso dado y sin ninguna ubicación fijada. No hay evidencia de que un navegador real lo haga: es una protección barata, no la corrección de una falla vista en la calle.

El lugar es `watchPosition`, en `lib/browser/geolocation.ts`, que hoy pasa las coordenadas sin mirarlas. Ahí alcanza para el mapa, el motor y los avisos.

## Criterios de aceptación

- Una lectura con latitud, longitud o precisión no finita no llega a `onFix`: se informa como `unavailable`.
- La lectura válida siguiente llega a `onFix` como siempre.
- Una lectura válida con mala precisión sigue llegando: la ignora el motor, y el mapa la muestra.

## Cómo verificar

- `pnpm exec vitest run lib/browser/geolocation.test.ts`: un test por criterio.

## Evidencia
