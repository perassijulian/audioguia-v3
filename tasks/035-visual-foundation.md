---
id: "035"
title: Base visual del rediseño
status: review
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

**Test en rojo.** Solo había lógica en el estado del número: `pnpm exec vitest run lib/session/point-status.test.ts` dio `TypeError: pointStage is not a function`, 3 fallos. Lo demás es visual y no lleva tests.

**Corrida final, 2026-12-27.** `pnpm exec vitest run lib/session`: 9 archivos y 130 tests en verde. Typecheck, lint, build y caminata simulada corren en CI, sin cambios en `e2e/`.

**Capturas.** Inicio, ficha, Preparación y En vivo a 375 px, antes y después, miradas por quien orquesta: misma estructura y mismos textos. No están en el repo.

**Contraste medido** (fórmula WCAG; texto 4,5:1, lo demás 3:1):

| Par | Uso | Contraste |
|---|---|---|
| foreground / surface, background | texto, anillo de foco | 16,33 y 14,99 |
| muted / surface, background | texto secundario, número escuchado, botón deshabilitado | 8,21 y 7,54 |
| surface / channel | encabezado, número pendiente | 11,66 |
| surface / beacon | botón principal, número actual | 6,57 |
| line / surface, background, mapa vacío | bordes | 3,92, 3,60 y 3,07 |
| position / surface, mapa vacío | posición de la persona | 5,69 y 4,46 |

Sobre las teselas reales no se midió: queda para la 039.

**Revisión adversarial.** 2 miradas. Arreglado: la lista pintaba de rojo el próximo punto aunque estuviera pendiente. Ahora el rojo es solo del punto con el audio en curso, y el mapa destaca aparte el del encabezado, con tamaño y anillo. Sin hallazgos abiertos.

**Desvíos y límites**

- El botón redondo existe, pero ninguna pantalla lo usa: hoy no hay botones de solo ícono, y convertir uno cambiaría un texto visible. Lo estrena la 036.
- El enlace de atribución del mapa sigue midiendo menos de 44 px, igual que antes: es un enlace dentro de una línea de texto.
- Ningún test automático cubre qué punto recibe cada color en pantalla.
