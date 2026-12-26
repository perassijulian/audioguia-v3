---
id: "009"
title: Inicio y página del recorrido
status: review
depends_on: ["003"]
---

## Contexto

Fase 2. Las dos primeras pantallas del diseño. Inicio: mapa y lista de recorridos. Recorrido: descripción, puntos, fuentes, aviso de IA. Entra Leaflet con teselas de OpenStreetMap. En v2 el mapa en vivo no tenía atribución.

Se detalla al empezar la fase. Usa `listVisibleTours`, `Tour` y `distanceM`.

## Criterios de aceptación

- Inicio muestra mapa y lista de los recorridos visibles. Sin recorridos, un mensaje claro.
- La página del recorrido muestra descripción, puntos en orden, imagen con su licencia, y las fuentes de cada punto cuando existan.
- Dice que el guion y la voz son de IA.
- Duración (suma de `audio.json` más caminata) y distancia (suma de tramos) se calculan; no se escriben a mano.
- El mapa muestra la atribución de OpenStreetMap y no precarga teselas.
- Si las teselas no cargan, la lista sigue funcionando.
- Interfaz en español.

## Cómo verificar

- Tests unitarios de las funciones de duración y distancia.
- Captura de ambas pantallas en ancho de teléfono con la atribución visible.
- Con las teselas bloqueadas en el navegador, la lista se puede usar.

## Evidencia

**Rojo.** Con funciones provisorias que devolvían `-1` y `""` fallaron los 24 tests, por el valor:

```
AssertionError: expected -1 to be greater than 236
AssertionError: expected '' to be '1,3 km' // Object.is equality
AssertionError: expected '' to contain 'tonos de prueba'
 Test Files  2 failed (2)
      Tests  24 failed (24)
```

**Corrida final** de `route-stats`, `labels`, `visibility`, `validate` y `make-test-tones`:

```
 Test Files  5 passed (5)
      Tests  90 passed (90)
```

**Render de las páginas** con un test temporal, que no quedó en el repo. No cubre el mapa, que solo existe en el navegador.

- Normal: Inicio lista `Recorrido de prueba` con `3 puntos · 260 m · 5 min`. El recorrido muestra puntos en orden, distancia, duración y aviso de IA.
- `VERCEL_ENV=production`: Inicio dice `Todavía no hay recorridos publicados.`, `generateStaticParams` devuelve `[]` y la página de `dev-test` da 404.

**Decisiones:**

- Caminata a 4,5 km/h, distancia en línea recta entre puntos y minutos redondeados hacia arriba. La página lo aclara.
- Con audios `test-tone`, el aviso dice que son tonos de prueba y no afirma que haya voz.
- Un solo tema claro: se quitó el modo oscuro automático. Los colores son tokens en `globals.css`.
- El mapa recibe `markers` y `showPath`. Punto activo y posición quedan para la 010.
- `image.src` se toma como ruta dentro de `public/`, igual que los audios.

**Revisión en el navegador:** dos hallazgos, arreglados después de la corrida de arriba.

1. Con un globo abierto, el mapa saltaba en cada render, porque la posición de cada marcador era un array nuevo y Leaflet lo reubicaba. `NumberedMarker` ahora usa `memo` con props primitivas, y las posiciones de la línea se memorizan a partir de `markers`.
2. A 375 px se veía una línea fina entre las montañas y el fondo. El dibujo ahora se solapa 1 px con la página.

Ninguno tiene test automático: las pruebas del repo corren sin DOM. Falta repetir la mirada en el navegador con los arreglos.

**Pendiente de otra tarea:** las fuentes por punto. El esquema de `claims.json` es de la 016, que las tiene que mostrar en esta página.

**Sin verificar:** typecheck, lint y builds, que corren en CI. El mapa en un navegador: atribución, marcadores, teselas bloqueadas y capturas en ancho de teléfono. La imagen con su licencia, porque ningún recorrido tiene una.

**En el navegador** (escritorio, 375 px): Inicio y página del recorrido sin desborde, atribución visible, 3 marcadores accesibles con teclado, botones de zoom de 48 px y sin errores de la página en consola. Con las teselas caídas (URL reemplazada), quedan marcadores, atribución y lista. `/en-vivo` se lee bien con los colores nuevos.

**Asignado a la 016:** mostrar las fuentes por punto y validar la imagen del recorrido.
