---
id: "045"
title: Panel compacto en En vivo
status: review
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

2026-12-27.

**CI sobre `9ede091`:** 1.191 pruebas unitarias pasan. De Playwright pasan 60 y fallan 2, "a notice moves no button" a 375 x 553 y a 667 x 375, en Chromium:

```
Error: with the notice
Expected: 382
Received: 289
```

Al ampliar, el panel se dibujaba un instante con el tope de altura del compacto y después crecía. Se corrigió en el código, midiendo antes de pintar (`d4bea26`), sin cambiar la prueba. El CI del último commit es el que confirma el arreglo, y sin él no se mergea.

**Preview:** visto en Chrome de escritorio, dentro de un marco de 375 x 667 y otro de 375 x 553, con la ubicación simulada, antes de ese último arreglo:

- Compacto: título, "180 m · Suena al llegar" y el botón de escuchar. Sonando, pausa y adelantar.
- Ampliado: lista y controles completos. A 375 x 553 se ocultan los botones del mapa y la atribución queda visible, entre el encabezado y el panel.

**Revisión adversarial:** dos rondas, y una verificación limitada de los arreglos de la segunda. Nueve hallazgos: ocho corregidos y uno, el de un teléfono apaisado con unos 304 px de alto, anotado en la 040.

**Decisiones:**

- Ampliado, la lista tiene prioridad sobre los botones del mapa, que se ocultan si no entran.
- Compacto, un audio en pausa se retoma con un ícono, sin texto.

**Sin verificar:**

- En un teléfono: el arrastre con el dedo y que deslizar hacia abajo no recargue la página.
- A 375 x 553, al cerrarse, el panel puede bajar de golpe hasta unos 95 px antes de la animación. Es una cuenta, sin medir.
