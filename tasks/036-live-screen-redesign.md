---
id: "036"
title: En vivo con mapa completo y reproductor
status: review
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

**Test en rojo.** `pnpm exec vitest run` sobre `audio-player`, `session`, `playback`, `walking` y `panel-drag`, antes de implementar: 31 fallos (`player.seekTo is not a function`, `formatTime is not a function`, `Cannot find module './walking'`). El final tardío que terminaba el punto siguiente y el lugar de los avisos también tuvieron su test en rojo.

**Corrida final, 2026-12-27.** `lib/browser`, `lib/session`, `lib/content/labels.test.ts` y `lib/tour-engine`: 425 tests en verde. CI en verde: typecheck, lint, tests, build y caminata simulada en Chromium y WebKit.

**Caminata completa.** Workflow `Probar recorrido` con `dev-test`: 9 casos, dos vueltas por navegador, todos PASS. Se miraron las capturas de la primera vuelta en los dos navegadores, con el panel cerrado y abierto. `Seguir` retomó el audio donde se había pausado.

**Medido en Chrome.** Las capturas no están en el repo.

- A 375 x 667, con el panel cerrado, se ven enteros el punto destacado y la atribución.
- El panel se abre y se cierra con toque, arrastre (dedo y mouse) y teclado. Cerrado, la lista no recibe foco.
- `Escuchar ahora` y `Pausar` no se mueven cuando aparece o se va el aviso de GPS impreciso, a 375 x 667, 375 x 553 y 667 x 375.
- Todos los avisos se leen enteros, con scroll si hay poco lugar, también con el texto al 150 %.
- El mapa y el elemento de audio son los mismos después de abrir el panel y de cambiar de punto.

**Desvíos y decisiones**

- Mientras se camina sin audio ya no se puede pausar el recorrido: el mockup pide solo `Escuchar ahora`. Si quedó en pausa, `Seguir` aparece siempre.
- Con el audio frenado o fallado y el recorrido en pausa hay dos botones, porque el aviso de pausa pide tocar `Seguir`.
- "3 de 5" es el número del punto que muestra el panel, no cuántos se escucharon.
- Con poca altura (teléfono apaisado o texto muy grande), los avisos van dentro del panel, que ocupa siempre su alto máximo. Los botones quedan quietos, pero casi no se ve el mapa.

**Revisión adversarial.** 3 miradas, 2 rondas de corrección, 8 hallazgos arreglados. Sin hallazgos abiertos que rompan un criterio. Las tres mejoras que quedaron están en la tarea 040.

**Límites**

- No se probó en un iPhone: áreas seguras, arrastre con el dedo, barra del audio y pantalla de bloqueo.
- No se probó con un lector de pantalla real.
- Con dos o tres avisos a la vez, las tarjetas tapan puntos del mapa.
