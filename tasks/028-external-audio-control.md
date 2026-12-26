---
id: "028"
title: "Motor: pausar y retomar desde fuera de la app"
status: proposed
depends_on: ["005"]
---

## Contexto

El audio también se maneja desde los auriculares, la pantalla de bloqueo o el propio sistema (una llamada). La revisión de la 005 encontró dos secuencias en las que el motor queda desfasado. Las dos cumplen las reglas del plan al pie de la letra, así que cambiarlas necesita una decisión de Julián. Conviene resolverlo antes de la prueba en la calle (008).

1. **Retomar desde afuera.** La persona pausa en la app y retoma con los auriculares. Llega `audio-playing`, pero `userPaused` sigue en `true`: al terminar el audio no se dispara ningún punto hasta tocar "Seguir" o reproducir uno a mano.
   Secuencia: llegar a A, `audio-playing a`, `user-pause`, `audio-paused a`, `audio-playing a`, llegar a B, `audio-ended a`. Hoy B queda pendiente y no suena.
2. **Pausa del sistema mientras carga.** `audio-paused` se ignora en `requested`, porque al cambiar `src` puede llegar un `pause` del audio anterior. Si la pausa era real, el motor queda ocupado y "Seguir" no hace nada. Se sale reproduciendo un punto a mano o con pausar y seguir.
   Secuencia: llegar a A, `audio-paused a`, `user-resume`. Hoy no hay acción.

## Decisión de Julián

Retomar con los auriculares o la pantalla de bloqueo cuenta como "retomar" y vuelve a habilitar los disparos? Recomendación: sí. El diseño dice que la pausa frena los disparos "hasta que la persona retome", sin aclarar desde dónde.

## Criterios de aceptación

- Si se aprueba: un `audio-playing` posterior al `audio-paused` que confirmó la pausa manual pone `userPaused` en `false`.
- Si el audio ya estaba pausado por el sistema cuando la persona pausó, no llega otro `audio-paused`: el `audio-playing` siguiente también levanta la pausa. Se distingue de `user-resume` seguido de `user-pause`, donde puede haber un `audio-playing` en camino.
- Un `audio-playing` que ya venía en camino cuando la persona pausó no levanta la pausa.
- `user-resume` con el audio en `requested` emite `resume`.
- Siguen pasando los casos 26 y 27 del plan.
- La sección "Task 005" del plan describe las reglas nuevas, y también las dos que ajustó la 005: `user-pause` emite `pause` en `paused`, y `user-play` limpia `pendingId` si coincide.

## Cómo verificar

- `pnpm exec vitest run lib/tour-engine/engine.test.ts`: un test por cada secuencia de arriba, uno por el `audio-playing` en camino y uno por la pausa manual sobre un audio ya pausado.

## Evidencia
