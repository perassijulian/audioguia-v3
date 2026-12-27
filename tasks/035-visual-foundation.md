---
id: "035"
title: Base visual del rediseño
status: proposed
depends_on: ["010"]
---

## Contexto

Primera de cinco tareas de rediseño (035 a 039). Hoy todo pesa lo mismo: bordes de 2 px en cada tarjeta, rojo para números, avisos, subrayados y botones, y una montaña dibujada arriba de cada pantalla. El rediseño usa como referencia Mapas y Podcasts de Apple, y se probó en un mockup.

Esta tarea define lo que comparten las pantallas. Cada pantalla se rediseña en su tarea, así que acá no cambia ninguna estructura.

Decisiones del mockup:

- **Tipografía:** la del sistema (`-apple-system` y sus reemplazos). Salen Barlow Condensed y Geist.
- **Colores:** se mantienen los tokens actuales. El rojo (`--beacon`) queda solo para la acción principal y el punto actual. Azul oscuro (`--channel`) para lo pendiente y gris para lo escuchado. La posición de la persona es azul `#0b63ce`.
- **Separación:** espacio y líneas finas de 1 px. Sombra suave solo en lo que flota sobre el mapa.
- **Formas:** botones de 56 px de alto con radio de 16 px; botones redondos de 48 px.

Sigue el tema claro único, el contraste alto y los botones grandes: se usa caminando, a pleno sol.

## Criterios de aceptación

- Los tokens de color, radio y sombra están en `app/globals.css`, y ningún componente repite sus valores a mano.
- La app no descarga fuentes: `app/layout.tsx` no usa `next/font`.
- El botón principal, el secundario y el redondo son componentes compartidos, y las pantallas actuales los usan.
- El número de un punto cambia de color según su estado: actual, pendiente o escuchado. El estado también se lee en texto donde ya se leía.
- Todo texto tiene contraste de 4,5:1 o más, y todo control mide 44 px o más.
- El anillo de foco sigue visible sobre fondos claros y oscuros.
- No cambia ningún texto ni el nombre de ningún botón.

## Cómo verificar

- La caminata simulada pasa en CI sin tocar sus archivos.
- Capturas de Inicio, recorrido, Preparación y En vivo a 375 px, antes y después.
- Lista de los pares de color usados con su contraste medido.

## Evidencia
