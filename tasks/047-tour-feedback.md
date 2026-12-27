---
id: "047"
title: Opinión al final del recorrido
status: proposed
depends_on: ["045"]
---

## Contexto

Julián quiere que, al terminar, la persona pueda puntuar y dejar un comentario. Ahora sirve para mejorar la app; más adelante, sobre todo para opinar del recorrido.

El diseño dejó afuera la base de datos y los comentarios de usuarios, y las páginas son estáticas. Esta tarea cambia esa decisión.

| Opción | A favor | En contra |
|---|---|---|
| **Formulario propio, respuestas privadas (propuesta)** | Se queda en la app, puede esperar a tener conexión, los datos son propios | Suma un servicio de datos y hay que cuidarlo del abuso |
| Formulario externo con un link | Casi sin código | Saca de la app, no anda sin conexión |
| Comentarios públicos | Le sirven a otro turista | Exigen moderación. Queda para después |

## Criterios de aceptación

- Antes de programar, la tarea compara dos o tres servicios para guardar los datos, con costo y límites. Julián elige y crea la cuenta.
- Al terminar el último punto aparece la invitación. También se puede opinar si se saltearon puntos, y nunca interrumpe un audio.
- Un puntaje de 1 a 5 para el recorrido, otro para la app y un comentario opcional. Se puede cerrar sin contestar.
- No pide nombre, correo ni ubicación, y avisa que no se escriban datos personales. Dice quién lee la respuesta.
- Sin conexión, la respuesta se guarda en el teléfono y se envía sola al volver, una sola vez.
- El servidor valida los datos, limita el largo y la frecuencia, y no permite leer respuestas desde afuera.
- Cada respuesta guarda el recorrido, la fecha y la versión de la app.
- Las claves llegan por variable de entorno. CI no llama al servicio.
- El diseño y su lista "Fuera de alcance" quedan actualizados.

## Cómo verificar

- Pruebas de la validación y del envío pendiente, con un servicio falso.
- Recorrido simulado: terminar, opinar sin conexión, recuperar la conexión y ver un solo envío.
- Julián envía una opinión real desde su teléfono y la encuentra.

## Evidencia
