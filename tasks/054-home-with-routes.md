---
id: "054"
title: Inicio con el camino de cada recorrido
status: doing
depends_on: ["048"]
---

## Contexto

Julián probó el inicio de la 048 en un iPhone y lo vio genérico: tarjetas con borde, números, subrayados y un bloque oscuro. Eligió, entre dos mockups, el de la lista con el camino en grande, y pidió implementarlo el 2026-12-27.

Decisiones del mockup:

- **La imagen de cada recorrido es su camino**, dibujado sobre el mapa de la ciudad, con un punto blanco en cada parada. Ocupa el ancho del texto y unos 190 px de alto, con esquinas redondeadas y sin borde.
- **Debajo, sin tarjeta:** título en negrita, sin subrayado ni número; `6 puntos · 2,4 km · 39 min`; y la descripción, de hasta dos renglones. Todos los recorridos se ven iguales: no hay uno destacado.
- **Filtros arriba**, en una fila que se desliza: `Cerca de mí`, con el ícono de mira, `Todos` y cada ciudad. Reemplazan al botón ancho y a los botones de ciudad.
- **Los recorridos van agrupados por ciudad**, con un título chico: `Ushuaia, Argentina`.
- **Se va la sección "En el mapa".**
- Fondo blanco, `Historias a pie` en grande y una línea: "Al llegar a cada punto, suena su historia."

## Criterios de aceptación

- La imagen del camino es estática: el inicio no carga MapLibre ni Leaflet y no le pide nada al servidor de mapas.
- La imagen se genera a mano con un comando de `content:*`, a partir de `route.json` y del estilo propio del mapa. CI no llama al servidor de mapas.
- Un recorrido `published` exige la imagen vigente. Si cambian los puntos o el camino, la validación avisa que quedó vieja.
- Un recorrido sin imagen, por ejemplo un borrador, se ve terminado: con su camino o sus puntos sobre un fondo liso.
- La atribución de OpenStreetMap, OpenMapTiles y OpenFreeMap se ve en el inicio.
- Sin JavaScript se ven todos los recorridos, por ciudad.
- `Todos` es el inicial. La ubicación se pide solo al tocar `Cerca de mí`, y no sale del teléfono.
- `Cerca de mí` conserva el radio y los mensajes de la 048: buscando, sin permiso, sin señal y ninguno cerca. En estos tres últimos la lista no queda vacía.
- El filtro elegido se distingue también con `aria-pressed`. Con una sola ciudad no hay botones de ciudad.
- Toda el área de un recorrido lleva a su ficha, con un solo enlace cuyo nombre es el título.
- Los botones miden al menos 44 px. El texto tiene un contraste de 4,5:1 como mínimo.

## Cómo verificar

- Pruebas unitarias de lo que calcula el encuadre, los grupos y la vigencia de la imagen.
- `e2e/home.spec.ts` en Chromium y WebKit, con los casos de la 048 y los filtros nuevos.
- Quien orquesta compara el preview con el mockup.
- Julián lo mira en su iPhone.

## Evidencia
