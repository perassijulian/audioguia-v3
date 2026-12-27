---
id: "043"
title: Casos raros al recuperar el fondo del mapa
status: proposed
depends_on: ["041"]
---

## Contexto

Salió de la última revisión de la 041. En los tres casos siguen los puntos, la posición y el audio.

- **El fondo puede no volver.** En un recorrido sin descargar y con señal débil, si falla solo el archivo del worker de MapLibre y después se acerca el mapa, `lib/map/watch-drawing.ts` vuelve a "pending" y no reintenta hasta recargar o cambiar de pantalla.
- **Parpadeo al reparar.** Al pedir de nuevo una tesela que falló, MapLibre suelta la versión ampliada que la cubría. Esa zona queda lisa hasta que llega la respuesta.
- **Arranque más lento con señal parcial.** Si falla la primera tesela y el mapa se mueve, se cancelan las que todavía bajaban.

## Criterios de aceptación

- Un error general antes de dibujar no se olvida cuando empiezan a cargar otras teselas, y el reintento siguiente crea el fondo de nuevo.
- Mientras se repara una tesela, sigue a la vista lo que la cubría.
- Sin nada dibujado, el error de una tesela no descarta las que siguen en camino.

## Cómo verificar

- `pnpm exec vitest run lib/map`, con una prueba por caso.

## Evidencia
