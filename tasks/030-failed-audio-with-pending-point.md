---
id: "030"
title: Avisar que un audio falló aunque haya otro pendiente
status: review
depends_on: ["007"]
---

## Contexto

Si un audio falla o queda bloqueado mientras hay un punto pendiente, el motor pasa al pendiente en el mismo paso. La pantalla en vivo muestra el aviso solo mientras `audio.status` es `failed` o `blocked`, así que en ese caso nunca aparece.

Secuencia: suena el punto 1, la persona llega al 2 (pendiente) y el 1 falla por un corte de red. Arranca el 2 sin ningún aviso, y el 1 figura como "Ya sonó" si había empezado.

Apareció en la revisión de la 007. La página cumple lo que dice el plan, por eso no se cambió ahí.

## Criterios de aceptación

- La lista marca el punto que falló o quedó bloqueado, aunque ya suene otro, y no lo muestra como "Ya sonó".
- Se puede volver a escuchar desde la lista, y la marca se va cuando suena.
- El punto pendiente sigue arrancando solo: las reglas del motor no cambian.

## Cómo verificar

- Un test con la secuencia de arriba: el punto 1 queda marcado como fallido y el 2 suena.
- En el navegador, con la red cortada para el audio del punto 1.

## Evidencia

**Test en rojo**, con `pnpm exec vitest run lib/session/`. `pointStatus` era una copia de la función que estaba en la página y `getOutcomes` todavía no existía:

```
× audio-failed halfway marks the point while the pending one plays
× failed while another point plays
AssertionError: expected 'Ya sonó' to be 'No se pudo reproducir'
TypeError: session.getOutcomes is not a function
     Tests  10 failed | 21 passed (31)
```

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/session/
 Test Files  3 passed (3)
      Tests  31 passed (31)
```

- La sesión guarda el último resultado de cada punto: `heard` o `failed`. Sale del evento del reproductor y no del estado, porque el motor ya puede estar en el pendiente cuando termina ese paso.
- La secuencia del contexto está probada con `audio-failed` y con `audio-blocked`: el 1 queda marcado y el 2 suena.
- Un evento tardío de un punto que ya no es el actual no marca nada. Ese test se vio fallar sacando la condición a propósito: `Tests  1 failed | 16 passed (17)`.
- La lista dice "No se pudo reproducir", el mismo texto para falla y bloqueo. La marca se va cuando el punto suena, no al tocar `Escuchar`.
- `lib/tour-engine/` no se tocó.

**Desvíos:** `pointStatus` pasó de la página a `lib/session/point-status.ts` para poder probarla. "Ya sonó" ahora sale de la sesión y no de un estado aparte en el hook.

**Sin verificar:** la prueba en el navegador de "Cómo verificar". Typecheck, lint y build corren en CI.

**Revisión adversarial:** 1 ronda, sin hallazgos dentro del alcance.

**En el navegador** (escritorio, falla simulada con un evento `error` del elemento de audio): el punto 1 dice "No se pudo reproducir" y suena el 2. `Escuchar` del 1 lo hace sonar y saca la marca. Sin probar: un corte de red real.
