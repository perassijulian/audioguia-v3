---
id: "044"
title: Camino a pie en el recorrido de prueba
status: proposed
depends_on: ["008", "042"]
---

## Contexto

`dev-test` va en línea recta porque la 008 le está moviendo los puntos. Por eso las pruebas de navegador no distinguen un camino guardado de una recta: si la ficha dejara de usar `route.json`, ninguna fallaría.

## Criterios de aceptación

- `dev-test` tiene su `route.json`, generado con los puntos definitivos.
- La caminata simulada falla si la ficha o En vivo dibujan la recta en lugar del camino.

## Cómo verificar

- CI, con la caminata simulada. Con `route: null` en la ficha, tiene que fallar.

## Evidencia
