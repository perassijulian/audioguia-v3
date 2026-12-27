---
id: "053"
title: Controles más chicos y con íconos en En vivo
status: doing
depends_on: ["045"]
---

## Contexto

Julián probó la 045 en un iPhone. El encabezado y `Escuchar ahora` ocupan demasiado, y `Centrar en mí` y los `Escuchar` de la lista funcionan mejor como íconos. Aprobó un mockup el 2026-12-27 y pidió implementarlo.

Decisiones del mockup, a 390 x 664, lo que deja libre Safari o Chrome en un iPhone:

- **Encabezado:** una sola barra blanca de 44 px, redondeada. Lleva volver, el título en un renglón, que se corta con puntos suspensivos, y `1 de 6`.
- **`Centrar en mí`:** un botón redondo con el ícono de mira, abajo a la derecha del mapa. Azul (`--position`) cuando el mapa está centrado en la persona, oscuro cuando no.
- **Zoom:** más angosto, de 44 px, abajo a la izquierda.
- **Panel:** la fila de arriba es la misma en los dos estados: título, debajo `180 m · Suena al llegar`, y el botón redondo rojo. Al ampliar no cambian de tamaño ni de lugar dentro de la fila. Se van "Próximo punto", la distancia en grande, el texto "Ocultar los puntos" y el botón ancho. El nombre accesible para ampliar y achicar sigue.
- **Sonando y ampliado:** se suma una fila con retroceder 15 s, el tiempo, la barra y la duración. Pausa y adelantar siguen arriba, como en el compacto.
- **Lista:** filas de unos 60 px separadas por una línea, sin tarjetas ni el título "Puntos" a la vista. Cada una lleva número, título, duración o estado, y un botón redondo con ícono. La del punto actual tiene otro fondo.
- **Fondo del panel:** blanco.

## Criterios de aceptación

- A 390 x 664 y ampliado, con el recorrido de seis puntos, se ven enteras al menos cuatro filas de la lista.
- El encabezado mide 44 px más el área segura, también con un título largo. El título entero se puede leer con un lector de pantalla.
- Un botón que solo tiene ícono tiene nombre accesible. Los principales miden al menos 48 px y los demás, al menos 44.
- `Centrar en mí` dice con `aria-pressed`, y no solo con el color, si el mapa está centrado en la persona. Mover el mapa a mano lo apaga.
- El punto que nombra el panel se ve en el mapa al ampliar: no queda detrás del panel ni del encabezado. Si la persona movió el mapa a mano (lo arrastró, lo pellizcó o usó las flechas del teclado), no se le mueve. Si tocó `Centrar en mí`, el mapa la sigue a ella y el punto puede quedar fuera de vista.
- Un botón que resuelve un problema (`Tocá para escuchar`, `Reintentar`) o que no se entiende sin texto lo sigue llevando.
- Se conserva lo que logró la 045: la atribución siempre visible, los botones quietos cuando cambia el GPS o llega un aviso, el panel que no cambia solo de estado y la lista entera al alcance en pantallas chicas.
- El contraste del texto es de 4,5:1 como mínimo y el de los íconos y bordes que delimitan un control, 3:1.

## Cómo verificar

- Pruebas de `lib/session` y `e2e/simulated-walk.spec.ts` en Chromium y WebKit, a 390 x 844, 390 x 664, 375 x 667, 375 x 553 y 667 x 375.
- Quien orquesta compara el preview con el mockup.
- Julián lo mira en su iPhone.

## Evidencia
