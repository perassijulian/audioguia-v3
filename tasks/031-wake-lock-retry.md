---
id: "031"
title: Volver a pedir la pantalla prendida si se negó o se soltó
status: proposed
depends_on: ["027"]
---

## Contexto

Quedan dos casos en los que `lib/browser/wake-lock.ts` no recupera el bloqueo de pantalla. Los dos ya estaban antes de la 027, que solo cubre los pedidos al volver a la app después de un primer pedido concedido.

1. **Primer pedido negado.** La persona toca `Empezar` con ahorro de batería y el pedido se niega. Después lo desactiva, sale de la app y vuelve: no se pide de nuevo en todo el recorrido y el aviso queda fijo.
2. **El sistema suelta el bloqueo con la app visible.** Nadie escucha el evento `release` del bloqueo, así que la pantalla se puede apagar sin aviso.

## Criterios de aceptación

- Si el primer pedido se niega, se vuelve a pedir cada vez que la página queda visible, hasta `release()`.
- Si el sistema suelta el bloqueo con la página visible, quien usa `createScreenWakeLock` se entera y la pantalla en vivo muestra el aviso.
- Soltarlo con `release()` no genera ningún aviso.
- Sin soporte del navegador (`unsupported`) no se reintenta.

## Cómo verificar

- `pnpm exec vitest run lib/browser/wake-lock.test.ts`: un test por criterio.

## Evidencia
