---
id: "028"
title: "Motor: pausar y retomar desde fuera de la app"
status: review
depends_on: ["005"]
---

## Contexto

El audio también se maneja desde los auriculares, la pantalla de bloqueo o el propio sistema (una llamada). La revisión de la 005 encontró dos secuencias en las que el motor queda desfasado. Las dos cumplen las reglas del plan al pie de la letra, así que cambiarlas necesitaba una decisión de Julián.

1. **Retomar desde afuera.** La persona pausa en la app y retoma con los auriculares. Llega `audio-playing`, pero `userPaused` sigue en `true`: al terminar el audio no se dispara ningún punto hasta tocar "Seguir" o reproducir uno a mano.
   Secuencia: llegar a A, `audio-playing a`, `user-pause`, `audio-paused a`, `audio-playing a`, llegar a B, `audio-ended a`. Hoy B queda pendiente y no suena.
2. **Pausa del sistema mientras carga.** `audio-paused` se ignora en `requested`, porque al cambiar `src` puede llegar un `pause` del audio anterior. Si la pausa era real, el motor queda ocupado y "Seguir" no hace nada. Se sale reproduciendo un punto a mano o con pausar y seguir.
   Secuencia: llegar a A, `audio-paused a`, `user-resume`. Hoy no hay acción.

## Decisión de Julián

Decidido: retomar con los auriculares o la pantalla de bloqueo cuenta como "Seguir" y vuelve a habilitar los disparos. El diseño dice que la pausa frena los disparos "hasta que la persona retome", sin aclarar desde dónde.

## Criterios de aceptación

- Un `audio-playing` posterior al `audio-paused` que confirmó la pausa manual pone `userPaused` en `false`.
- Si el audio ya estaba pausado por el sistema cuando la persona pausó, no llega otro `audio-paused`: el `audio-playing` siguiente también levanta la pausa. Se distingue de `user-resume` seguido de `user-pause`, donde puede haber un `audio-playing` en camino.
- Un `audio-playing` que ya venía en camino cuando la persona pausó no levanta la pausa.
- `user-resume` con el audio en `requested` emite `resume`.
- Siguen pasando los casos 26 y 27 del plan.
- La sección "Task 005" del plan describe las reglas nuevas, y también las dos que ajustó la 005: `user-pause` emite `pause` en `paused`, y `user-play` limpia `pendingId` si coincide.

## Cómo verificar

- `pnpm exec vitest run lib/tour-engine/engine.test.ts`: un test por cada secuencia de arriba, uno por el `audio-playing` en camino y uno por la pausa manual sobre un audio ya pausado.

## Evidencia

**Test en rojo**, antes de tocar el motor (`pnpm exec vitest run lib/tour-engine/engine.test.ts`):

```
 FAIL  ... > resuming from outside lifts a manual pause and plays pending
AssertionError: expected true to be false // Object.is equality
 FAIL  ... > resuming from outside lifts a manual pause over an already paused audio
AssertionError: expected true to be false // Object.is equality
 FAIL  ... > resume works after a system pause while loading
AssertionError: expected [ { type: 'play', pointId: 'a' } ] to deeply equal [ Array(2) ]
      Tests  6 failed | 67 passed (73)
```

Los tests del `audio-playing` en camino nacieron verdes, porque antes nada levantaba la pausa. Se rompió la regla a propósito (`userPaused: false` en todo `audio-playing`) y fallaron:

```
 FAIL  ... > a playing event in flight does not lift a pause made while playing
 FAIL  ... > a playing event in flight does not lift a pause made right after resuming
      Tests  9 failed | 67 passed (76)
```

La revisión encontró una condición sin cubrir: borrar `resumedSincePause: false` en `user-pause` dejaba todo en verde. Se agregó un test, que sin esa línea falla:

```
 FAIL  ... > pausing twice after a resume waits for a single confirmation
AssertionError: expected true to be false // Object.is equality
      Tests  1 failed | 76 passed (77)
```

Después se repitieron 14 roturas de las condiciones nuevas, de a una y con los tests finales, incluida esa: en cada una falló al menos un test.

**Corrida final**, posterior a la última edición de código y al merge de `main` (`pnpm exec vitest run lib/tour-engine lib/session`):

```
 Test Files  5 passed (5)
      Tests  127 passed (127)
   Start at  17:21:51
```

Los casos 26 y 27 del plan siguen pasando sin cambios.

**Cómo quedó.** `EngineState` suma `unconfirmedPauses` y `resumedSincePause`. Con eso el motor sabe si un `audio-playing` puede ser anterior a la pausa. Los dos los crea `createEngine`, así que quienes leen el estado no cambian.

**Límites conocidos:**

- Pausa del sistema durante la carga y después pausa manual: el motor no puede saber si aquel `audio-paused` era real, así que espera una confirmación que puede no llegar. La primera vez que se retoma desde afuera, la pausa manual no se levanta. Se sale con "Seguir", reproduciendo un punto a mano o pausando y retomando otra vez.
- Con el audio ya en pausa, sin importar si la primera pausa fue manual o del sistema, la persona retoma desde afuera y toca pausa en la app antes de que llegue el `audio-playing`. El motor toma ese evento como posterior y levanta la pausa manual. El audio queda en pausa, pero los disparos quedan habilitados: si después ese audio falla con la persona dentro de otro punto, ese punto suena pese a la pausa. Con los eventos actuales no se distingue del segundo criterio.

**Sin verificar:** typecheck, lint y build, que corren en CI, y el comportamiento con auriculares, pantalla de bloqueo o una llamada en un teléfono real.
