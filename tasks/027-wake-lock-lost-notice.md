---
id: "027"
title: Avisar si se pierde el bloqueo de pantalla durante el recorrido
status: proposed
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
