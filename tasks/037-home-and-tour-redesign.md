---
id: "037"
title: Rediseño del inicio y de la ficha del recorrido
status: review
depends_on: ["035"]
---

## Contexto

El inicio no muestra ninguna foto y la ficha pone avisos y fuentes antes que el recorrido. Pasan a tener la foto como protagonista y los datos en una línea.

Decisiones del mockup:

- **Inicio:** título, primer recorrido destacado con foto grande, los demás en una lista con miniatura y, al final, el mapa con el inicio de cada uno.
- **Ficha:** foto a todo el ancho, título, `5 puntos · 1,4 km · 35 min`, descripción, mapa del camino y puntos con la duración de cada audio.
- **"Acerca de este recorrido":** al final, plegados, el aviso de IA, las fuentes y cómo se calcula la duración.
- `Hacer el recorrido` queda fijo abajo.

La imagen del recorrido ya existe en el esquema y es opcional. Las fotos reales son contenido y no entran en esta tarea.

## Criterios de aceptación

- El inicio muestra el primer recorrido visible como destacado y el resto en lista. Con uno solo no aparece la lista vacía, y sin recorridos sigue el mensaje actual.
- Un recorrido sin imagen se ve terminado: no deja un hueco ni un bloque gris.
- El crédito y la licencia de la imagen se leen en la ficha.
- La línea de datos sale de las funciones actuales de distancia y duración.
- Un punto sin audio no muestra duración.
- El aviso de IA y las fuentes, del recorrido y de cada punto, se abren desde "Acerca de este recorrido". Ninguna fuente que hoy se ve deja de estar.
- El título de "Acerca de" que corresponde a la IA dice que el recorrido está hecho con IA sin necesidad de abrirlo. Con tonos de prueba, el detalle no afirma que haya voz.
- El botón fijo no tapa contenido al llegar al final ni al mover el foco con el teclado.
- Si el mapa no carga, se puede elegir un recorrido y ver sus puntos.
- `MountainHeader` se borra si ninguna pantalla lo usa.

## Cómo verificar

- Tests unitarios de los textos o cálculos nuevos.
- La caminata simulada pasa en CI: entra por el enlace del recorrido y por `Hacer el recorrido`.
- Capturas a 375 px con imagen, sin imagen, con un solo recorrido y con "Acerca de" abierto.

## Evidencia

**Test en rojo.** `pnpm exec vitest run lib/content/labels.test.ts lib/content/claims.test.ts`: 5 fallos, porque todavía no existían `tourFacts`, `audioDurationLabel` ni `sourceGroups`.

**Corrida final, 2026-12-27.** Los cuatro archivos de `lib/content` que cubren textos, fuentes, distancias y visibilidad: 138 tests en verde. Typecheck, lint, build y caminata simulada corren en CI, sin cambios en `e2e/`.

**Capturas a 375 px, miradas por quien orquesta.** No están en el repo.

- Inicio con un solo recorrido sin imagen, y con dos, el primero con imagen.
- Ficha sin imagen, y con imagen y crédito largo.
- "Acerca de" abierto con el recorrido de prueba. Con fuentes no quedó una captura de esa parte.
- Sin desborde horizontal en ninguna.
- Al recorrer la ficha con el teclado, hasta 90 pasos y con las fuentes abiertas, el botón fijo no tapó ningún control.

La imagen y el segundo recorrido fueron contenido temporal, sin commitear.

**Mapa bloqueado en el navegador.** El recorrido se elige y los puntos se ven. En esa prueba, de un segundo y medio, el recuadro quedó en "Cargando el mapa...": el aviso de error no llegó a verse.

**Revisión adversarial.** 2 miradas. Arreglado: el aviso del mapa caído mandaba a una lista que el inicio ya no tiene con un solo recorrido. Sin hallazgos abiertos.

**Decisiones menores**

- Sin imagen, el destacado usa el azul oscuro de la base.
- La duración de cada audio redondea hacia arriba, como la del recorrido: un tono de 20 segundos dice "Audio de 1 min".
- `MountainHeader` no se borra acá: lo usan otras pantallas. Lo borra la última de 036, 037 y 038 en mergear.

**Límite.** Ningún test automático cubre cómo se arman las páginas.
