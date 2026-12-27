---
id: "038"
title: Rediseño de la preparación
status: proposed
depends_on: ["035"]
---

## Contexto

Antes de empezar hay que leer varios párrafos sobre ubicación, privacidad, pantalla y descarga. Pasa a una lista corta con el título "Antes de salir".

Decisiones del mockup, un ítem con ícono para cada tema:

- **Permití tu ubicación:** "Así cada historia suena al llegar. No la guardamos ni la enviamos."
- **Dejá la pantalla prendida:** "Si se bloquea, los puntos pueden no detectarse."
- **Descargalo para ir sin datos:** con el botón, el avance y el resultado en el mismo lugar.
- **Más sobre tu privacidad:** plegado, con lo que puede saber el proveedor del mapa.

El mockup solo muestra una descarga que sale bien y un recorrido sin empezar. Los demás estados existen y hay que ubicarlos.

## Criterios de aceptación

- A 375 x 667 px, sin progreso guardado, se ven los tres ítems y `Empezar` sin hacer scroll.
- Dice que se puede escuchar a mano sin dar el permiso de ubicación.
- La descarga muestra todos sus estados actuales: disponible, en curso, lista, desactualizada, actualizada, incompleta, sin espacio y no disponible, cada uno con su acción.
- Con progreso guardado se ve cuántos puntos se escucharon y las acciones `Continuar` y `Empezar de nuevo`, en el mismo orden que hoy.
- `Empezar` sigue habilitando el audio y pidiendo el permiso de ubicación.
- Los cambios de la descarga se anuncian a los lectores de pantalla, sin repetir cada avance.
- El texto de privacidad nombra al proveedor de mapa que se usa.

## Cómo verificar

- La caminata simulada pasa en CI sin quitar comprobaciones. Busca por texto exacto `Empezar`, `Empezar de nuevo` y "Recorrido descargado. Ya funciona sin conexión.": si un texto cambia, se actualiza la prueba en el mismo PR.
- Captura a 375 px de cada estado de la descarga y del recorrido ya empezado.

## Evidencia
