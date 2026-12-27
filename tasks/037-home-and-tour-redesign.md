---
id: "037"
title: Rediseño del inicio y de la ficha del recorrido
status: proposed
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
