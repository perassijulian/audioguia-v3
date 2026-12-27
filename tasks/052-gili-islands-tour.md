---
id: "052"
title: Recorrido de las islas Gili
status: proposed
depends_on: ["046", "048"]
---

## Contexto

Un amigo de Julián va a viajar a las islas Gili, en Indonesia, y puede probar un recorrido ahí. Sería el primero que camina otra persona.

## Criterios de aceptación

- Julián define la isla (Trawangan, Meno o Air), el tema y la fecha del viaje.
- Antes de escribir, se comprueba que haya fuentes suficientes para 5 o 6 puntos. Si no, se propone algo más corto.
- `/nuevo-recorrido` propone los puntos y Julián elige.
- Recorrido `draft` verificado, aprobado y con audios, listo antes del viaje.
- Julián decide si alcanza con que lo camine otra persona antes de publicar, y el diseño lo registra.
- Quien lo camina recibe un link que abre sin cuenta y unas pocas instrucciones.

## Cómo verificar

- `pnpm content:validate` y `/probar-recorrido`, incluida la descarga para usarlo sin conexión.
- El camino a pie sigue senderos que existen en la isla.

## Evidencia
