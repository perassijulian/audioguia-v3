---
id: "029"
title: Mostrar que el recorrido está pausado aunque no suene nada
status: proposed
depends_on: ["007"]
---

## Contexto

Si la persona toca `Pausar` sin ningún audio sonando, el motor frena los disparos automáticos hasta que toque `Seguir`. Es la regla del diseño, pero la pantalla no lo muestra: parece que la app no detecta los puntos. En la prueba en la calle (008) se puede confundir con una falla de GPS.

## Criterios de aceptación

- Mientras `userPaused` sea `true`, la pantalla en vivo dice que el recorrido está pausado y cómo seguir, suene algo o no.
- El aviso se va al tocar `Seguir` o al reproducir un punto a mano.
- Las reglas del motor no cambian.

## Cómo verificar

- En el navegador: `Empezar`, `Pausar`, `Simular llegada` del punto 1. Se ve el aviso y no suena nada. `Seguir`: suena el punto 1 y el aviso se va.

## Evidencia
