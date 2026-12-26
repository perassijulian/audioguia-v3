---
id: "029"
title: Mostrar que el recorrido está pausado aunque no suene nada
status: review
depends_on: ["007"]
---

## Contexto

Si la persona toca `Pausar` sin ningún audio sonando, el motor frena los disparos automáticos hasta que toque `Seguir`. Es la regla del diseño, pero la pantalla no lo muestra: parece que la app no detecta los puntos. En la prueba en la calle (008) se puede confundir con una falla de GPS.

## Criterios de aceptación

- Mientras `userPaused` sea `true`, la pantalla en vivo dice que el recorrido está pausado y cómo seguir, suene algo o no.
- El aviso se va al tocar `Seguir` o al reproducir un punto a mano.
- Las reglas del motor no cambian.

## Cómo verificar

- En el navegador: `Empezar`, `Pausar`, `Simular llegada` del punto 1. Se ve el aviso y no suena nada. `Seguir`: suena el punto 1 y el aviso se va.

## Evidencia

**Test en rojo**, con `pauseNotice` devolviendo siempre `null`, con `pnpm exec vitest run lib/session/pause-notice.test.ts`:

```
× says the tour is paused and how to go on when nothing was playing
× stays when the person reaches a point
× shows when an audio was playing
     Tests  3 failed | 4 passed (7)
```

Los otros 4 comprueban que el aviso no aparezca. Se vieron fallar rompiendo el código a propósito para que lo devolviera siempre: `Tests  4 failed | 3 passed (7)`.

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/session/pause-notice.test.ts lib/session/session.test.ts
 Test Files  2 passed (2)
      Tests  16 passed (16)
```

El texto sale de `lib/session/pause-notice.ts` y depende solo de `userPaused`. Una pausa que no pidió la persona (una llamada, por ejemplo) no lo muestra. `lib/tour-engine/` no se tocó.

**Desvíos:** ninguno.

**Sin verificar:** la prueba en el navegador de "Cómo verificar". Typecheck, lint y build corren en CI.

**Revisión adversarial:** 1 ronda, sin hallazgos dentro del alcance.

**En el navegador** (escritorio, GPS negado simulado): con el recorrido en pausa, `Simular llegada` del punto 1 muestra el aviso y no suena; `Seguir` lo hace sonar y saca el aviso. `Escuchar` también lo saca.
