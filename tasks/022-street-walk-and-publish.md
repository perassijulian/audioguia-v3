---
id: "022"
title: Caminata real y publicación
status: proposed
depends_on: ["008", "012", "013", "015", "021"]
---

## Contexto

Fase 5. Cierre de la primera entrega. Pasos 7 y 8 del flujo del diseño y la sección "Terminado cuando". Julián escucha los audios y camina el recorrido en Ushuaia con su teléfono, sobre un preview donde los borradores se ven.

Casi todo es de Julián: escuchar, caminar, pasar a `published` y mergear.

## Criterios de aceptación

- Julián escuchó todos los audios completos.
- Julián caminó el recorrido y los audios sonaron al llegar a cada punto.
- Las coordenadas y radios corregidos tras la caminata tienen su aprobación renovada. No hizo falta regenerar audio por eso.
- Se probó en el teléfono una recarga sin conexión a mitad de camino (obligatorio en iPhone si 013 no pudo automatizarla en WebKit).
- La caminata simulada del recorrido real pasa en Chromium y WebKit.
- `/probar-recorrido` se corrió sobre el recorrido real, y al menos una tarea nacida de esa skill llegó a `done`.
- El recorrido está en `published`, el build pasa y se ve en producción.
- `dev-test` sigue sin aparecer en producción.

## Cómo verificar

- Notas de la caminata en `docs/field-tests/`.
- CI en verde en el PR de publicación.
- Abrir la URL de producción desde un teléfono.
- `pnpm tasks` muestra una tarea originada en `/probar-recorrido` en `done`.

## Evidencia

