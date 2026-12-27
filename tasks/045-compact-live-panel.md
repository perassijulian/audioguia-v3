---
id: "045"
title: Panel compacto en En vivo
status: doing
depends_on: ["036"]
---

## Contexto

Julián probó el recorrido en un iPhone. El panel de abajo ocupa cerca de un tercio de la pantalla mientras camina y no se puede achicar. Quiere algo más parecido a Google Maps: casi todo mapa mientras se mueve entre puntos.

Hoy `LivePanel` tiene dos estados. El "cerrado" ya muestra "Próximo punto", el título, la distancia en grande, "Suena al llegar" y el botón `Escuchar ahora`; el abierto suma la lista.

Propuesta, dos estados:

- **Compacto**, el inicial: título del punto, distancia, "Suena al llegar" y un botón redondo para escuchar, en dos renglones.
- **Ampliado**, con un toque o arrastrando: lo que hoy se ve cerrado, más la lista de puntos.

## Criterios de aceptación

- Caminando, a 390 x 844, el panel compacto ocupa como máximo 120 px más el área segura de abajo.
- Se pasa de un estado al otro con un toque, arrastrando y con el teclado.
- Al sonar un audio, el compacto muestra el título y los controles de pausa y avance, sin que haga falta ampliarlo. El panel no se amplía solo.
- El estado que eligió la persona no cambia al llegar a un punto ni al terminar un audio.
- Los botones miden al menos 48 px y tienen nombre accesible.
- El mapa usa el espacio que se libera: la posición y los puntos no quedan detrás del panel.
- "Centrar en mí", el zoom y la atribución del mapa se ven enteros y no se superponen, en los dos estados.
- Los avisos de GPS, pausa y descarga se siguen viendo con el panel compacto.

## Cómo verificar

- Pruebas de `lib/session` del diseño de la pantalla y `e2e/simulated-walk.spec.ts`, en Chromium y WebKit.
- Capturas de los dos estados a 390 x 844 y 375 x 667: caminando, sonando, en pausa, sin GPS y al terminar.
- Julián lo mira en su iPhone.

## Notas

La 040 trata detalles del mismo panel. Al tomar esta, revisar cuáles siguen vigentes.

## Evidencia
