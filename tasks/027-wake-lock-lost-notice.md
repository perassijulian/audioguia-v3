---
id: "027"
title: Avisar si se pierde el bloqueo de pantalla durante el recorrido
status: review
depends_on: ["007"]
---

## Contexto

Al volver a la app, `lib/browser/wake-lock.ts` pide de nuevo que la pantalla quede prendida. Si el navegador lo niega en ese momento (batería baja, por ejemplo), el resultado se descarta: `createScreenWakeLock` solo informa el del primer `acquire()`. La persona no ve ningún aviso, la pantalla se puede bloquear y el recorrido puede dejar de detectar los puntos.

Apareció en la revisión de la 006. No se arregló ahí porque pide cambiar la interfaz que fija el plan.

## Criterios de aceptación

- Quien usa `createScreenWakeLock` se entera de cada resultado posterior al primero, sea negado o activo.
- La pantalla en vivo muestra el aviso de pantalla cuando el nuevo pedido se niega y lo saca si después se consigue.
- Después de `release()` no llega ningún aviso.

## Cómo verificar

- `pnpm exec vitest run lib/browser/wake-lock.test.ts`: `acquire()` activo, la página se oculta y vuelve, `request` rechaza, y se informa `denied`.
- En la caminata de prueba, si se puede: volver a la app con el teléfono en ahorro de batería y ver el aviso.

## Evidencia

**Test en rojo**, con el parámetro `onLaterResult` agregado pero sin usar, con `pnpm exec vitest run lib/browser/wake-lock.test.ts`:

```
× reports a denied re-acquire and then an active one
AssertionError: expected [] to deeply equal [ [ 'denied' ] ]
     Tests  1 failed | 11 passed (12)
```

Los dos casos de "nada después de `release()`" nacieron verdes. Se vieron fallar informando siempre, sin mirar si el bloqueo todavía se quería:

```
× reports nothing when a re-acquire is granted after release
× reports nothing when a re-acquire is denied after release
     Tests  2 failed | 10 passed (12)
```

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/browser/wake-lock.test.ts lib/session/
 Test Files  4 passed (4)
      Tests  43 passed (43)
```

`acquire()` sigue devolviendo el primer resultado. Los siguientes llegan por `onLaterResult`, y la página usa los dos para el mismo aviso.

**Desvíos del plan:** `createScreenWakeLock` recibe `onLaterResult` como primer parámetro, obligatorio. Es el cambio de interfaz que anticipa el contexto.

**Sin verificar:** el aviso en el navegador y en un teléfono con ahorro de batería. Typecheck, lint y build corren en CI.

**Revisión adversarial:** 1 ronda, sin hallazgos dentro del alcance. Uno fuera de alcance: tarea 031.

**En el navegador** (escritorio, `wakeLock.request` simulado): al volver con el pedido negado aparece el aviso, y se va cuando se concede. Falta el caso real en un teléfono con ahorro de batería.
