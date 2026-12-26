---
id: "006"
title: Adaptadores del navegador
status: review
depends_on: ["001"]
---

## Contexto

Fase 1. Tres piezas chicas que aíslan al resto del navegador: reproductor sobre un único `<audio>`, seguimiento de GPS y wake lock de pantalla. En v2 se creaba un `Audio` nuevo por punto y iOS bloqueaba la reproducción.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 006: Adaptadores del navegador".

Puede hacerse en paralelo con 004 y 005. Sin verificar en documentación: la técnica de desbloqueo de audio en iOS. La confirma la tarea 008.

## Criterios de aceptación

- El reproductor usa un solo elemento y cambia `src`.
- `NotAllowedError` se informa como `audio-blocked`; `AbortError` no se informa; el resto como `audio-failed`.
- El `pause` de fin de pista no se informa como pausa.
- `unlock()` no emite eventos.
- `watchPosition` entrega `PositionFix` y traduce los errores.
- El wake lock se vuelve a pedir cuando la página vuelve a estar visible y avisa si no está soportado o fue negado.
- Los tests corren en Node, sin jsdom.

## Cómo verificar

- `pnpm exec vitest run lib/browser`: pasan los 21 casos.

## Evidencia

**Test en rojo**, antes de escribir el código, con `pnpm exec vitest run lib/browser`:

```
Error: Cannot find module './audio-player'
Error: Cannot find module './geolocation'
Error: Cannot find module './wake-lock'
Test Files  3 failed (3)
     Tests  no tests
```

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/browser
Test Files  3 passed (3)
     Tests  30 passed (30)
```

Son los 21 casos del plan y 9 agregados: 2 por carreras entre pedidos y 7 que pidió la revisión. Corren en Node, sin jsdom ni dependencias nuevas.

**Desvíos del plan:**

- `AudioPlayerEvent` está declarado en `audio-player.ts`, porque `EngineEvent` llega con la 005. El plan lo prevé. Quien se junte segundo lo deja como `Extract`.
- Al volver a pedir el wake lock se suelta el anterior si seguía activo.
- Si un punto empieza a sonar mientras `unlock()` está pendiente, `unlock()` no lo pausa.

**Revisión adversarial:** limpia. 5 hallazgos, todos ciertos. 4 arreglados en una ronda; la segunda mirada al diff completo no encontró nada. Descartados: ninguno.

1. `pause()` y `resume()` no tenían test.
2. `unlock()` no se probaba con un punto ya cargado.
3. No se comprobaba qué wake lock se suelta después de volver a pedirlo.
4. El test de `dispose()` pasaba aunque no se sacaran los listeners.
5. Si el wake lock se niega al volver a la página, nadie se entera. Pide cambiar la interfaz del plan: queda como tarea 027.

En los hallazgos 1 a 4 el código ya era correcto. Los tests nuevos se vieron fallar rompiéndolo a propósito.

**Fuera de alcance:** la 026 propone aclarar en `/tomar-tarea` cuándo se crean las tareas propuestas y cómo ver en rojo un test que faltaba. Para la 007: si falla la carga, `audio-failed` puede llegar dos veces para el mismo punto, por el evento `error` y por el rechazo de `play()`.

**Sin verificar:** typecheck, lint y build, que corren en CI. Nada se probó en un navegador real; el desbloqueo de audio en iOS lo confirma la 008.
