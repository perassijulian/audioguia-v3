---
id: "036"
title: En vivo con mapa completo y reproductor
status: proposed
depends_on: ["035"]
---

## Contexto

Es la pantalla que más se usa y hoy es un documento con scroll: encabezado, mapa, lista y botón. Pasa a ser un mapa a pantalla completa con un panel inferior, como Mapas, y controles de audio como los de Podcasts.

Decisiones del mockup:

- **Arriba:** botón para volver y una pastilla con el nombre del recorrido y `3 de 5`.
- **Panel, caminando:** próximo punto, distancia en grande, "Suena al llegar" y el botón `Escuchar ahora`.
- **Panel, sonando:** punto actual, barra de progreso, tiempos, pausa y saltos de 15 segundos.
- **Panel abierto:** el reproductor arriba y la lista de puntos abajo. Se abre con un toque o arrastrando.
- **Avisos del GPS, la pausa y la descarga:** tarjeta sobre el mapa, sin mover los controles.
- **Audio frenado o que no carga:** en el panel, con un solo botón: `Tocá para escuchar` o `Reintentar`.

La barra y los saltos son comportamiento nuevo: hoy el adaptador de audio no los ofrece. La distancia también: hoy la pantalla no mide distancias, y se calcula en línea recta con `distanceM`.

El mockup no muestra tres cosas que hay que conservar: `Centrar en mí`, el aviso de que la pantalla puede apagarse y el panel de debug.

## Criterios de aceptación

- A 375 x 667 px el mapa ocupa toda la pantalla, y el panel cerrado no tapa el punto actual ni la atribución del mapa.
- El panel se abre y se cierra con un toque, arrastrando y con el teclado. Cerrado, la lista no recibe foco.
- La barra muestra la posición y la duración que informa el elemento de audio, y permite moverse. Los saltos no pasan del principio ni del final.
- Adelantar hasta el final termina el punto igual que si hubiera sonado entero.
- Moverse por el audio en pausa no lo hace sonar.
- La distancia al próximo punto aparece solo con una posición utilizable. Con precisión peor que 50 m dice que es aproximada. Sin permiso o sin señal no se muestra, ni tampoco la posición en el mapa.
- Se conservan todos los avisos actuales con el mismo sentido, incluido el de la pantalla que puede apagarse. Los lectores de pantalla los reciben como hoy.
- `Centrar en mí` y el panel de debug siguen disponibles.
- El mapa y el elemento de audio se crean una sola vez y no se recrean al cambiar de punto ni al abrir el panel.
- Con el mapa sin cargar, se puede hacer todo el recorrido desde el panel.
- Con "reducir movimiento", el panel cambia sin animación.
- No cambian las reglas del motor: precisión, 2 lecturas seguidas y un solo disparo por punto.

## Cómo verificar

- Tests unitarios, primero en rojo, de los saltos, el formato del tiempo y el texto de la distancia.
- La caminata simulada pasa en CI. Las pruebas buscan `Escuchar <punto>` en la lista: se adaptan para abrir el panel, sin quitar ninguna comprobación.
- `/probar-recorrido` con el recorrido de prueba.
- Captura a 375 px de cada estado: caminando, sonando, en pausa, panel abierto y cada aviso.

## Evidencia
